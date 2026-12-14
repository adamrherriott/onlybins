-- Apply transactionally. The scheduler is installed separately after verification.
create schema if not exists ob_engagement;
revoke all on schema ob_engagement from public, anon, authenticated;
create table ob_engagement.settings (
  singleton boolean primary key default true check(singleton),
  cadence text not null default 'weekly' check(cadence in ('weekly','daily'))
);
insert into ob_engagement.settings default values;
create table ob_engagement.battles (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null unique,
  ends_at timestamptz not null check(ends_at > starts_at),
  cadence text not null check(cadence in ('weekly','daily')),
  left_bin uuid not null,
  right_bin uuid not null check(left_bin <> right_bin),
  cancelled boolean not null default false
);
create index battles_pair on ob_engagement.battles(least(left_bin,right_bin),greatest(left_bin,right_bin));
create index battles_left on ob_engagement.battles(left_bin,starts_at desc);
create index battles_right on ob_engagement.battles(right_bin,starts_at desc);
create table ob_engagement.ballots (
  battle_id uuid references ob_engagement.battles on delete cascade,
  voter_id uuid references auth.users on delete cascade,
  bin_id uuid not null,
  cast_at timestamptz not null default now(),
  primary key(battle_id,voter_id)
);
create index ballots_voter on ob_engagement.ballots(voter_id);
create table ob_engagement.battle_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  slot timestamptz not null,
  action text not null,
  battle_id uuid,
  unique(slot,action)
);
create function ob_engagement.window_for(moment timestamptz, cadence text)
returns table(opens timestamptz, closes timestamptz) language sql stable set search_path='' as $$
  with w as (select date_trunc(case cadence when 'daily' then 'day' else 'week' end,
    moment at time zone 'Europe/London') s)
  select s at time zone 'Europe/London',
    (s + case cadence when 'daily' then interval '1 day' else interval '7 days' end) at time zone 'Europe/London' from w
$$;

create function ob_engagement.tick() returns void language plpgsql security definer set search_path='' as $$
declare cadence_now text; s timestamptz; e timestamptz; a uuid; b uuid; battle uuid;
begin
  select cadence into strict cadence_now from ob_engagement.settings for update;
  select opens,closes into s,e from ob_engagement.window_for(now(),cadence_now);
  if exists(select from ob_engagement.battles where starts_at<=now() and ends_at>now()) then return; end if;
  -- Respect a mid-period admin reschedule and a completed daily slot when switching to weekly.
  if exists(select from ob_engagement.battles where starts_at=s) then return; end if;
  select greatest(s,coalesce(max(ends_at),s)) into s from ob_engagement.battles where ends_at<=now();
  select least(e,coalesce(min(starts_at),e)) into e from ob_engagement.battles where starts_at>now();
  if s>=e then return; end if;
  with appearances as (
    select left_bin id,starts_at from ob_engagement.battles where not cancelled and starts_at<=now()
    union all select right_bin,starts_at from ob_engagement.battles where not cancelled and starts_at<=now()
  ), eligible as (
    select x.*, (select max(starts_at) from appearances where id=x.id) last_seen
    from public.bins x where x.moderation_status='approved'
  ), prev as (select max(starts_at) t from appearances)
  select x.id,y.id into a,b from eligible x join eligible y on x.id<y.id cross join prev
  order by
    (select count(*) from ob_engagement.battles h where not h.cancelled
       and least(h.left_bin,h.right_bin)=x.id and greatest(h.left_bin,h.right_bin)=y.id),
    (coalesce(x.last_seen=prev.t,false)::int + coalesce(y.last_seen=prev.t,false)::int),
    greatest(coalesce(x.last_seen,'-infinity'),coalesce(y.last_seen,'-infinity')),
    (x.owner_id=y.owner_id), (lower(x.country)=lower(y.country)), (x.category=y.category),
    (lower(x.city)=lower(y.city)), least(x.created_at,y.created_at),
    md5(x.id::text||y.id::text||s::text) limit 1;
  if a is null then
    insert into ob_engagement.battle_log(slot,action) values(s,'Too few approved bins') on conflict do nothing;
    return;
  end if;
  insert into ob_engagement.battles(starts_at,ends_at,cadence,left_bin,right_bin)
  values(s,e,cadence_now,a,b) returning id into battle;
  insert into ob_engagement.battle_log(slot,action,battle_id) values(s,'Automatic selection',battle) on conflict do nothing;
