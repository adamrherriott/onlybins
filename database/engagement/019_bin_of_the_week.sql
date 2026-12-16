-- Combined Bin of the Week. Apply after engagement 018 and admin operations.
-- Historical closed weeks and the standalone Discover/Speed Dating boards are unchanged.
create table onlybins_admin_private.botw_rules (
  singleton boolean primary key default true check (singleton),
  effective_week date not null
);
insert into onlybins_admin_private.botw_rules(effective_week)
values (date_trunc('week', now() at time zone 'UTC')::date);
alter table onlybins_admin_private.botw_rules enable row level security;
revoke all on onlybins_admin_private.botw_rules from public, anon, authenticated;

-- All tied winners are retained; the original weekly_winners row is the
-- announcement anchor. No bin FK: a deleted bin remains an anonymous archive entry.
create table onlybins_admin_private.botw_results (
  week date not null references onlybins_admin_private.closed_weeks on delete cascade,
  bin_id uuid not null,
  score bigint not null check (score > 0),
  loves bigint not null,
  wins bigint not null,
  supporters bigint not null,
  primary key (week, bin_id)
);
alter table onlybins_admin_private.botw_results enable row level security;
revoke all on onlybins_admin_private.botw_results from public, anon, authenticated;

create function onlybins_admin_private.botw_rank(target date)
returns table(bin_id uuid, loves bigint, wins bigint, appearances bigint,
  supporters bigint, score bigint, place bigint)
language sql stable set search_path = '' as $$
  with boundaries as (
    select target::timestamp at time zone 'UTC' starts,
           (target+7)::timestamp at time zone 'UTC' ends
  ), dates as materialized (
    select d.lo, d.hi, d.winner, d.voter
    from ob_engagement.dates d cross join boundaries t
    where d.cast_at >= t.starts and d.cast_at < t.ends
  ), events as (
    select v.bin_id, v.voter_id voter, 1 l, 0 w, 0 a
    from public.votes v cross join boundaries t
    where v.decision='love' and v.created_at >= t.starts and v.created_at < t.ends
    union all
    select d.lo, d.voter, 0, (d.winner=d.lo)::int, 1 from dates d
    union all
    select d.hi, d.voter, 0, (d.winner=d.hi)::int, 1 from dates d
  ), totals as (
    select e.bin_id, sum(e.l) loves, sum(e.w) wins, sum(e.a) appearances,
      count(distinct e.voter) filter (where e.l+e.w>0) supporters,
      sum(2*e.l+e.w) score
    from events e join public.bins b on b.id=e.bin_id and b.moderation_status='approved'
    group by e.bin_id having sum(2*e.l+e.w)>0
  ), comparisons as (
    select t.*, case when min(t.appearances) over(partition by t.score,t.supporters)>0
      then t.wins::numeric/nullif(t.appearances,0) end tie_rate
    from totals t
  )
  select c.bin_id,c.loves,c.wins,c.appearances,c.supporters,c.score,
    rank() over(order by c.score desc,c.supporters desc,c.tie_rate desc nulls last)
  from comparisons c
$$;
revoke all on function onlybins_admin_private.botw_rank(date) from public, anon, authenticated;

create view onlybins_admin_private.botw_archive as
select r.week,r.bin_id,r.score,'combined'::text scoring
from onlybins_admin_private.botw_results r
union all
select w.week,w.bin_id,w.score,'discover'::text
from onlybins_admin_private.weekly_winners w
where w.kind='bin' and not exists (
  select 1 from onlybins_admin_private.botw_results r where r.week=w.week
);
revoke all on onlybins_admin_private.botw_archive from public, anon, authenticated;

-- Fixed-scope public RPCs expose approved bin metadata and aggregates only.
create function public.ob_botw_current() returns jsonb
language sql stable security definer set search_path = '' as $$
  with current_week as (select date_trunc('week', now() at time zone 'UTC')::date week)
  select jsonb_build_object('week',c.week,'ends',c.week+6,'rows',coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',b.id,'title',b.title,'city',b.city,'country',b.country,
      'rank',r.place,'score',r.score,'loves',r.loves,'wins',r.wins,
      'supporters',r.supporters,'appearances',r.appearances
    ) order by r.place,b.id)
    from onlybins_admin_private.botw_rank(c.week) r
    join public.bins b on b.id=r.bin_id and b.moderation_status='approved'
  ),'[]'::jsonb)) from current_week c
