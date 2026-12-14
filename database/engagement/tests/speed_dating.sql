-- Isolated test project only. Run inside BEGIN ... ROLLBACK.
do $test$
declare who uuid:='babe0000-0000-4000-8000-000000000002'; admin_id uuid; s jsonb; prev jsonb; alt jsonb;
 old_discover bigint; old_ballots bigint; old_awards bigint; winner uuid; original uuid; n int; d date:=(now() at time zone 'Europe/London')::date;
begin
 if not exists(select from public.profiles where id=who and username='preview_bin_2') then raise exception 'Preview fixture required'; end if;
 select count(*) into old_discover from public.votes;select count(*) into old_ballots from ob_engagement.ballots;
 select count(*) into old_awards from ob_engagement.awards where slug not like 'date-%';
 if has_schema_privilege('authenticated','ob_engagement','USAGE') or has_function_privilege('anon','public.ob_date_session(uuid,uuid)','EXECUTE')
 or has_function_privilege('authenticated','public.ob_battle_vote(uuid,uuid)','EXECUTE') then raise exception 'Grant failure';end if;
 perform set_config('request.jwt.claim.sub',who::text,true);
 update auth.users set email_confirmed_at=null where id=who;
 begin perform public.ob_date_session();raise exception 'Unverified user allowed';exception when insufficient_privilege then null;end;
 begin perform public.ob_date_admin();raise exception 'Admin access granted to member';exception when insufficient_privilege then null;end;
 begin perform public.ob_date_set_allowance(5);raise exception 'Member changed limit';exception when insufficient_privilege then null;end;
 update auth.users set email_confirmed_at=now() where id=who;
 perform public.ob_save_preferences(array['badges'],'daily',null,null,'Europe/London','custom','phase1-push-v2');
 perform set_config('onlybins.moderating','on',true);
 insert into public.bins(owner_id,title,city,country,category,image_path,moderation_status)
 select who,'QA date '||i,'London','UK','recycling',who||'/qa-date-'||i||'.jpg','approved' from generate_series(1,8)i;
 s:=public.ob_date_session();prev:=public.ob_date_session();
 if s->>'token' is distinct from prev->>'token' or (s->>'used')::int<>0 then raise exception 'Session resumption';end if;
 original:=(s->'sides'->0->>'id')::uuid;
 update public.bins set moderation_status='rejected' where id=original;
 s:=public.ob_date_session((prev->>'token')::uuid,original);
 if (s->>'accepted')::boolean or s->>'token'=prev->>'token' then raise exception 'Withdrawn bin accepted';end if;
 for i in 1..20 loop
  prev:=s;winner:=(s->'sides'->0->>'id')::uuid;
  if exists(select from public.bins where id=(s->'sides'->1->>'id')::uuid and owner_id=who) then winner:=(s->'sides'->1->>'id')::uuid;end if;
  s:=public.ob_date_session((prev->>'token')::uuid,winner);
  if (s->>'used')::int<>i or s->>'accepted'<>'true' then raise exception 'Date % failed: %',i,s;end if;
  alt:=public.ob_date_session((prev->>'token')::uuid,(prev->'sides'->0->>'id')::uuid);
  if alt->>'accepted'<>'false' or (alt->>'used')::int<>i or (alt->>'token') is distinct from (s->>'token') then raise exception 'Duplicate/retry';end if;
 end loop;
 if s->>'state'<>'full' or (select count(distinct (lo,hi)) from ob_engagement.dates where voter=who)<>20 then raise exception 'Limit or duplicate';end if;
 if (select count(*) from ob_engagement.awards where user_id=who and slug in('date-twenty','date-first','date-rubbish'))<>3 then raise exception 'Badges';end if;
 if (select count(*) from ob_engagement.events where recipient=who and event_key='badge/date-first')<>1 then raise exception 'Notification multiplicity';end if;
 if (select count(*) from public.votes)<>old_discover or (select count(*) from ob_engagement.ballots)<>old_ballots then raise exception 'Cross-vote contamination';end if;
 if not exists(select from public.ob_my_badges() b, jsonb_array_elements(b) item where item->>'slug'='date-twenty' and item->>'repeat'='1') then raise exception 'Repeat badge data';end if;
 -- Re-date fixtures to a closed week and exercise rollover and repeat-safe weekly closing.
 update ob_engagement.dates set day=d-8,cast_at=now()-interval '8 days' where voter=who;
 perform ob_engagement.close_date_weeks();perform ob_engagement.close_date_weeks();
 if not exists(select from ob_engagement.date_weeks where bin is not null) then raise exception 'Missing weekly winner';end if;
 s:=public.ob_date_session();if (s->>'used')::int<>0 or s->>'returning'<>'true' then raise exception 'Daily reset';end if;
 perform set_config('onlybins.moderating','on',true);
 update public.bins set moderation_status='hidden' where moderation_status='approved' and id not in((s->'sides'->0->>'id')::uuid,(s->'sides'->1->>'id')::uuid);
 s:=public.ob_date_session((s->>'token')::uuid,(s->'sides'->0->>'id')::uuid);
 if s->>'state'<>'empty' then raise exception 'Exhaustion or reversed repeat';end if;
 if (select closes-opens from ob_engagement.window_for('2027-03-28 12:00Z','daily'))<>interval '23 hours'
 or (select closes-opens from ob_engagement.window_for('2027-10-31 12:00Z','daily'))<>interval '25 hours' then raise exception 'UK clock rules';end if;
 select user_id into strict admin_id from public.user_roles where role='admin' limit 1;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);perform public.ob_date_set_allowance(12);
 s:=public.ob_date_admin('all','',0);
 if (s->>'limit')::int<>20 or (s->>'nextLimit')::int<>12 or jsonb_array_length(s->'series')<>30 or (s->>'votes')::int<>21 then raise exception 'Admin controls or report';end if;
 perform ob_engagement.scheduled_events();
 if (select count(*) from ob_engagement.awards where slug not like 'date-%')<old_awards then raise exception 'Historical achievement lost';end if;
end $test$;
