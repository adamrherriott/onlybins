-- Run read-only as the database administrator after migrations 001–006.
-- Expect every check to be true. This does not test PostgREST schema refresh.
with endpoints(signature, service_access) as (
  values
    ('public.onlybins_indexnow_claim()', true),
    ('public.onlybins_indexnow_settle(jsonb,text)', true),
    ('public.onlybins_indexnow_batch()', false),
    ('public.onlybins_indexnow_finish(uuid,uuid,boolean)', false),
    ('public.onlybins_indexnow_finish_batch(jsonb,boolean)', false),
    ('onlybins_seo_private.fill_dimensions(uuid,text,timestamptz,integer,integer)', false)
), permissions as (
  select signature, to_regprocedure(signature) as fn, service_access from endpoints
)
select
  (select count(*) = 2 from information_schema.columns
    where table_schema = 'public' and table_name = 'bins'
    and column_name in ('image_width', 'image_height')
    and is_nullable = 'YES' and data_type = 'integer') as optional_dimensions,
  exists (select from pg_constraint where conrelid = 'public.bins'::regclass
    and conname = 'bins_image_dimensions_check' and convalidated) as dimensions_validated,
  (select count(*) = 3 from pg_trigger where tgrelid = 'public.bins'::regclass
    and tgname in ('bins_guard', 'bins_updated_at', 'onlybins_indexnow_public_change')
    and tgenabled in ('O','A')) as triggers_active,
  (select count(*) = 2 from pg_class c join pg_namespace n on c.relnamespace = n.oid
    where n.nspname = 'onlybins_seo_private' and c.relrowsecurity
      and c.relname in ('indexnow_daily', 'indexnow_outbox')) as private_queue_rls,
  (select bool_and(fn is not null
    and not has_function_privilege('anon', fn, 'execute')
    and not has_function_privilege('authenticated', fn, 'execute')
    and has_function_privilege('service_role', fn, 'execute') = service_access)
    from permissions) as restricted_rpcs,
  not exists (select from pg_namespace n where n.nspname = 'onlybins_seo_private'
    and (has_schema_privilege('anon', n.oid, 'usage')
      or has_schema_privilege('authenticated', n.oid, 'usage'))) as private_schema,
  exists (select from pg_class where oid = 'public.bins'::regclass
    and relrowsecurity) as bin_rls;
