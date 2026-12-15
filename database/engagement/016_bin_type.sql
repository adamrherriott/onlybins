-- Apply after 015_speed_dating.sql, on the isolated test database first.
-- No changes to vote storage, rankings, or grants on private tables.
begin;
create or replace function public.ob_my_bin_type()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare who uuid := auth.uid(); total bigint; passes_total bigint; result jsonb;
begin
  if who is null or not exists(select 1 from auth.users where id=who) then
    raise exception 'Sign in to discover your bin type.' using errcode='42501';
  end if;
  select count(*), count(*) filter(where decision='pass') into total,passes_total from public.votes where voter_id=who;
  if total < 20 then
    return jsonb_build_object('discoverTotal',total,'discoverPasses',passes_total,'dateTotal',0,'categories','[]'::jsonb);
  end if;
  -- Only currently approved bins contribute. Same-category dates tell us nothing
  -- about relative category preferences, and deleted/hidden opponents are excluded.
  with dv as (
    select b.category::text category, count(*) filter(where v.decision='love') loves,
      count(*) filter(where v.decision='pass') passes
    from public.votes v join public.bins b on b.id=v.bin_id
    where v.voter_id=who and b.moderation_status='approved'
    group by b.category
  ), dates as materialized (
    select w.category::text winner, l.category::text loser
    from ob_engagement.dates d
    join public.bins w on w.id=d.winner and w.moderation_status='approved'
    join public.bins l on l.id=case when d.winner=d.lo then d.hi else d.lo end
      and l.moderation_status='approved'
    where d.voter=who and w.category<>l.category
  ), sides as (
    select winner category,1 win,0 loss from dates
    union all select loser,0,1 from dates
  ), ds as (
    select category,sum(win) wins,sum(loss) losses from sides group by category
  ), combined as (
    select coalesce(dv.category,ds.category) category,
      coalesce(loves,0) loves,coalesce(passes,0) passes,
      coalesce(wins,0) "dateWins",coalesce(losses,0) "dateLosses"
    from dv full join ds using(category)
  )
  select jsonb_build_object('discoverTotal',total,'discoverPasses',passes_total,'dateTotal',(select count(*) from dates),
    'categories',coalesce((select jsonb_agg(to_jsonb(c) order by category) from combined c),'[]'::jsonb))
  into result;
  return result;
end $$;
-- Restricted authenticated RPC is required because dates are intentionally private.
-- It has no user-id argument and every data source is constrained to auth.uid().
revoke all on function public.ob_my_bin_type() from public,anon,authenticated;
grant execute on function public.ob_my_bin_type() to authenticated;
commit;
