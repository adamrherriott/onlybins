-- Test snapshot only. Run this entire file together. Never commit the transaction.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '12s';
do $test$
declare
  b public.bins%rowtype;
  stamp timestamptz;
  outbox_before jsonb;
  pushes_before bigint;
  target uuid := gen_random_uuid();
  first_claim jsonb;
  second_claim jsonb;
  newer uuid := gen_random_uuid();
begin
  if to_regclass('onlybins_seo_private.preview_dec22') is null then
    raise exception 'The isolated preview snapshot is required';
  end if;
  -- The preview queue is deliberately not processed. Isolate existing due entries
  -- inside this same rollback-only transaction so the synthetic lease test
  -- cannot claim real test entries or require them to be cleared.
  lock table onlybins_seo_private.indexnow_outbox in share row exclusive mode;
  update onlybins_seo_private.indexnow_outbox
    set next_attempt_at = now() + interval '1 day'
    where next_attempt_at <= now();
  select * into strict b from public.bins
    where moderation_status = 'approved' and image_width is not null and image_height is not null
    order by id limit 1 for update nowait;
  select to_jsonb(q) into outbox_before from onlybins_seo_private.indexnow_outbox q
    where bin_id = b.id;
  select count(*) into pushes_before from public.push_dispatches;
  perform set_config('onlybins.moderating','on',true);
  update public.bins set image_width = null, image_height = null where id = b.id
    returning updated_at into stamp;
  perform set_config('onlybins.moderating','off',true);
  if onlybins_seo_private.fill_dimensions(b.id,b.image_path,stamp - interval '1 second',1,1)
    or onlybins_seo_private.fill_dimensions(b.id,b.image_path || '.stale',stamp,1,1) then
    raise exception 'Stale photo accepted';
  end if;
  if not onlybins_seo_private.fill_dimensions(b.id,b.image_path,stamp,b.image_width,b.image_height)
    or onlybins_seo_private.fill_dimensions(b.id,b.image_path,stamp,b.image_width,b.image_height) then
    raise exception 'Expected exactly one dimension update';
  end if;
  if current_setting('onlybins.moderating',true) is distinct from 'off'
    or not exists (select from public.bins where id=b.id and moderation_status='approved'
        and image_path=b.image_path and image_width=b.image_width and image_height=b.image_height)
    or (select to_jsonb(q) from onlybins_seo_private.indexnow_outbox q where bin_id=b.id)
        is distinct from outbox_before
    or (select count(*) from public.push_dispatches) <> pushes_before then
    raise exception 'Unexpected moderation, queue or push side effect';
  end if;

  -- Only an invented queue ID is claimed. No HTTP request or real submission.
  insert into onlybins_seo_private.indexnow_outbox(bin_id) values(target);
  select jsonb_agg(to_jsonb(c)) into first_claim from public.onlybins_indexnow_claim() c;
  if jsonb_array_length(first_claim) is distinct from 1
    or (first_claim->0->>'bin_id')::uuid is distinct from target
    or exists (select from public.onlybins_indexnow_claim()) then
    raise exception 'Lease failed to exclude another claimant';
  end if;
  update onlybins_seo_private.indexnow_outbox set next_attempt_at=now() where bin_id=target;
  select jsonb_agg(to_jsonb(c)) into second_claim from public.onlybins_indexnow_claim() c;
  if second_claim is null or first_claim = second_claim
    or public.onlybins_indexnow_settle(first_claim,'200') <> 0 then
    raise exception 'An expired claim was not replaced safely';
  end if;
  if public.onlybins_indexnow_settle(second_claim,'429') <> 1 then
    raise exception 'Backoff was not recorded';
  end if;
  if not exists (select from onlybins_seo_private.indexnow_outbox where bin_id=target
    and attempts=1 and next_attempt_at=now()+interval '5 minutes') then
    raise exception 'Incorrect delay';
  end if;
  update onlybins_seo_private.indexnow_outbox
    set revision=newer, next_attempt_at=now(), attempts=0 where bin_id=target;
  if public.onlybins_indexnow_settle(second_claim,'202') <> 0 then
    raise exception 'Late acknowledgement lost a newer edit';
  end if;
  select jsonb_agg(to_jsonb(c)) into second_claim from public.onlybins_indexnow_claim() c;
  if public.onlybins_indexnow_settle(second_claim,'202') <> 1 then
    raise exception 'Valid current receipt was not processed';
  end if;
end
$test$;
select 'Passed. Rolling back the preview rehearsal.' as result;
rollback;
