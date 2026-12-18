-- Only aggregate achievement ownership; never return account IDs or unseen hidden badges.
create or replace function public.ob_badge_rarity()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  with population as (
    select count(*)::numeric as total from public.profiles
  ), counts as (
    select a.slug, count(*)::numeric as earned
    from ob_engagement.awards a
    group by a.slug
  )
  select case when auth.uid() is null or not exists (
    select 1 from public.profiles p where p.id = auth.uid()
  ) then '{}'::jsonb else coalesce((
    select jsonb_object_agg(b.slug, 100.0 * coalesce(c.earned, 0) / nullif(p.total, 0))
    from ob_engagement.badges b
    cross join population p
    left join counts c on c.slug = b.slug
    where (b.enabled and not b.hidden) or exists (
      select 1 from ob_engagement.awards own where own.user_id = auth.uid() and own.slug = b.slug
    )
  ), '{}'::jsonb) end;
$function$;

revoke all on function public.ob_badge_rarity() from public, anon, authenticated;
grant execute on function public.ob_badge_rarity() to authenticated;
comment on function public.ob_badge_rarity() is 'Percentage of registered profiles who own each visible badge. No individual award records.';

