begin;
create function public.onlybins_indexnow_finish_batch(p_entries jsonb, p_accepted boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(p_entries) <> 'array' or jsonb_array_length(p_entries) > 100 then
    raise exception 'Invalid IndexNow batch';
  end if;
  if p_accepted then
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
end;
$$;
revoke all on function public.onlybins_indexnow_finish_batch(jsonb,boolean) from public, anon, authenticated;
grant execute on function public.onlybins_indexnow_finish_batch(jsonb,boolean) to service_role;
commit;
