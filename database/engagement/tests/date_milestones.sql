-- Run on OnlyBins Testing inside a rolled-back transaction.
do $check$
declare who uuid:='babe0000-0000-4000-8000-000000000002'; today date:=(now() at time zone 'Europe/London')::date;
 bin_id uuid; rival uuid; result jsonb; labels text[]; top_bin uuid;
begin
 if not exists(select from public.profiles where id=who and username='preview_bin_2') then raise exception 'Missing preview fixture';end if;
 perform set_config('request.jwt.claim.sub',who::text,true);
 perform set_config('onlybins.moderating','on',true);
 insert into public.bins(owner_id,title,city,country,category,image_path,moderation_status)
 values(who,'QA medal bin','Bath','UK','recycling',who||'/qa-medal.jpg','approved') returning id into bin_id;
 select id into strict rival from public.bins where id<>bin_id and moderation_status='approved' limit 1;
 -- Isolate award calculations from random pairing using unique anonymous opponent IDs.
 insert into ob_engagement.dates(token,voter,day,cast_at,allowance,ordinal,lo,hi,winner)
 select gen_random_uuid(),who,today-1-((i-1)/20),((today-1-((i-1)/20))::timestamp at time zone 'Europe/London')+interval '5 hours',
 20,1+(i-1)%20,least(bin_id,other_bin),greatest(bin_id,other_bin),bin_id
 from (select i,gen_random_uuid() other_bin from generate_series(1,1000)i) fixture;
 perform ob_engagement.award(who,false);perform ob_engagement.award(who,false);
 if (select count(*) from ob_engagement.awards where user_id=who and slug like 'date-%')<>8 then raise exception 'Expected eight milestones before weekly close';end if;
 result:=ob_engagement.progress(who);
 if result->>'date_twenties'<>'50' or result->>'date_streak'<>'50' or result->>'date_best'<>'1000' then raise exception 'Incorrect day or owner totals';end if;
 insert into ob_engagement.dates values(gen_random_uuid(),null,today,now()-interval '1 minute',20,1,least(bin_id,rival),greatest(bin_id,rival),rival);
 select r.id into top_bin from ob_engagement.date_ranks('-infinity',now()) r order by place limit 1;
 if top_bin is distinct from bin_id then raise exception 'One-for-one provisional outranked eligible bin';end if;
 perform ob_engagement.close_date_weeks(); perform ob_engagement.close_date_weeks();
 if not exists(select from ob_engagement.awards where user_id=who and slug='date-eligible') then raise exception 'Weekly badge missing';end if;
 if (select count(*) from ob_engagement.date_weeks where bin=bin_id)<6 then raise exception 'Missed weeks during catch-up';end if;
 -- The public period starts on Monday UTC, even during British Summer Time.
 if ob_engagement.date_period('weekly')<>date_trunc('week',now(),'UTC') or ob_engagement.date_period('monthly')<>date_trunc('month',now(),'UTC')
 or ob_engagement.date_period('yearly')<>date_trunc('year',now(),'UTC') then raise exception 'Board boundaries';end if;
end $check$;
