-- Isolated preview snapshot only; every change must roll back.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '12s';
do $test$
declare cid uuid; did uuid := gen_random_uuid(); bid uuid := gen_random_uuid(); bearer uuid; a record; admin_id uuid;
begin
  if to_regclass('onlybins_seo_private.preview_dec22') is null then raise exception 'The isolated preview snapshot is required'; end if;
  -- No real endpoint and no external dispatch. Roll back every synthetic row.
  perform public.onlybins_queue_admin_event('test:'||did,'Synthetic reliability test','No actual notification');
  perform public.onlybins_queue_admin_event('test:'||did,'Synthetic reliability test','No actual notification');
  if (select count(*) from public.push_campaigns where event_key='test:'||did) <> 1 then raise exception 'deduplication failed'; end if;
  select id into cid from public.push_campaigns where event_key='test:'||did;
  insert into public.push_campaign_devices(campaign_id,subscription_id,state,attempts,batch_id,claimed_at)
  values(cid,did,'sending',1,bid,now()) returning receipt_token into bearer;
  perform public.onlybins_finish_push_batch(bid,jsonb_build_array(jsonb_build_object('subscription_id',did,'state','retry','retry_after_seconds',120)));
  select * into a from public.push_campaign_devices where campaign_id=cid and subscription_id=did;
  if a.state <> 'pending' or a.next_attempt_at < now()+interval '120 seconds' then raise exception 'retry schedule failed'; end if;
  update public.push_campaign_devices set state='sending',attempts=4 where campaign_id=cid and subscription_id=did;
  perform public.onlybins_finish_push_batch(bid,jsonb_build_array(jsonb_build_object('subscription_id',did,'state','retry')));
  if (select state from public.push_campaign_devices where campaign_id=cid and subscription_id=did) <> 'failed' then raise exception 'retry limit failed'; end if;
  perform public.onlybins_admin_push_receipt(gen_random_uuid(),true);
  if (select displayed_at from public.push_campaign_devices where campaign_id=cid and subscription_id=did) is not null then raise exception 'invalid receipt accepted'; end if;
  perform public.onlybins_admin_push_receipt(bearer,false);
  perform public.onlybins_admin_push_receipt(bearer,true);
  if (select displayed_at from public.push_campaign_devices where campaign_id=cid and subscription_id=did) is null then raise exception 'receipt missing'; end if;
  if has_function_privilege('anon','public.onlybins_admin_push_receipt(uuid,boolean)','execute') or has_function_privilege('authenticated','public.onlybins_admin_push_receipt(uuid,boolean)','execute') then raise exception 'receipt RPC publicly accessible'; end if;
  select user_id into admin_id from public.user_roles where role::text='admin' limit 1;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  if not exists(select 1 from jsonb_array_elements(public.onlybins_admin_push_history()) entry where entry->>'id'=cid::text) then raise exception 'history missing'; end if;
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  begin perform public.onlybins_admin_push_history(); raise exception 'nonadmin history access'; exception when insufficient_privilege then null; end;
end $test$;
select 'dedupe, retry schedule, retry limit, capability receipt and admin-only history passed' as result;
rollback;
