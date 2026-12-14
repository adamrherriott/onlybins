-- Apply the whole release in one transaction after Phase 1 migrations 001–014.
create table ob_engagement.date_limits (
  effective_day date primary key, allowance int not null check (allowance between 1 and 100)
);
insert into ob_engagement.date_limits values ('-infinity',20);
create table ob_engagement.date_offers (
  voter uuid primary key references auth.users on delete cascade, day date not null,
  token uuid not null default gen_random_uuid(), a uuid not null, b uuid not null check (a<>b)
);
create table ob_engagement.dates (
  token uuid primary key, voter uuid references auth.users on delete set null,
  day date not null, cast_at timestamptz not null, allowance int not null, ordinal int not null check (ordinal between 1 and allowance),
  lo uuid not null, hi uuid not null check(lo<hi), winner uuid not null check(winner in(lo,hi)),
  unique(voter,lo,hi), unique(voter,day,ordinal)
);
create index dates_user_recent on ob_engagement.dates(voter,cast_at desc);
create index dates_time on ob_engagement.dates(cast_at);
create index dates_win on ob_engagement.dates(winner);
create table ob_engagement.date_exposure (bin uuid primary key, appearances bigint not null);
create table ob_engagement.date_weeks (
 week date primary key, bin uuid, title text, owner_id uuid references public.profiles on delete set null,
 wins bigint, appearances bigint
);
create index date_week_owner on ob_engagement.date_weeks(owner_id);
create function ob_engagement.date_limit(d date) returns int language sql stable set search_path='' as $$
 select allowance from ob_engagement.date_limits where effective_day<=d order by effective_day desc limit 1
$$;
-- Candidates are ordered once. In the usual case only the first anchor's potential
-- partners are inspected. The exhaustive fallback prevents false pool exhaustion.
create function ob_engagement.date_pair(who uuid) returns table(a uuid,b uuid)
language sql volatile set search_path='' as $$
 with recent as materialized (select lo,hi,cast_at from ob_engagement.dates where voter=who order by cast_at desc limit 3),
 pool as materialized (
   select x.id,x.category,x.country,x.city,x.created_at,coalesce(e.appearances,0) exposure,
     (select max(r.cast_at) from recent r where x.id in(r.lo,r.hi)) seen
   from public.bins x left join ob_engagement.date_exposure e on e.bin=x.id
   where x.moderation_status='approved' and nullif(x.image_path,'') is not null
 ), anchors as materialized (select * from pool order by seen nulls first,exposure,random())
 select x.id,y.id from anchors x cross join lateral (
   select p.id from pool p where p.id<>x.id and not exists(
     select from ob_engagement.dates v where v.voter=who and v.lo=least(x.id,p.id) and v.hi=greatest(x.id,p.id))
   order by p.seen nulls first,p.exposure, ((p.category=x.category)::int+(lower(p.country)=lower(x.country))::int+
     (lower(p.city)=lower(x.city))::int+(abs(extract(epoch from p.created_at-x.created_at))<86400)::int),random() limit 1
 ) y limit 1
$$;
create function public.ob_date_session(p_token uuid default null,p_pick uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); moment timestamptz; today date; allowance_now int; used int; offer ob_engagement.date_offers;
  accepted boolean:=false; response jsonb; pair record; tmp uuid; eligible int; recipient uuid;
