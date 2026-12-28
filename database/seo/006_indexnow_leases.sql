begin;
create table onlybins_seo_private.indexnow_daily (
  day date not null, outcome text not null, batches bigint not null default 0,
  urls bigint not null default 0, settled bigint not null default 0,
  last_at timestamptz not null default now(), primary key (day,outcome)
);
alter table onlybins_seo_private.indexnow_daily enable row level security;
revoke all on onlybins_seo_private.indexnow_daily from public, anon, authenticated, service_role;
-- A claim rotates the revision, so late acknowledgements cannot erase newer changes.
CREATE OR REPLACE FUNCTION public.onlybins_indexnow_claim()
 RETURNS TABLE(bin_id uuid, revision uuid)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with due as (
    select q.bin_id from onlybins_seo_private.indexnow_outbox q
    where q.next_attempt_at <= now()
    order by q.next_attempt_at, q.bin_id limit 100
    for update skip locked
  )
  update onlybins_seo_private.indexnow_outbox q
    set next_attempt_at = now() + interval '2 minutes', revision = gen_random_uuid()
    from due where q.bin_id = due.bin_id
    returning q.bin_id, q.revision
$function$;
CREATE OR REPLACE FUNCTION public.onlybins_indexnow_settle(p_entries jsonb, p_outcome text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  changed integer;
begin
  if p_entries is null or jsonb_typeof(p_entries) <> 'array'
     or jsonb_array_length(p_entries) not between 1 and 100
     or p_outcome is null or p_outcome not in
       ('200','202','400','403','422','429','5xx','other','timeout','network') then
    raise exception 'Invalid IndexNow result';
  end if;
  if p_outcome in ('200','202') then
    delete from onlybins_seo_private.indexnow_outbox q
    using jsonb_to_recordset(p_entries) as e(bin_id uuid, revision uuid)
    where q.bin_id=e.bin_id and q.revision=e.revision;
  else
    update onlybins_seo_private.indexnow_outbox q
    set attempts=least(q.attempts+1,30),
        next_attempt_at=now()+make_interval(mins=>least(1440,5*(1 << least(q.attempts,9))))
    from jsonb_to_recordset(p_entries) as e(bin_id uuid, revision uuid)
    where q.bin_id=e.bin_id and q.revision=e.revision;
  end if;
  get diagnostics changed = row_count;
  insert into onlybins_seo_private.indexnow_daily as d(day,outcome,batches,urls,settled)
    values ((now() at time zone 'UTC')::date,p_outcome,1,jsonb_array_length(p_entries),changed)
    on conflict(day,outcome) do update set batches=d.batches+1,
      urls=d.urls+excluded.urls, settled=d.settled+excluded.settled, last_at=now();
  return changed;
end;
$function$;
revoke all on function public.onlybins_indexnow_claim() from public, anon, authenticated;
revoke all on function public.onlybins_indexnow_settle(jsonb,text) from public, anon, authenticated;
grant execute on function public.onlybins_indexnow_claim() to service_role;
grant execute on function public.onlybins_indexnow_settle(jsonb,text) to service_role;
revoke execute on function public.onlybins_indexnow_batch() from service_role;
revoke execute on function public.onlybins_indexnow_finish(uuid,uuid,boolean) from service_role;
revoke execute on function public.onlybins_indexnow_finish_batch(jsonb,boolean) from service_role;
commit;
