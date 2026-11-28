begin;

create table public.push_subscriptions (
  endpoint text primary key check (length(endpoint) <= 2048),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  consented_at timestamptz not null default now()
);
create index on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant insert (endpoint, user_id, p256dh, auth) on public.push_subscriptions to authenticated;
grant all on public.push_subscriptions to service_role;
create policy "Manage own push subscriptions" on public.push_subscriptions
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.email_update_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null,
  changed_at timestamptz not null default now(),
  wording_version text not null default 'onlybins-updates-v1'
);
alter table public.email_update_preferences enable row level security;
revoke all on public.email_update_preferences from public, anon, authenticated;
grant select on public.email_update_preferences to authenticated;
grant all on public.email_update_preferences to service_role;
create policy "Read own email preference" on public.email_update_preferences
  for select to authenticated using (user_id = (select auth.uid()));

create function public.onlybins_set_email_updates(opt_in boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  insert into public.email_update_preferences (user_id, enabled)
    values (auth.uid(), opt_in)
    on conflict (user_id) do update
      set enabled = excluded.enabled, changed_at = now()
      where email_update_preferences.enabled is distinct from excluded.enabled;
end;
$$;
revoke all on function public.onlybins_set_email_updates(boolean) from public, anon;
grant execute on function public.onlybins_set_email_updates(boolean) to authenticated;

create function public.onlybins_record_signup_email_choice()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data ->> 'onlybins_email_updates' = 'onlybins-updates-v1' then
    insert into public.email_update_preferences (user_id, enabled)
      values (new.id, true) on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.onlybins_record_signup_email_choice() from public, anon, authenticated;
create trigger onlybins_signup_email_choice after insert on auth.users
  for each row execute function public.onlybins_record_signup_email_choice();
create table public.push_dispatches (
  id uuid primary key,
  scope text not null unique,
  started_at timestamptz not null default now()
);
alter table public.push_dispatches enable row level security;
revoke all on public.push_dispatches from public, anon, authenticated;
grant all on public.push_dispatches to service_role;

create function public.onlybins_claim_push_dispatch(dispatch_id uuid, dispatch_scope text)
returns boolean language plpgsql set search_path = '' as $$
begin
  -- Serialise dispatch claims and allow at most one send per scope per minute.
  perform pg_catalog.pg_advisory_xact_lock(719266203);
  if exists (select 1 from public.push_dispatches where scope = dispatch_scope
    and started_at > now() - interval '1 minute') then return false; end if;
  delete from public.push_dispatches where scope = dispatch_scope;
  insert into public.push_dispatches (id, scope) values (dispatch_id, dispatch_scope);
  return true;
end;
$$;
revoke all on function public.onlybins_claim_push_dispatch(uuid, text) from public, anon, authenticated;
grant execute on function public.onlybins_claim_push_dispatch(uuid, text) to service_role;

commit;
