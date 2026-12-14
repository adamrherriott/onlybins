-- Retain the paged archive for Admin > Engagement.
create or replace function public.ob_battle_history(p_before timestamptz default null)
returns setof jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public.has_role(auth.uid(), 'admin'), false) then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  return query
    select ob_engagement.card(b, false) from ob_engagement.battles b
    where b.ends_at <= now() and (p_before is null or b.starts_at < p_before)
    order by b.starts_at desc limit 24;
end;
$$;
revoke all on function public.ob_battle_history(timestamptz) from public, anon;
grant execute on function public.ob_battle_history(timestamptz) to authenticated;
