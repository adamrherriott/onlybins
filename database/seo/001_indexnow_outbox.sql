-- Apply only to the isolated test database first, after review.
begin;
create schema if not exists onlybins_seo_private;
revoke all on schema onlybins_seo_private from public, anon, authenticated;
create table onlybins_seo_private.indexnow_outbox (
  bin_id uuid primary key,
  revision uuid not null default gen_random_uuid(),
  queued_at timestamptz not null default now(),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now()
);
alter table onlybins_seo_private.indexnow_outbox enable row level security;
revoke all on onlybins_seo_private.indexnow_outbox from public, anon, authenticated;
create function onlybins_seo_private.queue_bin_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  was_public boolean := false;
  is_public boolean := false;
  target uuid;
begin
  if tg_op <> 'INSERT' then
    was_public := old.moderation_status = 'approved';
    target := old.id;
  end if;
  if tg_op <> 'DELETE' then
    is_public := new.moderation_status = 'approved';
    target := new.id;
  end if;
  if not (was_public or is_public) then return null; end if;
  if tg_op = 'UPDATE' and was_public = is_public then
    if row(old.title, old.caption, old.city, old.country, old.category, old.image_path)
       is not distinct from
       row(new.title, new.caption, new.city, new.country, new.category, new.image_path)
    then return null; end if;
  end if;
  insert into onlybins_seo_private.indexnow_outbox(bin_id) values(target)
  on conflict(bin_id) do update set revision=gen_random_uuid(),
    queued_at=now(), attempts=0, next_attempt_at=now();
  return null;
end;
$$;
revoke all on function onlybins_seo_private.queue_bin_change() from public, anon, authenticated;
create trigger onlybins_indexnow_public_change
after insert or update or delete on public.bins
for each row execute function onlybins_seo_private.queue_bin_change();
commit;
