-- Approved bins expose aggregate all-time results only, never voter identities.
create or replace function public.ob_bin_scores(p_bin uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'loves', v.loves,
    'passes', v.passes,
    'datingWins', (select count(*) from ob_engagement.dates d where d.winner=b.id)
  )
  from public.bins b
  cross join lateral (
    select count(*) filter (where decision='love') as loves,
           count(*) filter (where decision='pass') as passes
    from public.votes where bin_id=b.id
  ) v
  where b.id=p_bin and b.moderation_status='approved';
$function$;

revoke all on function public.ob_bin_scores(uuid) from public, anon, authenticated;
grant execute on function public.ob_bin_scores(uuid) to anon, authenticated;
comment on function public.ob_bin_scores(uuid) is 'Approved bin all-time aggregate Discover Loves, Passes and Speed Dating wins; no voter data.';

