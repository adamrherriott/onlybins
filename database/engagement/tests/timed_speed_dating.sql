-- Isolated test project only; all fixture changes roll back.
begin;
do $test$
declare who uuid:='babe0000-0000-4000-8000-000000000002';
 s jsonb; prev jsonb; old_votes bigint; old_exposure bigint; winner uuid; first_pair uuid[];
begin
 if not exists(select from public.profiles where id=who and username='preview_bin_2') then raise exception 'Preview fixture required';end if;
 if has_function_privilege('anon','public.ob_date_game(uuid,uuid,text,int)','EXECUTE')
   or has_table_privilege('authenticated','ob_engagement.date_misses','SELECT')
   or has_table_privilege('authenticated','ob_engagement.date_retries','INSERT') then raise exception 'Grant failure';end if;
 perform set_config('request.jwt.claim.sub',who::text,true);
 update auth.users set email_confirmed_at=now() where id=who;
 perform public.onlybins_accept_current_legal('onlybins-legal-2026-11-26','1.2','1.5',
 '279325d17d06df660986f9d8560ea911e2871caf829584069b1d20a87e61b47d',
 '46be531d69eb6896e944a218eef9b53bef6b70ac9c5b9caab155a42e1df77365',true,true);
 if exists(select from ob_engagement.dates where voter=who) then raise exception 'Clean test fixture required';end if;
 perform set_config('onlybins.moderating','on',true);
 insert into public.bins(owner_id,title,city,country,category,image_path,moderation_status)
 select who,'QA timed date '||i,'London','UK','recycling',who||'/qa-timed-date-'||i||'.jpg','approved' from generate_series(1,8)i;
 select count(*) into old_votes from ob_engagement.dates;
 select coalesce(sum(appearances),0) into old_exposure from ob_engagement.date_exposure;
 s:=public.ob_date_game();
 if (s->>'chances')::int<>3 or (s->>'used')::int<>0 then raise exception 'Initial allowance: %',s;end if;
 first_pair:=array[(s->'sides'->0->>'id')::uuid,(s->'sides'->1->>'id')::uuid];
 prev:=s;
 s:=public.ob_date_game((s->>'token')::uuid,first_pair[1],'pick',5000);
 if s->>'accepted'<>'false' or s->>'token'<>prev->>'token' then raise exception 'Five-second timeout bound';end if;
 for i in 1..3 loop
  prev:=s;
  s:=public.ob_date_game((s->>'token')::uuid,null,'expire');
  if s->>'outcome'<>'expired' or s->>'expired'<>'true' or (s->>'used')::int<>0 then raise exception 'Expiry prompt: %',s;end if;
  s:=public.ob_date_game((s->>'token')::uuid,first_pair[1],'pick',1000);
  if s->>'accepted'<>'false' then raise exception 'Expired pick accepted';end if;
  s:=public.ob_date_game((s->>'token')::uuid,null,'retry');
  if (s->>'chances')::int<>3-i or (s->>'used')::int<>0 or s->>'token'=prev->>'token' then raise exception 'Retry: %',s;end if;
  if (s->'sides'->0->>'id')::uuid<>first_pair[1] or (s->'sides'->1->>'id')::uuid<>first_pair[2] then raise exception 'Pair changed on retry';end if;
  s:=public.ob_date_game((prev->>'token')::uuid,null,'retry');
  if (s->>'chances')::int<>3-i or s->>'accepted'<>'false' then raise exception 'Duplicate retry';end if;
 end loop;
 prev:=s;s:=public.ob_date_game((s->>'token')::uuid,null,'expire');
 if s->>'outcome'<>'missed' or (s->>'used')::int<>1 then raise exception 'Automatic ghosting: %',s;end if;
 if array[(s->'sides'->0->>'id')::uuid,(s->'sides'->1->>'id')::uuid] <@ first_pair then raise exception 'Ghosted pair repeated';end if;
 s:=public.ob_date_game((prev->>'token')::uuid,null,'expire');
 if s->>'accepted'<>'false' or (s->>'used')::int<>1 then raise exception 'Duplicate ghost';end if;
 if (select count(*) from ob_engagement.dates)<>old_votes or (select coalesce(sum(appearances),0) from ob_engagement.date_exposure)<>old_exposure then raise exception 'Ghost affected rankings';end if;
 for i in 2..20 loop
  winner:=(s->'sides'->0->>'id')::uuid;
  s:=public.ob_date_game((s->>'token')::uuid,winner,'pick',case when i=2 then 1000 else 4000 end);
  if s->>'outcome'<>'picked' or (s->>'used')::int<>i then raise exception 'Pick %: %',i,s;end if;
 end loop;
 if s->>'state'<>'full' or (select count(*) from ob_engagement.dates where voter=who)<>19 then raise exception 'Daily cap or vote accounting';end if;
 if (select count(*) from ob_engagement.awards where user_id=who and slug in ('date-first-sight','date-last-minute'))<>2 then raise exception 'Timed badges missing';end if;
 if exists(select from ob_engagement.awards where user_id=who and slug in ('date-no-ghosts','date-speed-demon')) then raise exception 'Full-day badge incorrectly awarded';end if;
end $test$;
do $more$
declare who uuid; s jsonb; winner uuid; admin_id uuid; i int;
begin
 for who in select id from public.profiles where username in ('preview_bin_1','preview_bin_3') order by username loop
  perform set_config('request.jwt.claim.sub',who::text,true);
  update auth.users set email_confirmed_at=now() where id=who;
  perform public.onlybins_accept_current_legal('onlybins-legal-2026-11-26','1.2','1.5',
   '279325d17d06df660986f9d8560ea911e2871caf829584069b1d20a87e61b47d',
   '46be531d69eb6896e944a218eef9b53bef6b70ac9c5b9caab155a42e1df77365',true,true);
  s:=public.ob_date_game();
  if who='babe0000-0000-4000-8000-000000000001' then
   for i in 1..20 loop
    winner:=(s->'sides'->0->>'id')::uuid;
    s:=public.ob_date_game((s->>'token')::uuid,winner,'pick',1000);
    if s->>'outcome'<>'picked' then raise exception 'Fast full day failed';end if;
   end loop;
   if (select count(*) from ob_engagement.awards where user_id=who and slug in ('date-no-ghosts','date-speed-demon'))<>2 then raise exception 'Full-day badges missing';end if;
  else
   for i in 1..10 loop
    s:=public.ob_date_game((s->>'token')::uuid,null,'expire');
    s:=public.ob_date_game((s->>'token')::uuid,null,'miss');
    if s->>'outcome'<>'missed' or (s->>'chances')::int<>3 then raise exception 'Manual ghost spent a chance';end if;
   end loop;
   if not exists(select from ob_engagement.awards where user_id=who and slug='date-ghost') then raise exception 'Ghost badge missing';end if;
   -- A legacy app can still cast an untimed vote and its daily cap includes misses.
   s:=public.ob_date_session((s->>'token')::uuid,(s->'sides'->0->>'id')::uuid);
   if s->>'accepted'<>'true' or (s->>'used')::int<>11 then raise exception 'Legacy client cap';end if;
  end if;
 end loop;
 select user_id into strict admin_id from public.user_roles where role='admin' limit 1;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 s:=public.ob_date_admin('all','',0);
 if (s->>'missed')::int<11 or (s->>'completed')::int<>(s->>'votes')::int+(s->>'missed')::int or (s->>'full')::int<2 then raise exception 'Admin accounting: %',s;end if;
end $more$;
rollback;
