begin;

alter table public.push_subscriptions add column id uuid not null default gen_random_uuid() unique;

create table public.push_campaigns (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references auth.users(id) on delete set null,
  title text not null,
  body text not null,
  path text not null,
  admins_only boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.push_campaign_devices (
  campaign_id uuid not null references public.push_campaigns(id) on delete cascade,
  subscription_id uuid not null,
  state text not null default 'pending'
    check (state in ('pending', 'sending', 'accepted', 'expired', 'failed', 'skipped', 'uncertain')),
  batch_id uuid,
  claimed_at timestamptz,
  primary key (campaign_id, subscription_id)
);

create index on public.push_campaign_devices (state, campaign_id, subscription_id)
  where state in ('pending', 'sending');
create index on public.push_campaigns (created_by, created_at desc);
alter table public.push_campaigns enable row level security;
alter table public.push_campaign_devices enable row level security;
revoke all on public.push_campaigns, public.push_campaign_devices from public, anon, authenticated;
grant all on public.push_campaigns, public.push_campaign_devices to service_role;

create function public.onlybins_queue_push(
  sender uuid, audience text, notification_title text, notification_body text, notification_path text
)
returns uuid language plpgsql set search_path = '' as $$
declare
  campaign uuid := gen_random_uuid();
begin
  if not public.onlybins_claim_push_dispatch(campaign, case when audience = 'self'
    then sender::text else 'subscribers' end) then
    return null;
  end if;

  insert into public.push_campaigns (id, created_by, title, body, path)
    values (campaign, sender, notification_title, notification_body, notification_path);
  insert into public.push_campaign_devices (campaign_id, subscription_id)
    select campaign, s.id from public.push_subscriptions s
    where audience = 'subscribers' or s.user_id = sender;
  return campaign;
end;
$$;

create function public.onlybins_take_push_batch()
returns table (batch_id uuid, campaign_id uuid, title text, body text, path text, admins_only boolean, subscription_ids uuid[])
language plpgsql set search_path = '' as $$
declare
  batch uuid := gen_random_uuid();
  campaign uuid;
begin
  -- At most one active batch across concurrent scheduler invocations.
  if not pg_catalog.pg_try_advisory_xact_lock(719266204) then return; end if;

  -- The provider may already have accepted a push if the Worker stopped after
  -- sending. Mark the outcome uncertain to avoid duplicating those deliveries.
  update public.push_campaign_devices d set state = 'uncertain'
    where d.state = 'sending' and d.claimed_at < now() - interval '2 minutes';
  if exists (select 1 from public.push_campaign_devices d where d.state = 'sending') then return; end if;

  -- Prevent delayed sends after a prolonged scheduler outage.
  update public.push_campaign_devices d set state = 'failed'
    from public.push_campaigns c where d.campaign_id = c.id and d.state = 'pending'
      and c.created_at < now() - interval '1 hour';

  -- Keep only recent dispatch results and audience snapshots.
  delete from public.push_campaigns c where c.created_at < now() - interval '7 days';

  select c.id into campaign from public.push_campaigns c
    where exists (select 1 from public.push_campaign_devices d
      where d.campaign_id = c.id and d.state = 'pending')
    order by c.created_at, c.id limit 1;
  if campaign is null then return; end if;

  return query
    with candidates as (
      select d.subscription_id from public.push_campaign_devices d
        where d.campaign_id = campaign and d.state = 'pending'
        order by d.subscription_id limit 15
    ), claimed as (
      update public.push_campaign_devices d set state = 'sending', batch_id = batch, claimed_at = now()
        from candidates x where d.campaign_id = campaign and d.subscription_id = x.subscription_id
        returning d.subscription_id
    )
    select batch, c.id, c.title, c.body, c.path, c.admins_only, array(select x.subscription_id from claimed x)
      from public.push_campaigns c where c.id = campaign;
end;
$$;

create function public.onlybins_finish_push_batch(batch uuid, results jsonb)
returns void language sql set search_path = '' as $$
  update public.push_campaign_devices d set state = r.state
    from pg_catalog.jsonb_to_recordset(results) as r(subscription_id uuid, state text)
    where d.batch_id = batch and d.subscription_id = r.subscription_id
      and d.state in ('sending', 'uncertain')
      and r.state in ('accepted', 'expired', 'failed', 'skipped', 'uncertain');
$$;

create function public.onlybins_latest_push_campaign(sender uuid)
returns table (id uuid, pending integer, accepted integer, expired integer, failed integer, skipped integer, uncertain integer)
language sql stable set search_path = '' as $$
  select c.id,
    (count(*) filter (where d.state in ('pending', 'sending')))::integer,
    (count(*) filter (where d.state = 'accepted'))::integer,
    (count(*) filter (where d.state = 'expired'))::integer,
    (count(*) filter (where d.state = 'failed'))::integer,
    (count(*) filter (where d.state = 'skipped'))::integer,
    (count(*) filter (where d.state = 'uncertain'))::integer
  from (select p.id from public.push_campaigns p where p.created_by = sender
    order by p.created_at desc, p.id desc limit 1) c
  left join public.push_campaign_devices d on d.campaign_id = c.id
  group by c.id;
$$;

create function public.onlybins_push_delivery_subscription(device uuid, admin_required boolean)
returns table (endpoint text, p256dh text, auth text)
language sql stable set search_path = '' as $$
  select s.endpoint, s.p256dh, s.auth from public.push_subscriptions s where s.id = device
    and (not admin_required or public.has_role(s.user_id, 'admin'));
$$;

create function public.onlybins_queue_admin_alert(alert_title text, alert_body text)
returns void language sql set search_path = '' as $$
  with audience as materialized (
    select s.id from public.push_subscriptions s where public.has_role(s.user_id, 'admin')
  ), campaign as (
    insert into public.push_campaigns (title, body, path, admins_only)
      select alert_title, alert_body, '/moderation', true
      where exists (select 1 from audience)
      returning id
  )
  insert into public.push_campaign_devices (campaign_id, subscription_id)
    select campaign.id, audience.id from campaign cross join audience;
$$;

create function public.onlybins_notify_confirmed_signup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.onlybins_queue_admin_alert(
    'New OnlyBins member', 'Someone new has confirmed their OnlyBins account.'
  );
  return new;
end;
$$;

create function public.onlybins_notify_pending_bin()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.onlybins_queue_admin_alert(
    'New bin to moderate', 'A new bin is waiting for review in OnlyBins.'
  );
  return new;
end;
$$;

create trigger onlybins_notify_signup_already_confirmed after insert on auth.users
  for each row when (new.email_confirmed_at is not null)
  execute function public.onlybins_notify_confirmed_signup();

create trigger onlybins_notify_signup_confirmation after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.onlybins_notify_confirmed_signup();

create trigger onlybins_notify_bin_submitted after insert on public.bins
  for each row when (new.moderation_status = 'pending')
  execute function public.onlybins_notify_pending_bin();

revoke all on function public.onlybins_queue_admin_alert(text, text),
  public.onlybins_notify_confirmed_signup(), public.onlybins_notify_pending_bin(),
  public.onlybins_push_delivery_subscription(uuid, boolean) from public, anon, authenticated;
grant execute on function public.onlybins_push_delivery_subscription(uuid, boolean) to service_role;

revoke all on function public.onlybins_queue_push(uuid, text, text, text, text),
  public.onlybins_take_push_batch(), public.onlybins_finish_push_batch(uuid, jsonb),
  public.onlybins_latest_push_campaign(uuid) from public, anon, authenticated;
grant execute on function public.onlybins_queue_push(uuid, text, text, text, text),
  public.onlybins_take_push_batch(), public.onlybins_finish_push_batch(uuid, jsonb),
  public.onlybins_latest_push_campaign(uuid) to service_role;

commit;
