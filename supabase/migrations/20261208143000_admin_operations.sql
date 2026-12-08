begin;

create table onlybins_admin_private.closed_weeks (
  week date primary key,
  closed_at timestamptz not null default now()
);
create table onlybins_admin_private.weekly_winners (
  week date references onlybins_admin_private.closed_weeks on delete cascade,
  kind text check (kind in ('bin', 'binfluencer')),
  bin_id uuid references public.bins on delete cascade,
  profile_id uuid references public.profiles on delete cascade,
  score bigint not null,
  primary key (week, kind),
  check ((kind = 'bin' and bin_id is not null and profile_id is null) or
         (kind = 'binfluencer' and profile_id is not null and bin_id is null))
);
create table onlybins_admin_private.winner_announcements (
  campaign_id uuid primary key,
  week date not null,
  kind text not null,
  queued_at timestamptz not null default now(),
  accepted_at timestamptz,
  foreign key (week, kind) references onlybins_admin_private.weekly_winners on delete cascade
);

-- The existing push worker closes the previous UTC week. Keep the first result,
-- including weeks without a winner, so later edits never recalculate the prize.
create function onlybins_admin_private.close_week(target date)
returns void language plpgsql set search_path = '' as $$
declare
  starts timestamptz := target::timestamp at time zone 'UTC';
  ends timestamptz := (target + 7)::timestamp at time zone 'UTC';
begin
  if ends > now() then return; end if;
  insert into onlybins_admin_private.closed_weeks(week) values (target) on conflict do nothing;
  if not found then return; end if;

  with eligible as materialized (
    select id, owner_id, created_at from public.bins
    where moderation_status = 'approved' and created_at < ends
  ), weekly_votes as materialized (
    select v.bin_id, b.owner_id, v.voter_id, v.decision
    from public.votes v join eligible b on b.id = v.bin_id
    where v.created_at >= starts and v.created_at < ends
  ), bin_winner as (
    select bin_id, count(*) as score from weekly_votes where decision = 'love'
    group by bin_id order by score desc, bin_id limit 1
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
$$;
revoke all on function onlybins_admin_private.close_week(date) from public, anon, authenticated;

create function public.onlybins_close_previous_week()
returns void language sql security definer set search_path = '' as $$
  select onlybins_admin_private.close_week(date_trunc('week', now() at time zone 'UTC')::date - 7)
$$;
revoke all on function public.onlybins_close_previous_week() from public, anon, authenticated;
grant execute on function public.onlybins_close_previous_week() to service_role;

-- Reconstruct up to 12 past weeks using the records available at installation.
select onlybins_admin_private.close_week(date_trunc('week', now() at time zone 'UTC')::date - 7 * n)
from generate_series(1, 12) as weeks(n);

create function public.onlybins_admin_details(section text)
returns jsonb language plpgsql security definer stable set search_path = '' as $$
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
        'week', w.week, 'kind', w.kind, 'binId', w.bin_id, 'name', coalesce(b.title, p.username),
        'score', w.score, 'canSend', w.kind = 'binfluencer' or coalesce(b.moderation_status = 'approved', false),
        'lastQueued', a.queued, 'lastAccepted', a.accepted
      ) order by w.week desc, w.kind), '[]'::jsonb) into result
      from onlybins_admin_private.weekly_winners w
      left join public.bins b on b.id = w.bin_id
      left join public.profiles p on p.id = w.profile_id
      left join lateral (
        select max(queued_at) queued, max(accepted_at) accepted
        from onlybins_admin_private.winner_announcements a where a.week = w.week and a.kind = w.kind
      ) a on true;
    else raise exception 'Unknown dashboard section' using errcode = '22023';
  end case;
  return result;
end;
$$;
revoke all on function public.onlybins_admin_details(text) from public, anon;
grant execute on function public.onlybins_admin_details(text) to authenticated;

create function public.onlybins_queue_winner_push(
  sender uuid, audience text, notification_title text, notification_body text,
  winner_week date, winner_kind text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  destination text;
  campaign uuid;
begin
  if not coalesce(public.has_role(sender, 'admin'), false) or audience not in ('self', 'subscribers') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  select case w.kind when 'bin' then '/bin/' || b.id::text else '/binfluencers?period=all&sort=lover' end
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
$$;
revoke all on function public.onlybins_queue_winner_push(uuid,text,text,text,date,text) from public, anon, authenticated;
grant execute on function public.onlybins_queue_winner_push(uuid,text,text,text,date,text) to service_role;

create function onlybins_admin_private.record_winner_acceptance()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update onlybins_admin_private.winner_announcements set accepted_at = now()
  where campaign_id = new.campaign_id and accepted_at is null;
  return new;
end;
$$;
revoke all on function onlybins_admin_private.record_winner_acceptance() from public, anon, authenticated;
create trigger onlybins_record_winner_acceptance after update of state on public.push_campaign_devices
for each row when (new.state = 'accepted' and old.state is distinct from new.state)
execute function onlybins_admin_private.record_winner_acceptance();

commit;