begin
 if not exists(select from auth.users where id=who and email_confirmed_at is not null)
 then raise exception 'Verify your email to start dating.' using errcode='42501'; end if;
 perform onlybins_legal_private.require_current_agreement();
 perform pg_advisory_xact_lock(hashtextextended(who::text,762939));
 moment:=clock_timestamp(); today:=(moment at time zone 'Europe/London')::date;
 allowance_now:=ob_engagement.date_limit(today);
 select count(*) into used from ob_engagement.dates where voter=who and day=today;
 select * into offer from ob_engagement.date_offers where voter=who and day=today;
 if offer.token is not null then
   -- Hold eligible contestants in consistent order until the ballot commits.
   select count(*) into eligible from (select id from public.bins where id in(offer.a,offer.b)
     and moderation_status='approved' and nullif(image_path,'') is not null order by id for share) t;
   if eligible<>2 then offer.token:=null; end if;
 end if;
 if p_token=offer.token and p_pick in(offer.a,offer.b) and used<allowance_now then
   insert into ob_engagement.dates values(offer.token,who,today,moment,allowance_now,used+1,
     least(offer.a,offer.b),greatest(offer.a,offer.b),p_pick);
   insert into ob_engagement.date_exposure select id,1 from unnest(array[offer.a,offer.b]) id order by id
     on conflict(bin) do update set appearances=ob_engagement.date_exposure.appearances+1;
   select owner_id into recipient from public.bins where id=p_pick;
   perform ob_engagement.award(u,false) from (select distinct u from unnest(array[who,recipient]) u where u is not null order by u) users;
   used:=used+1; accepted:=true; offer.token:=null;
 end if;
 response:=jsonb_build_object('day',today,'reset',(today+1)::timestamp at time zone 'Europe/London','limit',allowance_now,
  'used',used,'accepted',accepted,'returning',exists(select from ob_engagement.dates where voter=who and day<today));
 if used>=allowance_now then delete from ob_engagement.date_offers where voter=who;
   return response||jsonb_build_object('state','full'); end if;
 if offer.token is null then
   select * into pair from ob_engagement.date_pair(who);
   if pair.a is null then delete from ob_engagement.date_offers where voter=who;
     return response||jsonb_build_object('state','empty'); end if;
   if random()<0.5 then tmp:=pair.a;pair.a:=pair.b;pair.b:=tmp;end if;
   insert into ob_engagement.date_offers(voter,day,a,b) values(who,today,pair.a,pair.b)
    on conflict(voter) do update set day=excluded.day,a=excluded.a,b=excluded.b,token=excluded.token returning * into offer;
 end if;
 return response||jsonb_build_object('state','ready','token',offer.token,'sides',(select jsonb_agg(
   jsonb_build_object('id',id,'title',title,'city',city,'country',country) order by (id=offer.a) desc)
   from public.bins where id in(offer.a,offer.b) and moderation_status='approved'));
end $$;

create function ob_engagement.date_ranks(s timestamptz,e timestamptz)
returns table(id uuid,title text,wins bigint,appearances bigint,score numeric,place bigint)
language sql stable set search_path='' as $$
 with stats as (
  select side, count(*) filter(where side=v.winner) w,count(*) n from ob_engagement.dates v
  cross join lateral (values(v.lo),(v.hi)) both_bins(side) where cast_at>=s and cast_at<e group by side
 ), rated as (select b.id,b.title,w,n,(w+2)::numeric/(n+4) rating from stats join public.bins b on b.id=side
  where b.moderation_status='approved' and nullif(b.image_path,'') is not null)
 select id,title,w,n,rating,row_number() over(order by (n>=3) desc,rating desc,n desc,w desc,id) from rated
$$;
create function ob_engagement.date_period(p text) returns timestamptz language sql stable set search_path='' as $$
 select case p when 'all' then '-infinity'::timestamptz when 'weekly' then date_trunc('week',now(),'UTC')
 when 'monthly' then date_trunc('month',now(),'UTC') when 'yearly' then date_trunc('year',now(),'UTC') end
$$;
create function public.ob_date_board(p_period text default 'weekly') returns setof jsonb language sql stable security definer set search_path='' as $$
 select to_jsonb(r)-'score' from ob_engagement.date_ranks(ob_engagement.date_period(p_period),now()) r order by place
