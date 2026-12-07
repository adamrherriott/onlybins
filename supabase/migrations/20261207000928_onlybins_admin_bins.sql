create or replace function onlybins_admin_private.bin_catalogue(
  _search text, _category text, _status text, _from date, _through date, _sort text, _page integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  from_at timestamptz := _from::timestamp at time zone 'Europe/London';
  until_at timestamptz := (_through + 1)::timestamp at time zone 'Europe/London';
  search_text text := lower(btrim(coalesce(_search, '')));
  result jsonb;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if char_length(search_text) > 100 or _page is null or _page < 0 or _page > 100000
    or _sort is null or _sort not in ('newest', 'loves', 'passes', 'votes')
    or (_from is not null and not isfinite(_from))
    or (_through is not null and not isfinite(_through))
    or _from > _through then
    raise exception 'Invalid bin filters' using errcode = '22023';
  end if;

  with matching as (
    select b.id, b.title, b.city, b.country, b.category, b.moderation_status, b.created_at
    from public.bins b
    left join public.profiles p on p.id = b.owner_id
    where (_category is null or b.category::text = _category)
      and (_status is null or b.moderation_status::text = _status)
      and (search_text = '' or strpos(lower(concat_ws(' ', b.title, b.city, b.country, p.username, p.display_name)), search_text) > 0)
  ), tallies as (
    select m.*, count(*) filter (where v.decision = 'love') as loves,
      count(*) filter (where v.decision = 'pass') as passes
    from matching m
    left join public.votes v on v.bin_id = m.id
      and (from_at is null or v.created_at >= from_at)
      and (until_at is null or v.created_at < until_at)
    group by m.id, m.title, m.city, m.country, m.category, m.moderation_status, m.created_at
  ), ranked as (
    select *, row_number() over (order by
      case _sort when 'loves' then loves when 'passes' then passes when 'votes' then loves + passes end desc,
      created_at desc, id
    ) as position
    from tallies
  ), page as (
    select * from ranked order by position limit 24 offset (_page * 24)
  )
  select jsonb_build_object(
    'total', (select count(*) from matching),
    'bins', coalesce((select jsonb_agg(to_jsonb(page) - 'position' order by position) from page), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

revoke all on function onlybins_admin_private.bin_catalogue(text, text, text, date, date, text, integer) from public, anon;
grant execute on function onlybins_admin_private.bin_catalogue(text, text, text, date, date, text, integer) to authenticated;

create or replace function public.onlybins_admin_bins(
  _search text, _category text, _status text, _from date, _through date, _sort text, _page integer
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select onlybins_admin_private.bin_catalogue(_search, _category, _status, _from, _through, _sort, _page)
$$;

revoke all on function public.onlybins_admin_bins(text, text, text, date, date, text, integer) from public, anon;
grant execute on function public.onlybins_admin_bins(text, text, text, date, date, text, integer) to authenticated;
