-- Preview only. Functions expose a public VAPID key and privileged test sender configuration separately.
create function public.ob_preview_push_public_key() returns text language sql stable security definer set search_path='' as $$
 select decrypted_secret from vault.decrypted_secrets where name='ob_phase1_vapid_public'
$$;
revoke all on function public.ob_preview_push_public_key() from public;
grant execute on function public.ob_preview_push_public_key() to anon,authenticated;
create function public.ob_preview_vapid() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('publicKey',public.ob_preview_push_public_key(),'privateKey',(select decrypted_secret from vault.decrypted_secrets where name='ob_phase1_vapid_private'),'subject','mailto:support@onlybins.app')
$$;
revoke all on function public.ob_preview_vapid() from public,anon,authenticated;
grant execute on function public.ob_preview_vapid() to service_role;