end $$;

-- Removed entries are represented by placeholders in history. An open contest is voided.
create function ob_engagement.withdraw_bin() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='DELETE' or new.moderation_status<>'approved' then
    with stopped as (update ob_engagement.battles set cancelled=true where ends_at>now() and not cancelled
      and old.id in(left_bin,right_bin) returning id,starts_at)
    insert into ob_engagement.battle_log(slot,action,battle_id) select starts_at,'Contestant withdrawn',id from stopped on conflict do nothing;
  end if;
  return null;
end $$;
create trigger ob_battle_withdrawal after delete or update of moderation_status on public.bins
for each row execute function ob_engagement.withdraw_bin();

create function public.ob_battle_vote(p_battle uuid,p_bin uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare contest ob_engagement.battles; who uuid:=auth.uid();
begin
  if not exists(select from auth.users where id=who and email_confirmed_at is not null)
    then raise exception 'Verify your email to vote.' using errcode='42501'; end if;
  perform onlybins_legal_private.require_current_agreement();
  select * into contest from ob_engagement.battles where id=p_battle for share;
  if contest.id is null or contest.cancelled or clock_timestamp()<contest.starts_at or clock_timestamp()>=contest.ends_at
    or p_bin is null or p_bin not in(contest.left_bin,contest.right_bin)
    or (select count(*) from public.bins where id in(contest.left_bin,contest.right_bin) and moderation_status='approved')<>2
    then raise exception 'This battle is unavailable.'; end if;
  insert into ob_engagement.ballots(battle_id,voter_id,bin_id) values(p_battle,who,p_bin) on conflict do nothing;
  return found;
end $$;

create function ob_engagement.card(b ob_engagement.battles, admin_view boolean) returns jsonb
language sql stable set search_path='' as $$
  with mine as (select bin_id from ob_engagement.ballots where battle_id=b.id and voter_id=auth.uid()),
  flags as (select not b.cancelled and (admin_view or b.ends_at<=now() or exists(select from mine)) reveal)
  select jsonb_build_object('id',b.id,'start',b.starts_at,'end',b.ends_at,'cadence',b.cadence,
    'cancelled',b.cancelled,'choice',(select bin_id from mine),'sides',(
    select jsonb_agg(jsonb_build_object('id',x.id,'title',coalesce(x.title,'Bin withdrawn'),
      'city',x.city,'country',x.country,'votes',case when flags.reveal then
        (select count(*) from ob_engagement.ballots v where v.battle_id=b.id and v.bin_id=side.id) end) order by side.pos)
    from (values(b.left_bin,1),(b.right_bin,2)) side(id,pos)
    left join public.bins x on x.id=side.id and x.moderation_status='approved')) from flags
$$;
create function public.ob_battle_current() returns jsonb language sql stable security definer set search_path='' as $$
 select ob_engagement.card(b,false) from ob_engagement.battles b where b.starts_at<=now() and b.ends_at>now() order by starts_at desc limit 1
$$;
create function public.ob_battle_history(p_before timestamptz default null) returns setof jsonb language sql stable security definer set search_path='' as $$
 select ob_engagement.card(b,false) from ob_engagement.battles b where ends_at<=now() and (p_before is null or starts_at<p_before)
 order by starts_at desc limit 24
$$;
create function public.ob_bin_honours(p_bin uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('battles',(select count(*) from ob_engagement.battles b where not cancelled and ends_at<=now()
    and p_bin in(left_bin,right_bin) and (select count(*) filter(where v.bin_id=p_bin)>0
      and count(*) filter(where v.bin_id=p_bin)*2>=count(*) from ob_engagement.ballots v where v.battle_id=b.id)),
    'weekly',(select count(*) from onlybins_admin_private.weekly_winners where kind='bin' and bin_id=p_bin))
  where exists(select from public.bins where id=p_bin and moderation_status='approved')
$$;
create function public.ob_battle_manage(p_action text,p_id uuid default null,p_left uuid default null,p_right uuid default null,
  p_start timestamptz default null,p_end timestamptz default null,p_cadence text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b ob_engagement.battles; current_cadence text;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'Administrator access required.' using errcode='42501'; end if;
  select cadence into current_cadence from ob_engagement.settings for update;
  if p_action='cadence' then update ob_engagement.settings set cadence=p_cadence;
  elsif p_action='retry' then perform ob_engagement.tick();
  elsif p_action in ('cancel','save') then
    if p_id is not null then
      select * into strict b from ob_engagement.battles where id=p_id for update;
      if b.ends_at<=now() then raise exception 'This battle has finished.'; end if;
    end if;
    if p_action='cancel' and b.id is not null then
      update ob_engagement.battles set cancelled=true where id=b.id;
    elsif p_action='save' then
      if b.id is not null and exists(select from ob_engagement.ballots where battle_id=b.id)
        then raise exception 'Votes have been cast. Cancel this battle to keep its voting record.'; end if;
      if (select count(*) from public.bins where moderation_status='approved' and id in(p_left,p_right))<>2
        or p_start is null or p_end is null or p_end<=p_start or p_end<=now()
        or (p_start<now() and p_start is distinct from b.starts_at)
        then raise exception 'Choose two approved bins and a valid time window.'; end if;
      if exists(select from ob_engagement.battles where id is distinct from p_id and not cancelled
        and tstzrange(starts_at,ends_at) && tstzrange(p_start,p_end)) then raise exception 'Another battle overlaps these dates.'; end if;
      if b.id is null then insert into ob_engagement.battles(starts_at,ends_at,left_bin,right_bin,cadence)
        values(p_start,p_end,p_left,p_right,current_cadence) returning * into b;
      else update ob_engagement.battles set starts_at=p_start,ends_at=p_end,left_bin=p_left,right_bin=p_right,cancelled=false where id=b.id; end if;
    else raise exception 'Select a battle.'; end if;
    insert into ob_engagement.battle_log(slot,action,battle_id) values(clock_timestamp(),p_action,b.id);
  elsif p_action<>'list' or p_action is null then raise exception 'Unknown battle action.'; end if;
  return jsonb_build_object('cadence',(select cadence from ob_engagement.settings),
    'battles',(select coalesce(jsonb_agg(ob_engagement.card(b,true) order by starts_at desc),'[]') from
      (select * from ob_engagement.battles order by starts_at desc limit 60)b),
    'log',(select coalesce(jsonb_agg(to_jsonb(l) order by id desc),'[]') from (select * from ob_engagement.battle_log order by id desc limit 50)l));
end $$;
revoke all on all functions in schema ob_engagement from public,anon,authenticated;
revoke all on all tables in schema ob_engagement from public,anon,authenticated;
revoke all on function public.ob_battle_vote(uuid,uuid),public.ob_battle_manage(text,uuid,uuid,uuid,timestamptz,timestamptz,text) from public, anon, authenticated;
grant execute on function public.ob_battle_vote(uuid,uuid),public.ob_battle_manage(text,uuid,uuid,uuid,timestamptz,timestamptz,text) to authenticated;
revoke all on function public.ob_battle_current(),public.ob_battle_history(timestamptz),public.ob_bin_honours(uuid) from public;
grant execute on function public.ob_battle_current(),public.ob_battle_history(timestamptz),public.ob_bin_honours(uuid) to anon,authenticated;
