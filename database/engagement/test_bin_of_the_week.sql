-- OnlyBins Testing only. All fixture changes are rolled back.
begin;
do $test$
declare
  target date := date '2000-01-03';
  template public.bins;
  voter uuid;
  other_voter uuid;
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  d uuid := gen_random_uuid();
  e uuid := gen_random_uuid();
  f uuid := gen_random_uuid();
  hidden uuid := gen_random_uuid();
  ids uuid[];
  first_date timestamptz := target::timestamp at time zone 'UTC';
  results jsonb;
begin
  select * into strict template from public.bins where moderation_status='approved' limit 1;
  select a.user_id into strict voter from onlybins_legal_private.acceptances a join onlybins_legal_private.settings s on s.current_release_id=a.release_id where s.singleton and a.user_id<>template.owner_id limit 1;
  select a.user_id into strict other_voter from onlybins_legal_private.acceptances a join onlybins_legal_private.settings s on s.current_release_id=a.release_id where s.singleton and a.user_id<>voter limit 1;
  perform set_config('request.jwt.claim.sub',voter::text,true);
  -- Explicit fixture-only moderation context in the rolled-back transaction.
  perform set_config('onlybins.moderating','on',true);
  ids:=array[a,b,c,d,e,f,hidden];
  insert into public.bins (id,owner_id,title,city,country,category,image_path,moderation_status,created_at)
    select id,template.owner_id,'BOTW fixture','Test','Test',template.category,
      'fixture/'||id::text,'approved'::public.moderation_status,
      first_date-interval '1 day' from unnest(ids) id;
  insert into public.votes(bin_id,voter_id,decision,created_at) values
    (a,voter,'love',first_date),(b,voter,'love',first_date),
    (c,voter,'pass',first_date),(hidden,voter,'love',first_date),
    (d,voter,'love',first_date+interval '7 days');
  -- guard_vote intentionally uses the server clock on insert; adjust fixture timestamps only.
  update public.votes set created_at=case when bin_id=d then first_date+interval '7 days' else first_date end where bin_id=any(ids);
  update public.bins set moderation_status='pending' where id=hidden;
  insert into ob_engagement.dates(token,voter,day,cast_at,allowance,ordinal,lo,hi,winner)
  select gen_random_uuid(),voter,target,first_date,20,ordinal,least(winner,opponent),greatest(winner,opponent),winner
    from (values (a,c,1),(a,d,2),(b,e,3),(b,f,4)) pairs(winner,opponent,ordinal);
  if (select count(*) from onlybins_admin_private.botw_rank(target))<>2 then
    raise exception 'Passes, losses, boundary votes or pending bins were wrongly ranked';
  end if;
  if (select count(*) from onlybins_admin_private.botw_rank(target) where place=1 and score=4 and loves=1 and wins=2 and appearances=2 and supporters=1)<>2 then
    raise exception 'Uncapped combined scoring or joint rank failed';
  end if;
  -- Make the synthetic historical week eligible, then close twice.
  update onlybins_admin_private.botw_rules set effective_week=target where singleton;
  perform onlybins_admin_private.close_week(target);
  perform onlybins_admin_private.close_week(target);
  if (select count(*) from onlybins_admin_private.botw_results where week=target and score=4)<>2 then
    raise exception 'Joint archival or idempotent closure failed';
  end if;
  if (select count(*) from onlybins_admin_private.weekly_winners where week=target and kind='bin')<>1 then
    raise exception 'Legacy announcement anchor missing';
  end if;
  select value into results from jsonb_array_elements(public.ob_botw_history()) value where value->>'week'=target::text;
  if jsonb_array_length(results->'bins')<>2 or results->>'scoring'<>'combined' then
    raise exception 'Public winner history missing joint honours';
  end if;
  if (public.ob_bin_honours(a)->>'weekly')::int<1 or (public.ob_bin_honours(b)->>'weekly')::int<1 then
    raise exception 'Joint winner profile honours missing';
  end if;
  -- Give a another admirer and then verify the archive is immutable.
  perform set_config('request.jwt.claim.sub',other_voter::text,true);
  insert into public.votes(bin_id,voter_id,decision,created_at) values(a,other_voter,'love',first_date);
  update public.votes set created_at=first_date where bin_id=a and voter_id=other_voter;
  if (select score from onlybins_admin_private.botw_rank(target) where bin_id=a)<>6 then
    raise exception 'Additional admirer points missing';
  end if;
  if (select score from onlybins_admin_private.botw_results where week=target and bin_id=a)<>4 then
    raise exception 'Archived score was rewritten';
  end if;
  -- Moderated winners remain recorded without exposing their profile.
  update public.bins set moderation_status='pending' where id=a;
  select value into results from jsonb_array_elements(public.ob_botw_history()) value where value->>'week'=target::text;
  if not exists(select from jsonb_array_elements(results->'bins') item where item->>'title'='Bin unavailable' and item->'id'='null'::jsonb) then
    raise exception 'Unavailable winner metadata exposed';
  end if;
  raise notice 'BOTW score, joint archive, moderation, boundary and idempotence checks passed';
end;
$test$;
-- Public reads work under the anonymous role; neither exposes raw voter IDs.
select set_config('request.jwt.claim.sub','',true);
set local role anon;
select jsonb_typeof(public.ob_botw_current()) as current_type,
       jsonb_typeof(public.ob_botw_history()) as history_type;
rollback;
