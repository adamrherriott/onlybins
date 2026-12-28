-- Isolated, rollback-only checks against the December preview snapshot.
-- Exercise PostgreSQL roles and RPCs, without an Auth login or external calls.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '15s';
do $test$
declare
  uploader uuid;
  moderator uuid;
  other_member uuid;
  target uuid := gen_random_uuid();
  offer jsonb;
  decision jsonb;
  selected uuid;
  expected int;
begin
  if to_regclass('onlybins_seo_private.preview_dec22') is null then
    raise exception 'The isolated December preview snapshot is required';
  end if;
  select u.id into strict uploader from auth.users u
    join onlybins_legal_private.acceptances a on a.user_id=u.id
    join onlybins_legal_private.settings s on a.release_id=s.current_release_id
    where u.email_confirmed_at is not null and not public.has_role(u.id,'admin')
    order by u.id limit 1;
  select u.id into strict moderator from auth.users u
    where u.email_confirmed_at is not null and public.has_role(u.id,'admin')
    order by u.id limit 1;
  select u.id into strict other_member from auth.users u
    where u.id<>uploader and not public.has_role(u.id,'admin')
    order by u.id limit 1;
  select count(*) into expected from public.bins where moderation_status='approved';
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub',uploader::text,true);
  if auth.uid() is distinct from uploader then raise exception 'Wrong test member'; end if;
  insert into public.bins(id,owner_id,title,category,city,country,image_path,image_width,image_height)
    values(target,uploader,'Rollback only','recycling','Bath','United Kingdom',
      uploader::text||'/'||target::text||'.webp',480,600);
  if not exists(select from public.bins where id=target and moderation_status='pending'
    and image_width=480 and image_height=600) then raise exception 'Owner pending photo'; end if;
  begin
    perform public.moderate_bin(target,'approve');
    raise exception 'A member was able to self-approve';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',other_member::text,true);
  if exists(select from public.bins where id=target) then raise exception 'Private row visible'; end if;
  execute 'reset role';
  execute 'set local role anon';
  perform set_config('request.jwt.claim.sub','',true);
  if exists(select from public.bins where moderation_status<>'approved')
    or (select count(*) from public.bins)<>expected
    or public.ob_bin_scores(target) is not null then raise exception 'Guest exposure'; end if;

  execute 'reset role';
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub',moderator::text,true);
  if not exists(select from public.bins where id=target and moderation_status='pending')
    then raise exception 'Moderator cannot see test submission'; end if;
  perform public.moderate_bin(target,'approve');
  if (select count(*) from public.bins where moderation_status='approved')<>expected+1
    then raise exception 'Approval failed'; end if;
  insert into public.votes(bin_id,voter_id,decision) values(target,moderator,'love');
  if (public.ob_bin_scores(target)->>'loves')::int is distinct from 1
    then raise exception 'Vote missing'; end if;
  begin
    insert into public.votes(bin_id,voter_id,decision) values(target,moderator,'pass');
    raise exception 'Duplicate vote counted';
  exception when unique_violation then null;
  end;
  perform public.moderate_bin(target,'hide');
  perform set_config('request.jwt.claim.sub',uploader::text,true);
  if public.ob_bin_scores(target) is not null then raise exception 'Withdrawn score visible'; end if;
  begin
    insert into public.votes(bin_id,voter_id,decision) values(target,uploader,'love');
    raise exception 'Vote on a hidden bin';
  exception when insufficient_privilege then null;
  end;
  offer := public.ob_date_game();
  if offer->>'state' is distinct from 'ready' or jsonb_array_length(offer->'sides')<>2 then
    raise exception 'No test pair available';
  end if;
  selected := (offer->'sides'->0->>'id')::uuid;
  if selected=target or (offer->'sides'->1->>'id')::uuid=target then
    raise exception 'Hidden bin entered a date';
  end if;
  decision := public.ob_date_game((offer->>'token')::uuid,selected,'untimed_pick',null);
  if decision->>'outcome' is distinct from 'picked' or
    (decision->>'used')::int is distinct from (offer->>'used')::int+1 then
    raise exception 'Date choice not counted once';
  end if;
  execute 'reset role';
end
$test$;
select 'Passed. Rolling back the preview journey.' as result;
rollback;
