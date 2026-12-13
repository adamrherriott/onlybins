create function public.ob_engagement_dashboard() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; today date:=(now() at time zone 'Europe/London')::date;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'),false) then raise exception 'Administrator access required.' using errcode='42501';end if;
 with evidence as materialized(
 select voter_id u,(created_at at time zone 'Europe/London')::date d from public.votes
 union select owner_id,(created_at at time zone 'Europe/London')::date from public.bins
 union select voter_id,(cast_at at time zone 'Europe/London')::date from ob_engagement.ballots
 union select user_id,day from ob_engagement.activity_days),
 people as materialized(select p.id,(p.created_at at time zone 'Europe/London')::date joined from public.profiles p),
 days as (select today-n d from generate_series(0,59)n),
 series as(select d.d,
 count(distinct e.u) filter(where e.d=d.d) daily,count(distinct e.u) filter(where e.d>d.d-7) weekly,count(distinct e.u) monthly,
 count(distinct e.u) filter(where e.d=d.d and p.joined=d.d) new_users,count(distinct e.u) filter(where e.d=d.d and p.joined<d.d) returning_users,
 (select count(*) from ob_engagement.awards where (awarded_at at time zone 'Europe/London')::date=d.d and not historical) unlocks
 from days d left join evidence e on e.d between d.d-29 and d.d left join people p on p.id=e.u group by d.d),
 cohorts as(select n,count(*) filter(where joined+n<today) eligible,count(*) filter(where joined+n<today and exists(select from evidence where u=p.id and d=joined+n)) returned
 from people p cross join(values(1),(7),(30))v(n) group by n),
 battles as(select b.id,b.starts_at,b.ends_at,b.cancelled,count(v.voter_id) participants,
 count(v.voter_id) filter(where exists(select from ob_engagement.ballots old join ob_engagement.battles past on past.id=old.battle_id
 where old.voter_id=v.voter_id and past.starts_at<b.starts_at and not past.cancelled)) returning_participants,
 (select count(*) from auth.users where email_confirmed_at <=least(now(),b.ends_at)) eligible
 from ob_engagement.battles b left join ob_engagement.ballots v on v.battle_id=b.id where b.starts_at<=now() group by b.id order by starts_at desc limit 24),
 catalogue as(select b.*,count(a.user_id) awards from ob_engagement.badges b left join ob_engagement.awards a using(slug) group by b.slug),
 consents as(select *,lag(categories) over(partition by user_id order by id) prev from ob_engagement.consent_history),
 performance as(select count(*) filter(where state='accepted') accepted,count(*) filter(where state in('failed','uncertain','expired','accepted')) attempted from public.push_campaign_devices d join ob_engagement.events e on e.campaign=d.campaign_id),
 receipts as(select count(*) sent,count(*) filter(where opened_at is not null) opened from ob_engagement.events e where exists(select from public.push_campaign_devices d where d.campaign_id=e.campaign and state='accepted'))
 select jsonb_build_object('series',(select jsonb_agg(to_jsonb(s) order by d) from series s),'cohorts',(select jsonb_agg(to_jsonb(c) order by n) from cohorts c),
 'battles',(select coalesce(jsonb_agg(to_jsonb(b) order by starts_at desc),'[]') from battles b),
 'catalogue',(select jsonb_agg(to_jsonb(c) order by awards desc,title) from catalogue c),
 'visits',(select round(sum(visits)::numeric/nullif(count(distinct user_id),0),2) from ob_engagement.activity_days where day>today-30),
 'subscriptions',(select count(*) from public.push_subscriptions),'subscribers',(select count(distinct user_id) from public.push_subscriptions),
 'performance',(select to_jsonb(p) from performance p),'opens',(select to_jsonb(r) from receipts r),
 'withdrawals',(select count(distinct user_id) from consents where cardinality(prev)>0 and cardinality(categories)=0),
 'ever_opted',(select count(distinct user_id) from consents where cardinality(categories)>0),
 'started',(select started_at from ob_engagement.delivery_settings),'settings',(select to_jsonb(s)-'singleton' from ob_engagement.delivery_settings s),
 'categories',(select jsonb_agg(to_jsonb(c) order by label) from ob_engagement.categories c),
 'awards',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from (select p.username,b.title,a.awarded_at,a.historical
 from ob_engagement.awards a join public.profiles p on p.id=a.user_id join ob_engagement.badges b using(slug) order by awarded_at desc limit 100)x),
 'deliveries',(select coalesce(jsonb_agg(to_jsonb(x)),'[]') from (select e.created_at,e.category,e.body,e.path,e.processed_at,e.opened_at,e.expires_at,
 (select string_agg(distinct state,', ') from public.push_campaign_devices d where d.campaign_id=e.campaign) states
 from ob_engagement.events e order by e.created_at desc limit 75)x)) into result;
 return result;
end $$;
create function public.ob_engagement_control(p_action text,p_key text default null,p_enabled boolean default null,p_hour int default null,p_closing int default null)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(public.has_role(auth.uid(),'admin'),false) then raise exception 'Administrator access required.' using errcode='42501';end if;
 case p_action when 'badge' then update ob_engagement.badges set enabled=p_enabled where slug=p_key;
 when 'category' then update ob_engagement.categories set enabled=p_enabled where key=p_key;
 when 'schedule' then update ob_engagement.delivery_settings set digest_hour=p_hour,closing_hours=p_closing;
 else raise exception 'Unknown control.';end case;
end $$;
revoke all on function public.ob_engagement_dashboard(),public.ob_engagement_control(text,text,boolean,int,int) from public,anon;
grant execute on function public.ob_engagement_dashboard(),public.ob_engagement_control(text,text,boolean,int,int) to authenticated;
-- Only event-level logs expire. Awards and consent are account-linked; the existing delivery queue retains seven days.
select cron.schedule('onlybins-expire-engagement-logs','19 3 * * *',
 $job$delete from ob_engagement.events where expires_at<now()-interval '90 days'; delete from ob_engagement.battle_log where occurred_at<now()-interval '1 year'$job$);