$$;
create function ob_engagement.close_date_weeks() returns void language plpgsql set search_path='' as $$
declare wk date; won record; saved int; had_badge boolean; alert_category text;
begin
 if not pg_try_advisory_xact_lock(762940) then return; end if;
 for wk in select distinct date_trunc('week',cast_at at time zone 'UTC')::date from ob_engagement.dates
 where cast_at>=coalesce((select (max(week)+7)::timestamp at time zone 'UTC' from ob_engagement.date_weeks),'-infinity'::timestamptz) and cast_at<date_trunc('week',now(),'UTC') and not exists(select from ob_engagement.date_weeks w where
 w.week=date_trunc('week',cast_at at time zone 'UTC')::date) order by 1 loop
  select r.*,b.owner_id into won from ob_engagement.date_ranks(wk::timestamp at time zone 'UTC',(wk+7)::timestamp at time zone 'UTC') r
  join public.bins b on b.id=r.id where r.appearances>=3 order by r.place limit 1;
  insert into ob_engagement.date_weeks values(wk,won.id,won.title,won.owner_id,won.wins,won.appearances) on conflict do nothing;
  get diagnostics saved=row_count;
  if saved>0 and won.owner_id is not null then
   select exists(select from ob_engagement.awards where user_id=won.owner_id and slug='date-eligible') into had_badge;
   perform ob_engagement.award(won.owner_id,false);
   if wk+14>=(now() at time zone 'UTC')::date and (had_badge or not exists(select from ob_engagement.events where recipient=won.owner_id and event_key='badge/date-eligible' and created_at=now())) then
    select case when 'competitors'=any(p.categories) and c.enabled then 'competitors' else 'badges' end into alert_category
     from ob_engagement.preferences p join ob_engagement.categories c on c.key='competitors' where p.user_id=won.owner_id;
    perform ob_engagement.emit(won.owner_id,alert_category,'eligible/'||wk,'Your bin '||won.title||' is this week’s Most Eligible Bin. Everyone wants a piece of your rubbish.',
    '/bin/'||won.id,now()+interval '7 days'); end if;
  end if;
 end loop;
end $$;

-- Preserve pre-release definitions and catalogue labels for non-destructive rollback.
create table ob_engagement.date_release_backup(key text primary key, value text not null);
insert into ob_engagement.date_release_backup select p::text,pg_get_functiondef(p) from unnest(array[
 'ob_engagement.progress(uuid)'::regprocedure,'ob_engagement.scheduled_events()'::regprocedure,'ob_engagement.on_award()'::regprocedure,
 'public.ob_bin_honours(uuid)'::regprocedure,'public.ob_my_badges()'::regprocedure,'public.ob_public_badges(text)'::regprocedure]) p;
insert into ob_engagement.date_release_backup select 'category/'||key,to_jsonb(c)::text from ob_engagement.categories c where key in('battles','competitors','summary');
insert into ob_engagement.date_release_backup select 'badge/'||slug,to_jsonb(b)::text from ob_engagement.badges b where metric in('battles','wins');
insert into ob_engagement.badges(slug,title,metric,goal,description,symbol) values
 ('date-first','First Date','date_count',1,'Pick your favourite on your first date.','date-first'),
 ('date-serial','Serial Dater','date_count',100,'Pick a favourite on 100 dates.','date-serial'),
 ('date-block','Bin Around the Block','date_count',500,'Complete 500 dates. That’s quite the little black book.','date-block'),
 ('date-twenty','Dirty Twenty','date_twenties',1,'Go on 20 dates in one UK calendar day.','date-twenty'),
 ('date-streak','Commitment Issues','date_streak',7,'Use your full allowance seven UK days in a row.','date-streak'),
 ('date-flirt','Certified Bin Flirt','date_count',1000,'Complete 1,000 dates.','date-flirt'),
 ('date-rubbish','Irresistible Rubbish','date_best',1,'One of your bins wins its first date.','date-rubbish'),
 ('date-magnet','Absolute Bin Magnet','date_best',100,'One of your bins wins 100 dates.','date-magnet'),
 ('date-eligible','Most Eligible Bin','date_weeks',1,'One of your bins tops the weekly Speed Dating board.','date-eligible');
