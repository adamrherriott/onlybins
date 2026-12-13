-- Run only in the seeded OnlyBins test project inside a rolled-back transaction.
do $tests$
declare
 a uuid:='babe0000-0000-4000-8000-000000000002'; b uuid:='babe0000-0000-4000-8000-000000000003';
 x ob_engagement.battles; original_count int; observed jsonb; before_awards int; admin_id uuid; served boolean;
begin
 select * into strict x from ob_engagement.battles where not cancelled and starts_at<=now() and ends_at>now();
 delete from ob_engagement.ballots where battle_id=x.id;
 select count(*) into original_count from public.votes;
 if has_schema_privilege('authenticated','ob_engagement','USAGE') or has_function_privilege('anon','public.ob_battle_vote(uuid,uuid)','EXECUTE') then raise exception 'Private access grants';end if;
 if (public.ob_battle_current()->'sides'->0->>'votes') is not null then raise exception 'Guest could see totals'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 begin perform public.ob_battle_manage('list');raise exception 'Member got admin data';exception when insufficient_privilege then null;end;
 begin perform public.ob_battle_vote(x.id,x.left_bin);raise exception 'Unverified voter accepted';exception when insufficient_privilege then null;end;
 update auth.users set email_confirmed_at=now() where id in(a,b);
 select count(*) into original_count from public.votes;
 if not public.ob_battle_vote(x.id,x.left_bin) then raise exception 'First vote failed';end if;
 if public.ob_battle_vote(x.id,x.right_bin) then raise exception 'Duplicate ballot accepted';end if;
 if public.ob_battle_current()->>'choice'<>x.left_bin::text then raise exception 'Choice changed';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if (public.ob_battle_current()->'sides'->0->>'votes') is not null then raise exception 'Second account saw hidden counts';end if;
 perform public.ob_battle_vote(x.id,x.right_bin);
 if (select count(*) from public.votes)<>original_count then raise exception 'Discover votes changed';end if;
 update ob_engagement.battles set starts_at=now()-interval '9 days',ends_at=now()-interval '2 days' where id=x.id;
 if (public.ob_bin_honours(x.left_bin)->>'battles')::int<1 or (public.ob_bin_honours(x.right_bin)->>'battles')::int<1 then raise exception 'Tie failed';end if;
 delete from ob_engagement.ballots where battle_id=x.id;
 if (public.ob_bin_honours(x.left_bin)->>'battles')::int<1 then raise exception 'Account erasure changed a closed result';end if;
 insert into ob_engagement.battles(starts_at,ends_at,cadence,left_bin,right_bin) values(now()-interval '20 days',now()-interval '19 days','daily',x.left_bin,x.right_bin) returning * into x;
 if ob_engagement.is_winner(x,x.left_bin) or ob_engagement.is_winner(x,x.right_bin) then raise exception 'Empty battle got winner';end if;
 perform ob_engagement.tick();perform ob_engagement.tick();
 if (select count(*) from ob_engagement.battles where starts_at<=now() and ends_at>now())<>1 then raise exception 'Scheduler duplicate';end if;
 if (select closes-opens from ob_engagement.window_for('2027-03-28 11:00Z','weekly'))<>interval '167 hours'
 or (select closes-opens from ob_engagement.window_for('2027-10-31 11:00Z','weekly'))<>interval '169 hours' then raise exception 'DST failed';end if;
 select * into strict x from ob_engagement.battles where starts_at<=now() and ends_at>now();
 update public.bins set moderation_status='rejected' where id=x.left_bin;
 if not (select cancelled from ob_engagement.battles where id=x.id) then raise exception 'Missing withdrawal';end if;
 perform public.ob_visit();perform public.ob_visit();
 if (select visits from ob_engagement.activity_days where user_id=b and day=(now() at time zone 'Europe/London')::date)<>1 then raise exception 'Repeated visit';end if;
 select count(*) into before_awards from ob_engagement.awards;
 perform ob_engagement.award(b,true);select count(*) into before_awards from ob_engagement.awards;perform ob_engagement.award(b,true);
 if (select count(*) from ob_engagement.awards)<>before_awards then raise exception 'Duplicate award';end if;
 perform ob_engagement.emit(b,'badges','test/none','test','/',now()+interval '1 hour');
 if exists(select from ob_engagement.events where event_key='test/none') then raise exception 'Assumed consent';end if;
 perform public.ob_save_preferences(array['badges','summary','battles'],'weekly',null,null,'Europe/London','custom','phase1-push-v1');
 perform ob_engagement.emit(b,'badges','test/yes','test','/',now()+interval '1 hour');perform ob_engagement.emit(b,'badges','test/yes','test','/',now()+interval '1 hour');
 if (select count(*) from ob_engagement.events where event_key='test/yes')<>1 then raise exception 'Event retry duplicated';end if;
 perform ob_engagement.scheduled_events();perform ob_engagement.scheduled_events();
 perform public.ob_save_preferences(array['badges'],'weekly',(localtime-interval '10 minutes')::time,(localtime+interval '10 minutes')::time,'UTC','custom','phase1-push-v1');
 if ob_engagement.allowed(b,'badges') then raise exception 'Quiet hours failed';end if;
 perform public.ob_save_preferences('{}','weekly',null,null,'Europe/London','decline','phase1-push-v1');
 if exists(select from ob_engagement.events where recipient=b and expires_at>now()) then raise exception 'Withdrawal did not suppress';end if;
 select user_id into strict admin_id from public.user_roles where role='admin' limit 1;
 perform set_config('request.jwt.claim.sub',admin_id::text,true);
 observed:=public.ob_engagement_dashboard();
 if jsonb_array_length(observed->'series')<>60 or jsonb_array_length(observed->'catalogue')<25 then raise exception 'Dashboard failed'; end if;
 perform public.ob_battle_manage('cadence',p_cadence=>'daily');
 if (public.ob_battle_manage('list')->>'cadence')<>'daily' then raise exception 'Daily schedule failed';end if;
end $tests$;
select 'Passed isolated transaction checks' as result;