$$;
revoke all on function public.ob_botw_current() from public;
grant execute on function public.ob_botw_current() to anon, authenticated;

create function public.ob_botw_history() returns jsonb
language sql stable security definer set search_path = '' as $$
  with winners as (
    select a.week,a.score,a.scoring,
      jsonb_agg(jsonb_build_object('id',b.id,'title',coalesce(b.title,'Bin unavailable'),
        'city',b.city,'country',b.country) order by a.bin_id) bins
    from onlybins_admin_private.botw_archive a
    left join public.bins b on b.id=a.bin_id and b.moderation_status='approved'
    group by a.week,a.score,a.scoring
  )
  select coalesce(jsonb_agg(jsonb_build_object('week',w.week,'ends',w.week+6,
    'score',w.score,'scoring',w.scoring,'bins',w.bins) order by w.week desc),'[]'::jsonb)
  from winners w
$$;
revoke all on function public.ob_botw_history() from public;
grant execute on function public.ob_botw_history() to anon, authenticated;

CREATE OR REPLACE FUNCTION onlybins_admin_private.close_week(target date)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  starts timestamptz := target::timestamp at time zone 'UTC';
  ends timestamptz := (target + 7)::timestamp at time zone 'UTC';
begin
  if ends > now() then return; end if;
  insert into onlybins_admin_private.closed_weeks(week) values (target) on conflict do nothing;
  if not found then return; end if;

  if target >= (select effective_week from onlybins_admin_private.botw_rules where singleton) then
    insert into onlybins_admin_private.botw_results(week,bin_id,score,loves,wins,supporters)
    select target,r.bin_id,r.score,r.loves,r.wins,r.supporters
    from onlybins_admin_private.botw_rank(target) r where r.place=1;
  end if;

  with eligible as materialized (
    select id, owner_id, created_at from public.bins
    where moderation_status = 'approved' and created_at < ends
  ), weekly_votes as materialized (
    select v.bin_id, b.owner_id, v.voter_id, v.decision
    from public.votes v join eligible b on b.id = v.bin_id
    where v.created_at >= starts and v.created_at < ends
  ), bin_winner as (
    select candidate.bin_id,candidate.score from (
      select r.bin_id,r.score from onlybins_admin_private.botw_results r where r.week=target
      union all
      select v.bin_id,count(*) as score from weekly_votes v
      where v.decision='love' and target < (select effective_week from onlybins_admin_private.botw_rules where singleton)
      group by v.bin_id
    ) candidate order by candidate.score desc,candidate.bin_id limit 1
  ), points as (
    select owner_id as account, 2 as score from eligible where created_at >= starts
    union all select voter_id, 1 from weekly_votes
    union all select owner_id, case when decision = 'love' then 1 else -1 end from weekly_votes
  ), person_winner as (
    select p.id, sum(points.score) as score
    from points join public.profiles p on p.id = points.account
    group by p.id, p.username
    order by score desc, lower(p.username), p.id limit 1
  )
  insert into onlybins_admin_private.weekly_winners(week, kind, score, bin_id, profile_id)
  select target, 'bin', score, bin_id, null::uuid from bin_winner
  union all select target, 'binfluencer', score, null::uuid, id from person_winner;
end;
$function$;

