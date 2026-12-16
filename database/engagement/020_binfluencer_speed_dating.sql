-- Binfluencer participation and popularity. Apply after engagement 019.
-- The private aggregate is shared by live rankings and immutable weekly closure.
-- Scores use integer half-point units internally, then divide by two.
create function onlybins_admin_private.binfluencer_totals(
  starts timestamptz, ends timestamptz, all_votes boolean default false
) returns table(account uuid, uploads bigint, loves bigint, passes bigint,
  loved bigint, passed bigint, dates_cast bigint, score numeric, active boolean)
language sql stable set search_path = '' as $$
  with eligible as materialized (
    select id, owner_id, created_at from public.bins
    where moderation_status='approved' and created_at < ends
  ), votes as materialized (
    select v.voter_id, v.decision, b.owner_id
    from public.votes v left join eligible b on b.id=v.bin_id
    where v.created_at >= starts and v.created_at < ends
      and (b.id is not null or all_votes)
  ), dates as materialized (
    select d.voter, w.owner_id, (a.id is not null and b.id is not null) eligible
    from ob_engagement.dates d
    left join eligible a on a.id=d.lo
    left join eligible b on b.id=d.hi
    left join eligible w on w.id=d.winner
    where d.cast_at >= starts and d.cast_at < ends
      and ((a.id is not null and b.id is not null) or all_votes)
  ), events(account, uploads, loves, passes, loved, passed, dates_cast, half_points, active) as (
    select owner_id, 1, 0, 0, 0, 0, 0, 4, true
    from eligible where created_at >= starts
    union all
    select voter_id, 0, 0, 0, (decision='love')::int, (decision='pass')::int, 0,
      case when owner_id<>voter_id then 2 else 0 end, coalesce(owner_id<>voter_id,false)
    from votes
    union all
    select owner_id, 0, (decision='love')::int, (decision='pass')::int, 0, 0, 0,
      case when owner_id=voter_id then 0 when decision='love' then 4 else -2 end,
      owner_id<>voter_id
    from votes where owner_id is not null
    union all
    select voter, 0, 0, 0, 0, 0, 1,
      case when eligible and owner_id<>voter then 1 else 0 end,
      coalesce(eligible and owner_id<>voter,false)
    from dates
    union all
    select owner_id, 0, 0, 0, 0, 0, 0, 2, true
    from dates where eligible and owner_id<>voter
  )
  select e.account, sum(e.uploads), sum(e.loves), sum(e.passes), sum(e.loved),
    sum(e.passed), sum(e.dates_cast), sum(e.half_points)::numeric/2, bool_or(e.active)
  from events e group by e.account
$$;
revoke all on function onlybins_admin_private.binfluencer_totals(timestamptz,timestamptz,boolean) from public, anon, authenticated;

-- Service-only aggregate: never return individual voter records.
create function public.ob_binfluencer_totals(
  p_start timestamptz, p_end timestamptz, p_all_votes boolean default false,
  p_all_accounts boolean default false
) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'username',p.username,'avatar',p.avatar_url,
    'binCount',coalesce(t.uploads,0),'loveCount',coalesce(t.loves,0),
    'passCount',coalesce(t.passes,0),'votedLoveCount',coalesce(t.loved,0),
    'votedPassCount',coalesce(t.passed,0),'dateCount',coalesce(t.dates_cast,0),
    'score',coalesce(t.score,0),'loverActive',coalesce(t.active,false)
  )),'[]'::jsonb)
  from public.profiles p
  left join onlybins_admin_private.binfluencer_totals(coalesce(p_start,'-infinity'::timestamptz),p_end,p_all_votes) t on t.account=p.id
  where p_all_accounts or t.account is not null
$$;
revoke all on function public.ob_binfluencer_totals(timestamptz,timestamptz,boolean,boolean) from public, anon, authenticated;
grant execute on function public.ob_binfluencer_totals(timestamptz,timestamptz,boolean,boolean) to service_role;

-- Exact half-points in future winner records. The only dependent view is
-- recreated with the original integer score type for bin (not person) awards.
drop view onlybins_admin_private.botw_archive;
alter table onlybins_admin_private.weekly_winners alter column score type numeric using score::numeric;
create view onlybins_admin_private.botw_archive as
select r.week,r.bin_id,r.score,'combined'::text scoring
from onlybins_admin_private.botw_results r
union all
select w.week,w.bin_id,w.score::bigint,'discover'::text
from onlybins_admin_private.weekly_winners w
where w.kind='bin' and not exists (
  select 1 from onlybins_admin_private.botw_results r where r.week=w.week
);
revoke all on onlybins_admin_private.botw_archive from public, anon, authenticated;

-- Completed weeks must read the recorded result, not recalculate it using
-- today's votes/moderation or a later scoring model.
create function public.ob_binfluencer_winner(p_week date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('username',p.username,'score',w.score,
    'week',w.week::text||'T00:00:00.000Z')
  from onlybins_admin_private.weekly_winners w join public.profiles p on p.id=w.profile_id
  where w.week=p_week and w.kind='binfluencer'
$$;
revoke all on function public.ob_binfluencer_winner(date) from public, anon, authenticated;
grant execute on function public.ob_binfluencer_winner(date) to service_role;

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
  ), person_winner as (
    select p.id,t.score
    from onlybins_admin_private.binfluencer_totals(starts,ends,false) t
    join public.profiles p on p.id=t.account
    where t.active
    order by t.score desc, lower(p.username), p.id limit 1
  )
  insert into onlybins_admin_private.weekly_winners(week, kind, score, bin_id, profile_id)
  select target, 'bin', score, bin_id, null::uuid from bin_winner
  union all select target, 'binfluencer', score, null::uuid, id from person_winner;
end;
$function$

