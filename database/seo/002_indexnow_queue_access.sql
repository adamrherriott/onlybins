begin;
create function public.onlybins_indexnow_batch()
returns table(bin_id uuid, revision uuid)
language sql security definer set search_path = '' as $$
  select q.bin_id, q.revision
  from onlybins_seo_private.indexnow_outbox q
  where q.next_attempt_at <= now()
  order by q.next_attempt_at, q.bin_id
  limit 100
$$;
create function public.onlybins_indexnow_finish(
  p_bin uuid, p_revision uuid, p_accepted boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_accepted then
    delete from onlybins_seo_private.indexnow_outbox
    where bin_id=p_bin and revision=p_revision;
  else
    update onlybins_seo_private.indexnow_outbox
    set attempts=least(attempts+1, 30),
        next_attempt_at=now()+make_interval(mins=>least(1440, 5 * (1 << least(attempts, 9))))
    where bin_id=p_bin and revision=p_revision;
  end if;
end;
$$;
revoke all on function public.onlybins_indexnow_batch() from public, anon, authenticated;
revoke all on function public.onlybins_indexnow_finish(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.onlybins_indexnow_batch() to service_role;
grant execute on function public.onlybins_indexnow_finish(uuid,uuid,boolean) to service_role;
commit;
