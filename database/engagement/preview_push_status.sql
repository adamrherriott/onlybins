create function public.ob_preview_my_push_status() returns table
 (id uuid,pending integer,accepted integer,expired integer,failed integer,skipped integer,uncertain integer)
language sql stable security definer set search_path='' as $$
 select x.* from public.onlybins_latest_push_campaign(auth.uid()) x where public.has_role(auth.uid(),'admin')
$$;
revoke all on function public.ob_preview_my_push_status() from public,anon;
grant execute on function public.ob_preview_my_push_status() to authenticated;
