-- OnlyBins Testing only. All fixture changes are rolled back.
begin;
do $test$
declare
  target date := date '2000-01-10';
  starts timestamptz := target::timestamp at time zone 'UTC';
  ends timestamptz := starts+interval '7 days';
  template public.bins;
  owner_a uuid;
  owner_b uuid;
  owner_c uuid;
  a uuid := gen_random_uuid();
  a2 uuid := gen_random_uuid();
  a3 uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  b2 uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  hidden uuid := gen_random_uuid();
  ids uuid[];
  result record;
  snapshot jsonb;
begin
  select * into strict template from public.bins where moderation_status='approved' limit 1;
  select a.user_id into strict owner_a from onlybins_legal_private.acceptances a join onlybins_legal_private.settings s on s.current_release_id=a.release_id where s.singleton limit 1;
  select a.user_id into strict owner_b from onlybins_legal_private.acceptances a join onlybins_legal_private.settings s on s.current_release_id=a.release_id where s.singleton and a.user_id<>owner_a limit 1;
  select a.user_id into strict owner_c from onlybins_legal_private.acceptances a join onlybins_legal_private.settings s on s.current_release_id=a.release_id where s.singleton and a.user_id not in(owner_a,owner_b) limit 1;
  perform set_config('request.jwt.claim.sub',owner_a::text,true);
  perform set_config('onlybins.moderating','on',true);
  ids:=array[a,a2,a3,b,b2,c,hidden];
  insert into public.bins (id,owner_id,title,city,country,category,image_path,moderation_status,created_at)
  select f.id,f.owner,'Binfluencer fixture','Test','Test',template.category,'fixture/'||f.id::text,'approved'::public.moderation_status,f.created_at
  from (values (a,owner_a,starts),(a2,owner_a,starts-interval '1 day'),(a3,owner_a,starts-interval '1 day'),
    (b,owner_b,starts-interval '1 day'),(b2,owner_b,starts-interval '1 day'),(c,owner_c,starts-interval '1 day'),(hidden,owner_a,starts-interval '1 day')) f(id,owner,created_at);
  insert into public.votes(bin_id,voter_id,decision) values(a,owner_a,'love'),(b,owner_a,'pass');
  perform set_config('request.jwt.claim.sub',owner_b::text,true);
  insert into public.votes(bin_id,voter_id,decision) values(a,owner_b,'love'),(a2,owner_b,'pass'),(hidden,owner_b,'love'),(a3,owner_b,'love');
  perform set_config('request.jwt.claim.sub',owner_c::text,true);
  insert into public.votes(bin_id,voter_id,decision) values(c,owner_c,'love');
  update public.votes set created_at=case when bin_id=a3 then ends else starts end where bin_id=any(ids);
  update public.bins set moderation_status='pending' where id=hidden;
  insert into ob_engagement.dates(token,voter,day,cast_at,allowance,ordinal,lo,hi,winner)
  select gen_random_uuid(),f.voter,target,starts,20,f.ordinal,least(f.winner,f.opponent),greatest(f.winner,f.opponent),f.winner
  from (values (owner_b,a,b,1),(owner_a,a,b,1),(owner_a,b2,a2,2),(owner_a,b,hidden,3),(owner_c,c,b,1)) f(voter,winner,opponent,ordinal);
  select * into strict result from onlybins_admin_private.binfluencer_totals(starts,ends,false) t where account=owner_a;
  if result.score<>5.5 or result.uploads<>1 or result.loves<>2 or result.passes<>1 or result.dates_cast<>2 or not result.active then
    raise exception 'Owner A: expected 5.5 points, one upload, two loves, one pass, two public dates; got %',row_to_json(result);
  end if;
  select * into strict result from onlybins_admin_private.binfluencer_totals(starts,ends,false) t where account=owner_b;
  if result.score<>2.5 or result.dates_cast<>1 or result.loved+result.passed<>2 then
    raise exception 'Owner B points or participation wrong: %',row_to_json(result);
  end if;
  select * into strict result from onlybins_admin_private.binfluencer_totals(starts,ends,false) t where account=owner_c;
  if result.score<>0 or result.active or result.dates_cast<>1 or result.loved<>1 then
    raise exception 'Self-only participation leaked into Bin Lover: %',row_to_json(result);
  end if;
  select * into strict result from onlybins_admin_private.binfluencer_totals(starts,ends,true) t where account=owner_a;
  if result.score<>5.5 or result.dates_cast<>3 then raise exception 'Admin vote metrics changed the public score'; end if;
  perform onlybins_admin_private.close_week(target);
  snapshot:=public.ob_binfluencer_winner(target);
  if (snapshot->>'score')::numeric is distinct from 5.5 then raise exception 'Fractional weekly winner was not retained: %',snapshot; end if;
  -- A moderated bin changes live points but not the closed record.
  update public.bins set moderation_status='pending' where id=a;
  perform onlybins_admin_private.close_week(target);
  if public.ob_binfluencer_winner(target) is distinct from snapshot then raise exception 'Closed winner changed'; end if;
  if has_function_privilege('anon','public.ob_binfluencer_totals(timestamptz,timestamptz,boolean,boolean)','execute')
    or has_function_privilege('authenticated','public.ob_binfluencer_totals(timestamptz,timestamptz,boolean,boolean)','execute')
    or not has_function_privilege('service_role','public.ob_binfluencer_totals(timestamptz,timestamptz,boolean,boolean)','execute') then
    raise exception 'Aggregate permissions are incorrect';
  end if;
  raise notice 'Binfluencer half-points, self-votes, periods, moderation, closure and permissions verified';
end;
$test$;
rollback;
