-- Apply after 021. Separate ghosted dates from votes in admin reports.
begin;
alter table ob_engagement.date_misses add column missed_at timestamptz not null default now();
create or replace function public.ob_date_admin(p_period text default 'all',p_search text default '',p_page int default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare s timestamptz:=ob_engagement.date_period(p_period); today date:=(now() at time zone 'Europe/London')::date; result jsonb;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'),false) then raise exception 'Administrator access required.' using errcode='42501';end if;
 with v as materialized(select * from ob_engagement.dates where cast_at>=s),
 all_activity as materialized (
  select voter,day,cast_at from ob_engagement.dates
  union all select voter,day,missed_at from ob_engagement.date_misses
 ),
 finished_days as (select voter,day,max(cast_at) final_at from all_activity
  where voter is not null group by voter,day having count(*)>=ob_engagement.date_limit(day)),
 activity as materialized (select * from all_activity where cast_at>=s),
 candidates as (select count(*)::bigint n from public.bins where moderation_status='approved' and nullif(image_path,'') is not null),
 series as (select today-i as d from generate_series(0,29)i),
 history as (select v.token,v.cast_at,p.username,v.winner,v.lo,v.hi,b.title winner_name,
  case when v.lo=v.winner then v.hi else v.lo end other_id,o.title other_name from v
  left join public.profiles p on p.id=v.voter left join public.bins b on b.id=v.winner
  left join public.bins o on o.id=case when v.lo=v.winner then v.hi else v.lo end
  where coalesce(p_search,'')='' or concat_ws(' ',p.username,b.title,o.title) ilike '%'||left(p_search,100)||'%'
  order by v.cast_at desc,v.token limit 26 offset greatest(p_page,0)::bigint*25)
 select jsonb_build_object('limit',ob_engagement.date_limit(today),'nextLimit',ob_engagement.date_limit(today+1),
 'votes',(select count(*) from v),'missed',(select count(*) from ob_engagement.date_misses where missed_at>=s),
 'completed',(select count(*) from activity),'users',(select count(distinct voter) from activity),
 'full',(select count(distinct voter) from finished_days where final_at>=s),
 'pairs',(select n*(n-1)/2 from candidates),'series',(select jsonb_agg(jsonb_build_object('day',d,'daily',
 (select count(distinct voter) from all_activity where day=d),'weekly',(select count(distinct voter) from all_activity where day between d-6 and d),
 'monthly',(select count(distinct voter) from all_activity where day between d-29 and d)) order by d) from series),
 'bins',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'place',r.place,'wins',coalesce(r.wins,0),'appearances',coalesce(r.appearances,0)) order by r.place nulls last,x.title,x.id),'[]')
 from public.bins x left join ob_engagement.date_ranks(s,now()) r on r.id=x.id where x.moderation_status='approved' and nullif(x.image_path,'') is not null and x.title ilike '%'||left(p_search,100)||'%'),
 'history',(select coalesce(jsonb_agg(to_jsonb(h) order by cast_at desc,token),'[]') from history h),
 'weeks',(select coalesce(jsonb_agg(to_jsonb(x) order by week desc),'[]') from (select w.week,w.bin,w.title,w.wins,w.appearances,p.username from ob_engagement.date_weeks w left join public.profiles p on p.id=w.owner_id) x))
 into result;return result;
end $$;
commit;
