-- Expose aggregate dashboard data only after checking the caller's existing admin role.
create schema if not exists onlybins_admin_private;
revoke all on schema onlybins_admin_private from public, anon;
grant usage on schema onlybins_admin_private to authenticated;

create or replace function onlybins_admin_private.overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today date := (statement_timestamp() at time zone 'Europe/London')::date;
  current_week timestamp := date_trunc('week', statement_timestamp() at time zone 'UTC');
  result jsonb;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  with dates as (
    select today - offset_days as day from generate_series(0, 29) as offsets(offset_days)
  ), limits as (
    select day,
      (day + 1)::timestamp at time zone 'Europe/London' as day_end,
      day::timestamp at time zone 'Europe/London' as day_start,
      (day - 6)::timestamp at time zone 'Europe/London' as week_start,
      (day - 29)::timestamp at time zone 'Europe/London' as month_start
    from dates
  ), activity as materialized (
    select voter_id as account, created_at from public.votes
      where created_at >= ((today - 58)::timestamp at time zone 'Europe/London')
    union all
    select owner_id, created_at from public.bins
      where created_at >= ((today - 58)::timestamp at time zone 'Europe/London')
  ), series as (
    select day,
      (select count(*) from auth.users where created_at < day_end) as registered,
      (select count(*) from auth.users where created_at >= day_start and created_at < day_end) as signups,
      (select count(*) from public.bins where created_at >= day_start and created_at < day_end) as uploads,
      (select count(*) from public.votes where decision = 'love' and created_at >= day_start and created_at < day_end) as loves,
      (select count(*) from public.votes where decision = 'pass' and created_at >= day_start and created_at < day_end) as passes,
      (select count(distinct account) from activity where created_at >= day_start and created_at < day_end) as daily,
      (select count(distinct account) from activity where created_at >= week_start and created_at < day_end) as weekly,
      (select count(distinct account) from activity where created_at >= month_start and created_at < day_end) as monthly
    from limits
  ), rankings as (
    select 'uploads' as metric, owner_id as account, count(*) as total
      from public.bins where moderation_status = 'approved' group by owner_id
    union all
    select 'votes', voter_id, count(*) from public.votes group by voter_id
    union all
    select 'loves', bins.owner_id, count(*) from public.votes
      join public.bins on bins.id = votes.bin_id
      where votes.decision = 'love' and bins.moderation_status = 'approved' group by bins.owner_id
  ), past_tallies as (
    select date_trunc('week', votes.created_at at time zone 'UTC') as week,
      bins.id, bins.title, coalesce(profiles.display_name, profiles.username) as uploader,
      count(*) as loves
    from public.votes
    join public.bins on bins.id = votes.bin_id
    join public.profiles on profiles.id = bins.owner_id
    where votes.decision = 'love' and bins.moderation_status = 'approved'
      and votes.created_at >= ((current_week - interval '12 weeks') at time zone 'UTC')
      and votes.created_at < (current_week at time zone 'UTC')
    group by 1, bins.id, bins.title, profiles.display_name, profiles.username
  ), past_winners as (
    select distinct on (week) week::date as week, id, title, uploader, loves
    from past_tallies order by week desc, loves desc, id
  ), ranked_accounts as (
    select metric, coalesce(profiles.display_name, profiles.username) as name, total,
      row_number() over (partition by metric order by total desc, account) as rank
    from rankings join public.profiles on profiles.id = rankings.account
  )
  select jsonb_build_object(
    'registered', (select count(*) from auth.users),
    'published', (select count(*) from public.bins where moderation_status = 'approved'),
    'votes', (select count(*) from public.votes),
    'pending', (select count(*) from public.bins where moderation_status = 'pending'),
    'series', (select jsonb_agg(to_jsonb(series) order by day) from series),
    'rankings', coalesce((select jsonb_agg(to_jsonb(ranked_accounts) order by metric, rank)
      from ranked_accounts where rank <= 5), '[]'::jsonb),
    'weekEnds', (current_week + interval '1 week') at time zone 'UTC',
    'pastWinners', coalesce((select jsonb_agg(to_jsonb(past_winners) order by week desc)
      from past_winners), '[]'::jsonb),
    'weeklyBins', coalesce((select jsonb_agg(jsonb_build_object(
      'id', bin_id, 'title', title, 'rank', rank, 'loves', love_count
    ) order by rank, bin_id) from (select * from public.binboard_loves('weekly')
      order by rank, bin_id limit 5) as standings), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

revoke all on function onlybins_admin_private.overview() from public, anon;
grant execute on function onlybins_admin_private.overview() to authenticated;

create or replace function public.onlybins_admin_overview()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select onlybins_admin_private.overview()
$$;

revoke all on function public.onlybins_admin_overview() from public, anon;
grant execute on function public.onlybins_admin_overview() to authenticated;