update ob_engagement.badges set enabled=false where metric in('battles','wins');
update ob_engagement.categories set label='Speed Dating',description='A weekly invitation to meet more bins.' where key='battles';
update ob_engagement.categories set label='Your bin’s dates',description='When your bin wins Most Eligible Bin.' where key='competitors';
update ob_engagement.categories set description='Your recent swipes, dates and badges in one message.' where key='summary';
alter function ob_engagement.progress(uuid) rename to pre_dating_progress;
create function ob_engagement.progress(who uuid) returns jsonb language sql stable set search_path='' as $$
 with days as materialized(select day,count(*) n,max(allowance) lim from ob_engagement.dates where voter=who group by day),
 streaks as (select day-row_number() over(order by day)::int grp from days where n>=lim)
 select ob_engagement.pre_dating_progress(who)||jsonb_build_object(
 'date_count',coalesce((select sum(n) from days),0),'date_twenties',(select count(*) from days where n>=20),
 'date_streak',coalesce((select count(*) from streaks group by grp order by count(*) desc limit 1),0),
 'date_best',coalesce((select count(*) from ob_engagement.dates d join public.bins b on b.id=d.winner where b.owner_id=who group by d.winner order by count(*) desc limit 1),0),
 'date_weeks',(select count(*) from ob_engagement.date_weeks where owner_id=who))