CREATE OR REPLACE FUNCTION public.ob_bin_honours(p_bin uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('battles',(select count(*) from ob_engagement.battles b where p_bin in(left_bin,right_bin) and ob_engagement.is_winner(b,p_bin)),
 'eligible',(select count(*) from ob_engagement.date_weeks where bin=p_bin),'weekly',(select count(*) from onlybins_admin_private.botw_archive where bin_id=p_bin))
 where exists(select from public.bins where id=p_bin and moderation_status='approved')
$function$;

CREATE OR REPLACE FUNCTION ob_engagement.pre_dating_progress(who uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with owned as materialized (select * from public.bins where owner_id=who and moderation_status='approved'),
 given as materialized(select decision,(created_at at time zone 'Europe/London')::date d from public.votes where voter_id=who),
 received as (select count(*) n from public.votes v join owned on owned.id=v.bin_id where decision='love' group by v.bin_id),
 days as (select d from given union select (created_at at time zone 'Europe/London')::date from public.bins where owner_id=who
   union select day from ob_engagement.activity_days where user_id=who union select (cast_at at time zone 'Europe/London')::date from ob_engagement.ballots where voter_id=who),
 runs as(select d-row_number() over(order by d)::int grp from days),
 battle_scores as(select b.id,b.left_bin,b.right_bin,ob_engagement.score(b.id,b.left_bin) l,ob_engagement.score(b.id,b.right_bin) r from ob_engagement.battles b where not cancelled and ends_at<=now() and exists(select from owned where id in(b.left_bin,b.right_bin)))
 select jsonb_build_object('uploads',(select count(*) from owned),'loves',(select count(*) from given where decision='love'),
 'passes',(select count(*) from given where decision='pass'),'swipes',(select count(*) from given),
 'received',(select coalesce(sum(n),0) from received),'single_loves',(select coalesce(max(n),0) from received),
 'categories',(select count(distinct category) from owned),
 'countries',(select count(distinct case when lower(trim(country)) in('uk','united kingdom','england','scotland','wales','northern ireland','great britain') then 'uk'
   when lower(trim(country)) in('usa','united states','united states of america','us') then 'us' else lower(trim(country)) end) from owned),
 'battles',(select count(*) from ob_engagement.ballots where voter_id=who),'wins',(select count(*) from battle_scores where
   (l>0 and l>=r and left_bin in(select id from owned)) or (r>0 and r>=l and right_bin in(select id from owned))),
 'botw',(select count(*) from onlybins_admin_private.botw_archive where bin_id in(select id from owned)),
 'streak',coalesce((select count(*) from runs group by grp order by count(*) desc limit 1),0),
 'mixed',(select exists(select from given group by d having count(distinct decision)=2)::int))
$function$;

CREATE OR REPLACE FUNCTION public.onlybins_admin_details(section text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  caller uuid := auth.uid();
  result jsonb;
begin
  if caller is null or not coalesce(public.has_role(caller, 'admin'), false) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  case section
    when 'attention' then
      select jsonb_build_object(
        'pending', count(*), 'oldest', min(created_at),
        'reports', (select count(*) from public.reports where status = 'open')
      ) into result from public.bins where moderation_status = 'pending';
    when 'audiences' then
      select jsonb_build_object(
        'self', jsonb_build_object('users', count(distinct user_id) filter (where user_id = caller), 'devices', count(*) filter (where user_id = caller)),
        'subscribers', jsonb_build_object('users', count(distinct user_id), 'devices', count(*))
      ) into result from public.push_subscriptions;
    when 'users' then
      with uploads as (
        select owner_id, count(*) total from public.bins group by owner_id
      ), votes as (
        select voter_id, count(*) total from public.votes group by voter_id
      )
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', u.id, 'username', p.username, 'joined', u.created_at,
        'verified', u.email_confirmed_at is not null,
        'avatar', nullif(btrim(p.avatar_url), '') is not null,
        'uploads', coalesce(b.total, 0), 'votes', coalesce(v.total, 0)
      ) order by u.created_at desc, u.id), '[]'::jsonb) into result
      from auth.users u left join public.profiles p on p.id = u.id
      left join uploads b on b.owner_id = u.id left join votes v on v.voter_id = u.id;
    when 'funnel' then
      with cohort as (
        select u.id, u.created_at, u.email_confirmed_at from auth.users u
        where u.created_at >= now() - interval '30 days'
      ), stages as (
        select email_confirmed_at is not null as verified,
          email_confirmed_at is not null and (
            exists(select 1 from public.votes v where v.voter_id = c.id and v.created_at >= c.created_at)
            or exists(select 1 from public.bins b where b.owner_id = c.id and b.created_at >= c.created_at)
          ) as active from cohort c
      )
      select jsonb_build_object('registered', count(*), 'verified', count(*) filter (where verified),
        'active', count(*) filter (where active)) into result from stages;
    when 'winners' then
      select coalesce(jsonb_agg(jsonb_build_object(
        'week', w.week, 'kind', w.kind, 'binId', w.bin_id, 'name', coalesce(j.names,b.title,p.username), 'scoring', case when j.total>0 then 'combined' when w.kind='bin' then 'discover' else 'points' end, 'jointCount', greatest(coalesce(j.total,0),1),
        'score', w.score, 'canSend', w.kind = 'binfluencer' or coalesce(b.moderation_status = 'approved', false),
        'lastQueued', a.queued, 'lastAccepted', a.accepted
      ) order by w.week desc, w.kind), '[]'::jsonb) into result
      from onlybins_admin_private.weekly_winners w
      left join public.bins b on b.id = w.bin_id
      left join public.profiles p on p.id = w.profile_id
      left join lateral (
        select count(*) total, string_agg(coalesce(x.title,'Bin unavailable'), ' & ' order by r.bin_id) names
        from onlybins_admin_private.botw_results r left join public.bins x on x.id=r.bin_id
        where w.kind='bin' and r.week=w.week
      ) j on true
      left join lateral (
        select max(queued_at) queued, max(accepted_at) accepted
        from onlybins_admin_private.winner_announcements a where a.week = w.week and a.kind = w.kind
      ) a on true;
    else raise exception 'Unknown dashboard section' using errcode = '22023';
  end case;
  return result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.onlybins_queue_winner_push(sender uuid, audience text, notification_title text, notification_body text, winner_week date, winner_kind text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  destination text;
  campaign uuid;
begin
  if not coalesce(public.has_role(sender, 'admin'), false) or audience not in ('self', 'subscribers') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  select case when w.kind='bin' and (select count(*) from onlybins_admin_private.botw_results r where r.week=w.week)>1 then '/binboard?board=botw&view=past'
    when w.kind='bin' then '/bin/' || b.id::text else '/binfluencers?period=all&sort=lover' end
  into strict destination
  from onlybins_admin_private.weekly_winners w left join public.bins b on b.id = w.bin_id
  where w.week = winner_week and w.kind = winner_kind
    and (w.kind = 'binfluencer' or b.moderation_status = 'approved');
  campaign := public.onlybins_queue_push(sender, audience, notification_title, notification_body, destination);
  if campaign is not null and audience = 'subscribers' then
    insert into onlybins_admin_private.winner_announcements (campaign_id, week, kind)
    values (campaign, winner_week, winner_kind);
  end if;
  return campaign;
end;
$function$;

CREATE OR REPLACE FUNCTION ob_engagement.scheduled_events()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare cfg ob_engagement.delivery_settings; p ob_engagement.preferences; b ob_engagement.battles;
 today date:=(now() at time zone 'Europe/London')::date; local_now timestamp; last_day date; w record; badge_count int;
 last_run timestamptz; week_start date:=date_trunc('week',now() at time zone 'UTC')::date; tally int; next_period text;
begin
 if not pg_try_advisory_xact_lock(726291351) then return;end if;
 select * into strict cfg from ob_engagement.delivery_settings;
 if not exists(select from ob_engagement.preferences where cardinality(categories)>0) then return;end if;
 select * into b from ob_engagement.battles where not cancelled and starts_at<=now() and ends_at>now() order by starts_at desc limit 1;
 if extract(hour from now() at time zone 'Europe/London')>=cfg.digest_hour and not exists(select from ob_engagement.ranks where day=today) then
 with scores as (select person.id,2*(select count(*) from public.bins where owner_id=person.id and moderation_status='approved')+
 (select count(*) from public.votes v join public.bins x on x.id=v.bin_id where v.voter_id=person.id and x.moderation_status='approved')+
 (select coalesce(sum(case when decision='love' then 1 else -1 end),0) from public.votes v join public.bins x on x.id=v.bin_id where x.owner_id=person.id and x.moderation_status='approved') score
 from public.profiles person)
 insert into ob_engagement.ranks select id,today,rank() over(order by score desc) from scores on conflict do nothing;
 end if;
 for p in select * from ob_engagement.preferences where cardinality(categories)>0 loop
 local_now:=now() at time zone p.zone;
 
 if extract(isodow from local_now)=1 and extract(hour from local_now)>=cfg.digest_hour and 'battles'=any(p.categories)
 and exists(select from public.bins where moderation_status='approved' offset 1) then
 perform ob_engagement.emit(p.user_id,'battles','date-invite/'||local_now::date,'Fresh dates. Same questionable taste. Fancy a little Speed Dating?',
 '/speed-dating',now()+interval '1 day');end if;
 select count(*) into badge_count from ob_engagement.awards where user_id=p.user_id and historical;
 if badge_count>0 and now()<cfg.started_at+interval '30 days' then perform ob_engagement.emit(p.user_id,'badges','welcome',
 'You’ve already earned '||badge_count||' badges. Meet your collection.','/my-onlybins?section=achievements',cfg.started_at+interval '30 days');end if;
 if extract(hour from local_now)<cfg.digest_hour then continue;end if;
 for w in select a.*,x.title,(select count(*) from onlybins_admin_private.botw_results r where r.week=a.week) joint_count from onlybins_admin_private.weekly_winners a left join public.bins x on x.id=a.bin_id and x.moderation_status='approved'
 where a.week=week_start-7 and ((week_start::timestamp at time zone 'UTC')>=cfg.started_at) and (a.kind='binfluencer' or x.id is not null)
 and not exists(select from onlybins_admin_private.winner_announcements m where m.week=a.week and m.kind=a.kind)
 loop perform ob_engagement.emit(p.user_id,'rankings','weekly/'||w.week||'/'||w.kind,case when w.kind='bin' and w.joint_count>1 then 'It’s a perfect match! Meet this week’s joint Bin of the Week winners.' when w.kind='bin' then 'There’s a new hottie in town. Meet '||w.title||'.' else 'Meet this week’s most desirable Binfluencer.' end,
 case when w.kind='bin' and w.joint_count>1 then '/binboard?board=botw&view=past' when w.kind='bin' then '/bin/'||w.bin_id else '/binfluencers?period=weekly&sort=lover' end,(week_start+7)::timestamp at time zone 'UTC');end loop;
 for w in with scores as (select x.id,x.title,x.owner_id,rank() over(order by count(*) desc) place from public.votes v join public.bins x on x.id=v.bin_id
 where x.moderation_status='approved' and v.decision='love' and v.created_at>=week_start::timestamp at time zone 'UTC' group by x.id)
 select * from scores where place<=3 and owner_id=p.user_id loop
 perform ob_engagement.emit(p.user_id,'rankings','top3/'||week_start||'/'||w.id,'Things are getting serious. '||w.title||' is in the Discover weekly top three.','/binboard?period=weekly',(week_start+7)::timestamp at time zone 'UTC');end loop;
 if exists(select from ob_engagement.ranks n join ob_engagement.ranks o using(user_id) where n.user_id=p.user_id and n.day=today and o.day=today-1 and n.rank>o.rank) then
 perform ob_engagement.emit(p.user_id,'rankings','overtaken/'||week_start,'You’ve got competition on the Binfluencer board.','/binfluencers?period=all&sort=lover',now()+interval '1 day');end if;
 if exists(select from public.bins x where x.moderation_status='approved' and x.updated_at>=greatest(cfg.started_at,now()-interval '1 day')
 and x.owner_id<>p.user_id and not exists(select from public.votes where bin_id=x.id and voter_id=p.user_id)) then
 perform ob_engagement.emit(p.user_id,'discovery','discover/'||local_now::date,'Fresh bins have arrived. Fancy a swipe?','/',now()+interval '1 day');end if;
 select greatest(max(day),(select (created_at at time zone 'Europe/London')::date from public.profiles where id=p.user_id)) into last_day from ob_engagement.activity_days where user_id=p.user_id;
 if today-last_day in(7,30) and last_day>= (cfg.started_at at time zone 'Europe/London')::date then
 perform ob_engagement.emit(p.user_id,'reminders','away/'||last_day||'/'||(today-last_day),case today-last_day when 7 then 'We thought we had something special…' else 'Hey stranger. Remember us?' end,'/',now()+interval '1 day');end if;
 if 'summary'=any(p.categories) and (p.frequency='daily' or extract(isodow from local_now)=1) then
 last_run:=(local_now::date - case p.frequency when 'weekly' then 7 else 1 end)::timestamp at time zone p.zone;
 select count(*) into tally from ob_engagement.dates where voter=p.user_id and cast_at>=last_run and cast_at<local_now::date::timestamp at time zone p.zone;
 next_period:=p.frequency||'/'||local_now::date;
 perform ob_engagement.emit(p.user_id,'summary','digest/'||next_period,format('Your catch-up: %s Discover votes, %s dates and %s new badges.',
 (select count(*) from public.votes where voter_id=p.user_id and created_at>=last_run and created_at<local_now::date::timestamp at time zone p.zone),tally,
 (select count(*) from ob_engagement.awards where user_id=p.user_id and not historical and awarded_at>=last_run and awarded_at<local_now::date::timestamp at time zone p.zone)),
 '/my-onlybins?section=achievements',now()+interval '1 day');end if;
 end loop;
 delete from ob_engagement.ranks where day<today-8;
end $function$;
