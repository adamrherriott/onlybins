-- Five-second dates. Apply after 021 and 022; existing awards and votes remain intact.
begin;
create or replace function public.ob_date_game(p_token uuid default null,p_pick uuid default null,
 p_action text default 'session',p_elapsed_ms int default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); moment timestamptz; today date; allowance_now int; used int; offer ob_engagement.date_offers;
  accepted boolean:=false; response jsonb; pair record; tmp uuid; eligible int; recipient uuid;
 chances int; outcome text;
begin
 if not exists(select from auth.users where id=who and email_confirmed_at is not null)
 then raise exception 'Verify your email to start dating.' using errcode='42501'; end if;
 perform onlybins_legal_private.require_current_agreement();
 perform pg_advisory_xact_lock(hashtextextended(who::text,762939));
 moment:=clock_timestamp(); today:=(moment at time zone 'Europe/London')::date;
 allowance_now:=ob_engagement.date_limit(today);
 select (select count(*) from ob_engagement.dates where voter=who and day=today)
      +(select count(*) from ob_engagement.date_misses where voter=who and day=today) into used;
 select greatest(0,3-count(*)) into chances from ob_engagement.date_retries where voter=who and day=today;
 select * into offer from ob_engagement.date_offers where voter=who and day=today;
 if offer.token is not null then
   -- Hold eligible contestants in consistent order until the ballot commits.
   select count(*) into eligible from (select id from public.bins where id in(offer.a,offer.b)
     and moderation_status='approved' and nullif(image_path,'') is not null order by id for share) t;
   if eligible<>2 then offer.token:=null; end if;
 end if;
 if p_token=offer.token and used<allowance_now then
   if p_action in ('pick','untimed_pick') and not offer.expired and p_pick in(offer.a,offer.b)
     and (p_action='untimed_pick' or p_elapsed_ms between 0 and 4999) then
   insert into ob_engagement.dates(token,voter,day,cast_at,allowance,ordinal,lo,hi,winner,decision_ms,final_attempt_ms)
     values(offer.token,who,today,moment,allowance_now,used+1,
     least(offer.a,offer.b),greatest(offer.a,offer.b),p_pick,
     case when p_action='pick' then offer.retries*5000+p_elapsed_ms end,
     case when p_action='pick' then p_elapsed_ms end);
   insert into ob_engagement.date_exposure select id,1 from unnest(array[offer.a,offer.b]) id order by id
     on conflict(bin) do update set appearances=ob_engagement.date_exposure.appearances+1;
   select owner_id into recipient from public.bins where id=p_pick;
   perform ob_engagement.award(u,false) from (select distinct u from unnest(array[who,recipient]) u where u is not null order by u) users;
   used:=used+1; accepted:=true; outcome:='picked'; offer.token:=null;
   elsif p_action='retry' and offer.expired and chances>0 then
     insert into ob_engagement.date_retries values(offer.token,who,today);
     update ob_engagement.date_offers set token=gen_random_uuid(),expired=false,retries=retries+1 where voter=who returning * into offer;
     chances:=chances-1; accepted:=true; outcome:='retried';
   elsif (p_action='expire' and not offer.expired and chances=0) or (p_action='miss' and offer.expired) then
     insert into ob_engagement.date_misses values(offer.token,who,today,least(offer.a,offer.b),greatest(offer.a,offer.b));
     perform ob_engagement.award(who,false);
     used:=used+1; accepted:=true; outcome:='missed'; offer.token:=null;
   elsif p_action='expire' and not offer.expired then
     update ob_engagement.date_offers set expired=true where voter=who returning * into offer;
     accepted:=true; outcome:='expired';
   end if;
 end if;
 response:=jsonb_build_object('day',today,'reset',(today+1)::timestamp at time zone 'Europe/London','limit',allowance_now,
  'used',used,'chances',chances,'accepted',accepted,'outcome',outcome,'returning',exists(select from ob_engagement.dates where voter=who and day<today));
 if used>=allowance_now then delete from ob_engagement.date_offers where voter=who;
   return response||jsonb_build_object('state','full'); end if;
 if offer.token is null then
   select * into pair from ob_engagement.date_pair(who);
   if pair.a is null then delete from ob_engagement.date_offers where voter=who;
     return response||jsonb_build_object('state','empty'); end if;
   if random()<0.5 then tmp:=pair.a;pair.a:=pair.b;pair.b:=tmp;end if;
   insert into ob_engagement.date_offers(voter,day,a,b) values(who,today,pair.a,pair.b)
    on conflict(voter) do update set day=excluded.day,a=excluded.a,b=excluded.b,token=excluded.token,expired=false,retries=0 returning * into offer;
 end if;
 return response||jsonb_build_object('state','ready','token',offer.token,'expired',offer.expired,'sides',(select jsonb_agg(
   jsonb_build_object('id',id,'title',title,'city',city,'country',country) order by (id=offer.a) desc)
   from public.bins where id in(offer.a,offer.b) and moderation_status='approved'));
end $$;

create or replace function ob_engagement.progress(who uuid) returns jsonb language sql stable set search_path='' as $$
 with days as materialized(select day,count(*) n,max(allowance) lim from ob_engagement.dates where voter=who group by day),
 streaks as (select day-row_number() over(order by day)::int grp from days where n>=lim),
 timed_days as (select day,count(*) n,count(decision_ms) timed,sum(decision_ms) elapsed
   from ob_engagement.dates where voter=who group by day)
 select ob_engagement.pre_dating_progress(who)||jsonb_build_object(
 'date_count',coalesce((select sum(n) from days),0),'date_twenties',(select count(*) from days where n>=20),
 'date_streak',coalesce((select count(*) from streaks group by grp order by count(*) desc limit 1),0),
 'date_best',coalesce((select count(*) from ob_engagement.dates d join public.bins b on b.id=d.winner where b.owner_id=who group by d.winner order by count(*) desc limit 1),0),
 'date_weeks',(select count(*) from ob_engagement.date_weeks where owner_id=who),
 'date_first_sight',(select count(*) from ob_engagement.dates where voter=who and decision_ms<=1000),
 'date_last_minute',(select count(*) from ob_engagement.dates where voter=who and final_attempt_ms between 3000 and 4999),
 'date_ghosts',(select count(*) from ob_engagement.date_misses where voter=who),
 'date_no_ghosts',(select count(*) from timed_days t where t.n>=20 and t.timed=t.n and not exists(select from ob_engagement.date_misses m where m.voter=who and m.day=t.day)),
 'date_speed_demon',(select count(*) from timed_days t where t.n>=20 and t.timed=t.n and t.elapsed<60000 and not exists(select from ob_engagement.date_misses m where m.voter=who and m.day=t.day))
 ) || ob_engagement.passport_progress(who)
$$;
update ob_engagement.badges set description='Pick a bin within one second.' where slug='date-first-sight';
update ob_engagement.badges set description='Pick a bin in the final two seconds.' where slug='date-last-minute';
update ob_engagement.badges set description='Complete 20 timed dates in one day with under one minute of decision time.' where slug='date-speed-demon';
commit;
