
create type public.app_role as enum ('admin');
create type public.bin_category as enum ('wheelie','street','recycling','novelty','industrial');
create type public.moderation_status as enum ('pending','approved','rejected','hidden');
create type public.report_status as enum ('open','resolved','dismissed');
create type public.vote_decision as enum ('love','pass');

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;

-- roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role public.app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text check (display_name is null or char_length(display_name) between 1 and 50),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_username_key on public.profiles (lower(username));
grant select on public.profiles to anon;
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Read own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "Admins read profiles" on public.profiles for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

create or replace function public.protect_profile() returns trigger language plpgsql set search_path = public as $$
begin
  new.id := old.id; new.created_at := old.created_at;
  new.username := lower(new.username);
  return new;
end; $$;
create trigger profiles_protect before update on public.profiles for each row execute function public.protect_profile();

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare u text := lower(coalesce(new.raw_user_meta_data->>'username',''));
begin
  if u !~ '^[a-z0-9_]{3,30}$' then
    raise exception 'invalid username' using errcode = '22023';
  end if;
  insert into public.profiles (id, username, display_name)
  values (new.id, u, nullif(trim(new.raw_user_meta_data->>'display_name'),''));
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.username_available(_username text) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where lower(username) = lower(_username)) $$;
grant execute on function public.username_available(text) to anon, authenticated;

-- bins
create table public.bins (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  caption text check (caption is null or char_length(caption) <= 300),
  city text not null check (char_length(btrim(city)) between 1 and 80),
  country text not null check (char_length(btrim(country)) between 1 and 80),
  category public.bin_category not null,
  image_path text not null,
  moderation_status public.moderation_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bins_status_created on public.bins (moderation_status, created_at desc);
create index bins_owner on public.bins (owner_id);
grant select on public.bins to anon;
grant select, insert, update, delete on public.bins to authenticated;
grant all on public.bins to service_role;
alter table public.bins enable row level security;
create policy "Public reads approved bins" on public.bins for select to anon, authenticated using (moderation_status = 'approved');
create policy "Owners read own bins" on public.bins for select to authenticated using (owner_id = auth.uid());
create policy "Admins read all bins" on public.bins for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Owners create pending bins" on public.bins for insert to authenticated with check (owner_id = auth.uid() and moderation_status = 'pending');
create policy "Owners update own bins" on public.bins for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owners delete own bins" on public.bins for delete to authenticated using (owner_id = auth.uid());
create policy "Admins delete bins" on public.bins for delete to authenticated using (public.has_role(auth.uid(),'admin'));
create trigger bins_updated_at before update on public.bins for each row execute function public.set_updated_at();

create or replace function public.guard_bin() returns trigger language plpgsql set search_path = public as $$
begin
  if current_setting('onlybins.moderating', true) = 'on' then return new; end if;
  if tg_op = 'INSERT' then
    if (select count(*) from public.bins where owner_id = new.owner_id and created_at > now() - interval '1 hour') >= 10 then
      raise exception 'Upload limit reached: 10 per hour' using errcode = 'P0001';
    end if;
    new.moderation_status := 'pending';
    return new;
  end if;
  new.owner_id := old.owner_id; new.created_at := old.created_at;
  new.moderation_status := 'pending';
  return new;
end; $$;
create trigger bins_guard before insert or update on public.bins for each row execute function public.guard_bin();

-- public attribution for approved bins
create policy "Public reads profiles of approved makers" on public.profiles for select to anon, authenticated
  using (exists (select 1 from public.bins b where b.owner_id = profiles.id and b.moderation_status = 'approved'));

-- moderation audit
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  bin_id uuid,
  administrator_id uuid not null,
  action text not null check (action in ('approve','reject','hide','remove')),
  reason text check (reason is null or char_length(reason) <= 300),
  previous_status public.moderation_status,
  new_status public.moderation_status,
  created_at timestamptz not null default now()
);
grant select on public.moderation_actions to authenticated;
grant all on public.moderation_actions to service_role;
alter table public.moderation_actions enable row level security;
create policy "Admins read audit" on public.moderation_actions for select to authenticated using (public.has_role(auth.uid(),'admin'));