$$;
do $badges$
declare definition text;
begin
 select pg_get_functiondef('public.ob_my_badges()'::regprocedure) into definition;
 execute replace(definition,'''earned'',a.awarded_at','''repeat'',case when metric in(''date_twenties'',''date_weeks'') then (p->>metric)::int end,''earned'',a.awarded_at');
 select pg_get_functiondef('public.ob_public_badges(text)'::regprocedure) into definition;
 execute replace(definition,'''goal'',b.goal','''repeat'',case when b.metric in(''date_twenties'',''date_weeks'') then (ob_engagement.progress(p.id)->>b.metric)::int end,''goal'',b.goal');
 select pg_get_functiondef('public.ob_bin_honours(uuid)'::regprocedure) into definition;
 execute replace(definition,'''weekly'',','''eligible'',(select count(*) from ob_engagement.date_weeks where bin=p_bin),''weekly'',');
end $badges$;
create or replace function ob_engagement.on_award() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not new.historical then perform ob_engagement.emit(new.user_id,'badges','badge/'||new.slug,
 case new.slug when 'date-first' then 'First Date! We knew you’d find rubbish attractive.'
 when 'date-twenty' then 'Dirty Twenty! Twenty dates in one day? You’ve bin busy. ❤️'
 when 'date-eligible' then 'Your bin is officially the Most Eligible Bin of the week.'
 else 'Look at you, you little bin legend. You unlocked '||b.title||'.' end,
 '/my-onlybins?section=achievements#badge-'||b.slug,now()+interval '3 days')
 from ob_engagement.badges b where b.slug=new.slug;end if;return null;
end $$;

-- Replace the obsolete scheduled match/closing reminders, retaining other notification planning.
do $events$
declare def text:=pg_get_functiondef('ob_engagement.scheduled_events()'::regprocedure); start_at int; end_at int;
begin
 start_at:=strpos(def,'if b.id is not null then'); end_at:=strpos(def,'select count(*) into badge_count');
 if start_at=0 or end_at<=start_at then raise exception 'Review the existing notification planner before applying.'; end if;
 def:=left(def,start_at-1)||$part$
 if extract(isodow from local_now)=1 and extract(hour from local_now)>=cfg.digest_hour and 'battles'=any(p.categories)
 and exists(select from public.bins where moderation_status='approved' offset 1) then
 perform ob_engagement.emit(p.user_id,'battles','date-invite/'||local_now::date,'Fresh dates. Same questionable taste. Fancy a little Speed Dating?',
 '/speed-dating',now()+interval '1 day');end if;
 $part$||substr(def,end_at);
 def:=replace(def,'from ob_engagement.ballots where voter_id=p.user_id and cast_at>=last_run','from ob_engagement.dates where voter=p.user_id and cast_at>=last_run');
 execute replace(def,'%s battle votes','%s dates');
end $events$;
-- A retired client's open ballot cannot change archived results. Existing ballots and awards stay intact.
revoke execute on function public.ob_battle_vote(uuid,uuid),public.ob_battle_manage(text,uuid,uuid,uuid,timestamptz,timestamptz,text),public.ob_battle_current() from anon,authenticated,public;
select cron.alter_job(jobid,active:=false) from cron.job where jobname='onlybins-battle-transition';
select cron.schedule('onlybins-date-week','5 * * * *','select ob_engagement.close_date_weeks(); select ob_engagement.freeze_score(b.id) from ob_engagement.battles b where not cancelled and ends_at<=now() and not exists(select from ob_engagement.final_scores f where f.battle_id=b.id)');
update ob_engagement.events set expires_at=least(expires_at,now()) where processed_at is null and category in('battles','competitors');

create function public.ob_date_set_allowance(p_limit int) returns void language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(public.has_role(auth.uid(),'admin'),false) then raise exception 'Administrator access required.' using errcode='42501';end if;
 insert into ob_engagement.date_limits values ((now() at time zone 'Europe/London')::date+1,p_limit)
 on conflict(effective_day) do update set allowance=excluded.allowance;
end $$;
create function public.ob_date_admin(p_period text default 'all',p_search text default '',p_page int default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare s timestamptz:=ob_engagement.date_period(p_period); today date:=(now() at time zone 'Europe/London')::date; result jsonb;
begin
 if not coalesce(public.has_role(auth.uid(),'admin'),false) then raise exception 'Administrator access required.' using errcode='42501';end if;
 with v as materialized(select * from ob_engagement.dates where cast_at>=s),
 candidates as (select count(*)::bigint n from public.bins where moderation_status='approved' and nullif(image_path,'') is not null),
 series as (select today-i as d from generate_series(0,29)i),
 history as (select v.token,v.cast_at,p.username,v.winner,v.lo,v.hi,b.title winner_name,
  case when v.lo=v.winner then v.hi else v.lo end other_id,o.title other_name from v
  left join public.profiles p on p.id=v.voter left join public.bins b on b.id=v.winner
  left join public.bins o on o.id=case when v.lo=v.winner then v.hi else v.lo end
  where coalesce(p_search,'')='' or concat_ws(' ',p.username,b.title,o.title) ilike '%'||left(p_search,100)||'%'
  order by v.cast_at desc,v.token limit 26 offset greatest(p_page,0)::bigint*25)
 select jsonb_build_object('limit',ob_engagement.date_limit(today),'nextLimit',ob_engagement.date_limit(today+1),
 'votes',(select count(*) from v),'users',(select count(distinct voter) from v),'full',(select count(distinct voter) from v where ordinal=allowance),
 'pairs',(select n*(n-1)/2 from candidates),'series',(select jsonb_agg(jsonb_build_object('day',d,'daily',
 (select count(distinct voter) from ob_engagement.dates where day=d),'weekly',(select count(distinct voter) from ob_engagement.dates where day between d-6 and d),
 'monthly',(select count(distinct voter) from ob_engagement.dates where day between d-29 and d)) order by d) from series),
 'bins',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'place',r.place,'wins',coalesce(r.wins,0),'appearances',coalesce(r.appearances,0)) order by r.place nulls last,x.title,x.id),'[]')
 from public.bins x left join ob_engagement.date_ranks(s,now()) r on r.id=x.id where x.moderation_status='approved' and nullif(x.image_path,'') is not null and x.title ilike '%'||left(p_search,100)||'%'),
 'history',(select coalesce(jsonb_agg(to_jsonb(h) order by cast_at desc,token),'[]') from history h),
 'weeks',(select coalesce(jsonb_agg(to_jsonb(x) order by week desc),'[]') from (select w.week,w.bin,w.title,w.wins,w.appearances,p.username from ob_engagement.date_weeks w left join public.profiles p on p.id=w.owner_id) x))
 into result;return result;
end $$;
create index dates_day_voter on ob_engagement.dates(day,voter);
revoke all on all functions in schema ob_engagement from public,anon,authenticated;
revoke all on function public.ob_date_session(uuid,uuid),public.ob_date_board(text),public.ob_date_admin(text,text,int),public.ob_date_set_allowance(int) from public,anon,authenticated;
grant execute on function public.ob_date_session(uuid,uuid),public.ob_date_set_allowance(int),public.ob_date_admin(text,text,int) to authenticated;
grant execute on function public.ob_date_board(text) to anon,authenticated;

-- Private schema grants and RLS both deny direct access for client roles.
do $rls$ declare name text; begin
 foreach name in array array['dates','date_limits','date_offers','date_exposure','date_weeks','date_release_backup'] loop
   execute format('alter table ob_engagement.%I enable row level security',name);
 end loop;
end $rls$;
