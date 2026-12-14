-- No network calls. Run only in the isolated test project, in a rolled-back transaction.
do $check$
declare who uuid:='babe0000-0000-4000-8000-000000000002';other_user uuid:='babe0000-0000-4000-8000-000000000003';
 cid uuid;eid uuid;device uuid;b record;amount int; choice_time timestamptz;
begin
 if exists(select from public.push_campaign_devices where state in('sending','pending')) then raise exception 'Use an idle test queue';end if;
 perform set_config('request.jwt.claim.sub',who::text,true);
 perform public.ob_save_preferences(array['badges'],'daily',null,null,'Europe/London','custom','phase1-push-v1');
 insert into public.push_subscriptions(user_id,endpoint,p256dh,auth,consented_at) values
 (who,'https://example.invalid/phase1-device-a',repeat('A',87),repeat('B',22),now()),(who,'https://example.invalid/phase1-device-b',repeat('A',87),repeat('B',22),now()),
 (other_user,'https://example.invalid/phase1-device-c',repeat('A',87),repeat('B',22),now());
 perform ob_engagement.emit(who,'badges','qa/delivery','Sample earned badge','/my-onlybins?section=achievements#badge-first-swipe',now()+interval '1 hour');
 update ob_engagement.delivery_settings set transport=true;
 perform ob_engagement.dispatch();perform ob_engagement.dispatch();
 select id,campaign into strict eid,cid from ob_engagement.events where recipient=who and event_key='qa/delivery';
 if (select count(*) from public.push_campaign_devices where campaign_id=cid)<>2 then raise exception 'Wrong device audience';end if;
 if not exists(select from public.push_campaigns where id=cid and path='/my-onlybins?section=achievements&notice='||eid||'#badge-first-swipe') then raise exception 'Invalid deep link';end if;
 select * into strict b from public.onlybins_take_push_batch();
 if b.campaign_id<>cid or cardinality(b.subscription_ids)<>2 then raise exception 'Batch claim failed';end if;
 if exists(select from public.onlybins_take_push_batch()) then raise exception 'Claim retry duplicate';end if;
 select id into strict device from public.push_subscriptions where endpoint='https://example.invalid/phase1-device-a';
 if not exists(select from public.ob_delivery_subscription(device,false,cid)) then raise exception 'Consented device unavailable';end if;
 perform public.ob_save_preferences('{}','weekly',null,null,'UTC','decline','phase1-push-v1');
 if exists(select from public.ob_delivery_subscription(device,false,cid)) then raise exception 'Consent withdrawal after claim ignored';end if;
 delete from public.push_subscriptions where id=device;
 if exists(select from public.ob_delivery_subscription(device,false,cid)) then raise exception 'Unsubscribed device available';end if;
 perform public.onlybins_finish_push_batch(b.batch_id,jsonb_build_array(jsonb_build_object('subscription_id',b.subscription_ids[1],'state','accepted'),jsonb_build_object('subscription_id',b.subscription_ids[2],'state','expired')));
 perform set_config('request.jwt.claim.sub',other_user::text,true);perform public.ob_notice_open(eid);
 if exists(select from ob_engagement.events where id=eid and opened_at is not null) then raise exception 'Wrong recipient click';end if;
 perform set_config('request.jwt.claim.sub',who::text,true);perform public.ob_notice_open(eid);perform public.ob_notice_open(eid);
 if not exists(select from ob_engagement.events where id=eid and opened_at is not null) then raise exception 'Missing click';end if;
end $check$;
select 'Passed two-device queue, withdrawal and deep-link checks' as result;
