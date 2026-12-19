begin;
alter table public.push_campaigns add column event_key text unique;
alter table public.push_campaign_devices
  add column attempts integer not null default 0,
  add column next_attempt_at timestamptz not null default now(),
  add column completed_at timestamptz,
  add column receipt_token uuid not null default gen_random_uuid() unique,
  add column received_at timestamptz,
  add column displayed_at timestamptz;
-- Existing campaigns retain their original timestamps; do not invent delivery receipts.
create or replace function public.onlybins_take_push_batch()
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
  update public.push_campaign_devices d set state = 'uncertain', completed_at=now()
    where d.state = 'sending' and d.claimed_at < now() - interval '2 minutes';
  if exists (select 1 from public.push_campaign_devices d where d.state = 'sending') then return; end if;

  -- Prevent delayed sends after a prolonged scheduler outage.
  update public.push_campaign_devices d set state = 'failed', completed_at=now()
    from public.push_campaigns c where d.campaign_id = c.id and d.state = 'pending'
      and c.created_at < now() - case when c.admins_only then interval '24 hours' else interval '1 hour' end;

  -- Keep only recent dispatch results and audience snapshots.
  delete from public.push_campaigns c where c.created_at < now() - case when c.admins_only then interval '30 days' else interval '7 days' end;

  select c.id into campaign from public.push_campaigns c
    where exists (select 1 from public.push_campaign_devices d
      where d.campaign_id = c.id and d.state = 'pending' and d.next_attempt_at <= now())
    order by c.admins_only desc, c.created_at, c.id limit 1;
  if campaign is null then return; end if;

  return query
    with candidates as (
      select d.subscription_id from public.push_campaign_devices d
        where d.campaign_id = campaign and d.state = 'pending' and d.next_attempt_at <= now()
        order by d.subscription_id limit 15
    ), claimed as (
      update public.push_campaign_devices d set state = 'sending', batch_id = batch, claimed_at = now(), attempts = d.attempts + 1
        from candidates x where d.campaign_id = campaign and d.subscription_id = x.subscription_id
        returning d.subscription_id
    )
    select batch, c.id, c.title, c.body, c.path, c.admins_only, array(select x.subscription_id from claimed x)
      from public.push_campaigns c where c.id = campaign;
end;
$$;


create or replace function public.onlybins_finish_push_batch(batch uuid, results jsonb)
returns void language sql set search_path = '' as $$
  update public.push_campaign_devices d set
    state = case when r.state='retry' and c.admins_only and d.attempts < 4 then 'pending'
      when r.state='retry' then 'failed' else r.state end,
    next_attempt_at = case when r.state='retry' then now() + make_interval(secs =>
      greatest(case d.attempts when 1 then 60 when 2 then 300 else 900 end,
      least(coalesce(r.retry_after_seconds,0),86400))) else d.next_attempt_at end,
    completed_at = case when r.state='retry' and c.admins_only and d.attempts < 4 then null else now() end
  from pg_catalog.jsonb_to_recordset(results) as r(subscription_id uuid, state text, retry_after_seconds integer),
    public.push_campaigns c
  where d.campaign_id=c.id and d.batch_id=batch and d.subscription_id=r.subscription_id
    and d.state in ('sending','uncertain')
    and r.state in ('accepted','expired','failed','skipped','uncertain','retry');
$$;

-- A durable event ID prevents duplicate campaigns for the same source event.
-- Record even if no administrator currently has an enabled device.
create function public.onlybins_queue_admin_event(event_id text, alert_title text, alert_body text)
returns void language sql set search_path='' as $$
  with campaign as (
    insert into public.push_campaigns(event_key,title,body,path,admins_only)
    values(event_id,alert_title,alert_body,case when event_id like 'bin:%' then '/moderation' else '/admin?view=users' end,true)
    on conflict(event_key) do nothing returning id
  )
  insert into public.push_campaign_devices(campaign_id,subscription_id)
    select campaign.id,s.id from campaign cross join public.push_subscriptions s
    where public.has_role(s.user_id,'admin');
$$;
revoke all on function public.onlybins_queue_admin_event(text,text,text) from public,anon,authenticated;
create or replace function public.onlybins_notify_confirmed_signup()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform public.onlybins_queue_admin_event('member:'||new.id::text,'New OnlyBins member','Someone new has confirmed their OnlyBins account.');
  return new;
end;
$$;
create or replace function public.onlybins_notify_pending_bin()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform public.onlybins_queue_admin_event('bin:'||new.id::text,'New bin to moderate','A new bin is waiting for review in OnlyBins.');
  return new;
end;
$$;
-- A random, per-device capability authorises only an idempotent receipt update.
-- No device identifiers, endpoint, receipt token or user details are returned.
create function public.onlybins_admin_push_receipt(token uuid, displayed boolean)
returns void language sql set search_path='' as $$
  update public.push_campaign_devices d set
    received_at = coalesce(d.received_at,now()),
    displayed_at = case when displayed then coalesce(d.displayed_at,now()) else d.displayed_at end
  from public.push_campaigns c
  where c.id=d.campaign_id and c.admins_only and d.receipt_token=token
    and d.claimed_at is not null and c.created_at >= now()-interval '30 days';
$$;
revoke all on function public.onlybins_admin_push_receipt(uuid,boolean) from public,anon,authenticated;
grant execute on function public.onlybins_admin_push_receipt(uuid,boolean) to service_role;
create function public.onlybins_admin_push_history()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(),'admin') then
    raise exception 'Administrator access required' using errcode='42501';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(h) order by h.created_at desc) from (
    select c.id,c.title,c.created_at, count(d.subscription_id) as devices,
      count(*) filter(where d.state='accepted') as accepted,
      count(*) filter(where d.received_at is not null) as received,
      count(*) filter(where d.displayed_at is not null) as displayed,
      count(*) filter(where d.state in ('pending','sending')) as pending,
      count(*) filter(where d.state='pending' and d.attempts>0) as retrying,
      count(*) filter(where d.state in ('expired','failed','skipped','uncertain')) as unsuccessful,
      min(d.claimed_at) as claimed_at, max(d.completed_at) as completed_at,
      max(d.displayed_at) as displayed_at
    from public.push_campaigns c left join public.push_campaign_devices d on c.id=d.campaign_id
    where c.admins_only and c.created_at >= now()-interval '30 days'
    group by c.id order by c.created_at desc limit 200
  ) h),'[]'::jsonb);
end;
$$;
revoke all on function public.onlybins_admin_push_history() from public,anon,authenticated;
grant execute on function public.onlybins_admin_push_history() to authenticated;
commit;