create or replace function public.moderate_bin(_bin_id uuid, _action text, _reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare prev public.moderation_status; nxt public.moderation_status;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'Forbidden' using errcode = '42501'; end if;
  select moderation_status into prev from public.bins where id = _bin_id for update;
  if not found then raise exception 'Bin not found'; end if;
  nxt := case _action when 'approve' then 'approved' when 'reject' then 'rejected' when 'hide' then 'hidden' when 'remove' then null else null end;
  if _action not in ('approve','reject','hide','remove') then raise exception 'Invalid action'; end if;
  insert into public.moderation_actions (bin_id, administrator_id, action, reason, previous_status, new_status)
  values (_bin_id, auth.uid(), _action, nullif(btrim(_reason),''), prev, nxt);
  perform set_config('onlybins.moderating','on', true);
  if _action = 'remove' then
    delete from public.bins where id = _bin_id;
  else
    update public.bins set moderation_status = nxt where id = _bin_id;
  end if;
  update public.reports set status = 'resolved' where bin_id = _bin_id and status = 'open' and _action in ('hide','remove');
  perform set_config('onlybins.moderating','off', true);
end; $$;
revoke execute on function public.moderate_bin(uuid,text,text) from public, anon;
grant execute on function public.moderate_bin(uuid,text,text) to authenticated;

-- reports
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  bin_id uuid not null references public.bins(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 3 and 300),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now()
);
create unique index reports_one_open on public.reports (bin_id, reporter_id) where status = 'open';
grant select, insert on public.reports to authenticated;
grant update on public.reports to authenticated;
grant all on public.reports to service_role;
alter table public.reports enable row level security;
create policy "Report approved bins" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open' and exists (select 1 from public.bins b where b.id = bin_id and b.moderation_status = 'approved'));
create policy "Read own reports" on public.reports for select to authenticated using (reporter_id = auth.uid());
create policy "Admins read reports" on public.reports for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Admins update reports" on public.reports for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create or replace function public.limit_reports() returns trigger language plpgsql set search_path = public as $$
begin
  if (select count(*) from public.reports where reporter_id = new.reporter_id and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Report limit reached: 20 per hour' using errcode = 'P0001';
  end if;
  return new;
end; $$;
create trigger reports_limit before insert on public.reports for each row execute function public.limit_reports();

-- dormant Stage 3 tables
create table public.votes (
  id uuid primary key default gen_random_uuid(),
  bin_id uuid not null references public.bins(id) on delete cascade,
  voter_id uuid not null references public.profiles(id) on delete cascade,
  decision public.vote_decision not null,
  created_at timestamptz not null default now(),
  unique (bin_id, voter_id)
);
grant all on public.votes to service_role;
alter table public.votes enable row level security;

create table public.voting_rules (
  id boolean primary key default true check (id),
  allow_self_voting boolean not null default true,
  updated_at timestamptz not null default now()
);
grant all on public.voting_rules to service_role;
alter table public.voting_rules enable row level security;
insert into public.voting_rules (id, allow_self_voting) values (true, true);

create table public.leaderboard_snapshots (
  id uuid primary key default gen_random_uuid(),
  period_type text not null check (period_type in ('daily','weekly','monthly','all_time')),
  period_start timestamptz not null,
  period_end timestamptz not null,
  bin_id uuid references public.bins(id) on delete set null,
  rank integer not null check (rank > 0),
  positive_votes integer not null default 0,
  total_votes integer not null default 0,
  score numeric not null default 0,
  created_at timestamptz not null default now()
);
grant all on public.leaderboard_snapshots to service_role;
alter table public.leaderboard_snapshots enable row level security;
