create extension if not exists pg_cron;
create table ob_engagement.badges (
  slug text primary key, title text not null, metric text not null, goal integer not null check(goal>0),
  description text not null, symbol text not null, hidden boolean not null default false, enabled boolean not null default true
);
create table ob_engagement.awards (
  user_id uuid not null references public.profiles on delete cascade,
  slug text not null references ob_engagement.badges,
  awarded_at timestamptz not null default now(), historical boolean not null,
  seen_at timestamptz, primary key(user_id,slug)
);
create index awards_badge on ob_engagement.awards(slug);
create table ob_engagement.activity_days (
  user_id uuid not null references public.profiles on delete cascade, day date not null,
  last_seen timestamptz not null, visits integer not null check(visits>0), primary key(user_id,day)
);
create index engagement_activity_date on ob_engagement.activity_days(day);
insert into ob_engagement.badges(slug,title,metric,goal,description,symbol,hidden) values
('first-swipe','Love at First Swipe','loves',1,'Give your first Discover love.','heart',false),
('first-base','First Base','loves',10,'Give ten Discover loves.','heart',false),
('cherry','Popped Your Bin Cherry','uploads',1,'Get your first bin approved.','cherry',false),
('bin-there','Bin There, Done That','uploads',10,'Get ten bins approved.','camera',false),
('around-the-block','Bin Around the Block','uploads',25,'Get 25 bins approved.','camera',false),
('fifty-shades','Fifty Shades of Waste','uploads',50,'Get 50 bins approved.','camera',false),
('bin-daddy','The Bin Daddy','uploads',100,'Get 100 bins approved.','crown',false),
('its-bin','It’s Not You, It’s Bin','passes',10,'Pass on ten bins in Discover.','bye',false),
('taking-out','Taking Out the Trash','passes',100,'Pass on 100 bins in Discover.','bye',false),
('serial-dater','Serial Dater','loves',100,'Give 100 Discover loves.','heart',false),
('right-said-fred','Swipe Right Said Fred','swipes',100,'Cast 100 Discover votes.','swipe',false),
('bin-busy','You’ve Bin Busy','swipes',500,'Cast 500 Discover votes.','swipe',false),
('want-me','Waste Not, Want Me','received',50,'Receive 50 loves across your approved bins.','rose',false),
('absolute','Absolute Binfluencer','received',100,'Receive 100 loves across your approved bins.','rose',false),
('wheelie-catch','A Wheelie Good Catch','single_loves',10,'Receive ten loves on a single approved bin.','rose',false),
('playing-field','Playing the Field','categories',5,'Get bins approved in five categories.','field',false),
('borders','Love Without Borders','countries',3,'Get bins approved in three countries.','globe',false),
('distance','Long Distance Relationship','countries',5,'Get bins approved in five countries.','globe',false),
('triangle','Love Triangle','battles',3,'Vote in three Bin Battles.','battle',false),
('battle-bins','Battle of the Bins','battles',10,'Vote in ten Bin Battles.','battle',false),
('first-fight','Love at First Fight','wins',1,'Own a winning Bin Battle contestant. Joint wins count.','battle',false),
('unbinnable','Un-binnable','wins',5,'Win five Bin Battles. Joint wins count.','battle',false),
('binest','Simply the Bin-est','botw',1,'Win Bin of the Week.','crown',false),
('royalty','Total Rubbish Royalty','botw',5,'Win Bin of the Week five times.','crown',false),
('wheelie-into-you','Wheelie Into You','streak',7,'Be active on seven consecutive UK calendar days.','flame',false),
('mixed-feelings','Mixed Feelings','mixed',1,'Give a love and a pass on the same UK calendar day.','secret',true);
create function ob_engagement.progress(who uuid) returns jsonb language sql stable set search_path='' as $$
 with owned as materialized (select * from public.bins where owner_id=who and moderation_status='approved'),
 given as materialized(select decision,(created_at at time zone 'Europe/London')::date d from public.votes where voter_id=who),
 received as (select count(*) n from public.votes v join owned on owned.id=v.bin_id where decision='love' group by v.bin_id),
 days as (select d from given union select (created_at at time zone 'Europe/London')::date from public.bins where owner_id=who
   union select day from ob_engagement.activity_days where user_id=who union select (cast_at at time zone 'Europe/London')::date from ob_engagement.ballots where voter_id=who),
 runs as(select d-row_number() over(order by d)::int grp from days),
 battle_scores as(select b.id,b.left_bin,b.right_bin,count(*) filter(where v.bin_id=b.left_bin) l,count(*) filter(where v.bin_id=b.right_bin) r
   from ob_engagement.battles b join ob_engagement.ballots v on v.battle_id=b.id where b.ends_at<=now() and not b.cancelled and exists(select from owned where id in(b.left_bin,b.right_bin))
   group by b.id)
 select jsonb_build_object('uploads',(select count(*) from owned),'loves',(select count(*) from given where decision='love'),
 'passes',(select count(*) from given where decision='pass'),'swipes',(select count(*) from given),
 'received',(select coalesce(sum(n),0) from received),'single_loves',(select coalesce(max(n),0) from received),
 'categories',(select count(distinct category) from owned),
 'countries',(select count(distinct case when lower(trim(country)) in('uk','united kingdom','england','scotland','wales','northern ireland','great britain') then 'uk'
   when lower(trim(country)) in('usa','united states','united states of america','us') then 'us' else lower(trim(country)) end) from owned),
 'battles',(select count(*) from ob_engagement.ballots where voter_id=who),'wins',(select count(*) from battle_scores where
   (l>=r and left_bin in(select id from owned)) or (r>=l and right_bin in(select id from owned))),
 'botw',(select count(*) from onlybins_admin_private.weekly_winners where kind='bin' and bin_id in(select id from owned)),
 'streak',coalesce((select count(*) from runs group by grp order by count(*) desc limit 1),0),
 'mixed',(select exists(select from given group by d having count(distinct decision)=2)::int))
$$;
create function ob_engagement.award(who uuid,backfill boolean) returns void language sql set search_path='' as $$
 with stats as materialized(select ob_engagement.progress(who) p)
 insert into ob_engagement.awards(user_id,slug,historical,seen_at)
 select who,b.slug,backfill,case when backfill then now() end from ob_engagement.badges b,stats
 where enabled and (p->>metric)::int>=goal on conflict do nothing
$$;
create function public.ob_my_badges() returns jsonb language sql stable security definer set search_path='' as $$
 with stats as materialized(select ob_engagement.progress(auth.uid()) p)
 select coalesce(jsonb_agg(jsonb_build_object('slug',b.slug,'name',title,'description',description,'symbol',symbol,'goal',goal,
 'progress',least(goal,coalesce((p->>metric)::int,0)),'earned',a.awarded_at,'new',a.awarded_at is not null and a.seen_at is null,'historical',a.historical)
 order by a.awarded_at nulls last,b.metric,goal),'[]') from ob_engagement.badges b cross join stats
 left join ob_engagement.awards a on a.slug=b.slug and a.user_id=auth.uid()
 where (enabled or a.slug is not null) and (not hidden or a.slug is not null)
$$;
create function public.ob_seen_badge(p_slug text) returns void language sql security definer set search_path='' as $$
 update ob_engagement.awards set seen_at=coalesce(seen_at,now()) where user_id=auth.uid() and slug=p_slug
$$;
create function public.ob_public_badges(p_username text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('username',p.username,'badges',(select coalesce(jsonb_agg(jsonb_build_object('slug',b.slug,'name',b.title,
 'symbol',b.symbol,'description',b.description) order by awarded_at),'[]') from ob_engagement.awards a join ob_engagement.badges b using(slug)
 where a.user_id=p.id)) from public.profiles p where p.username=p_username
$$;
create function public.ob_visit() returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); today date:=(now() at time zone 'Europe/London')::date;
begin
 if who is null or not exists(select from public.profiles where id=who) then return; end if;
 perform pg_advisory_xact_lock(hashtextextended(who::text,6281));
 insert into ob_engagement.activity_days(user_id,day,last_seen,visits) values(who,today,now(),1)
 on conflict(user_id,day) do update set visits=activity_days.visits+case when activity_days.last_seen < now()-interval '30 minutes' then 1 else 0 end,
 last_seen=now() where activity_days.last_seen < now()-interval '1 minute';
end $$;
create function ob_engagement.refresh_awards() returns void language plpgsql set search_path='' as $$
begin
 perform ob_engagement.award(p.id,false) from public.profiles p;
end $$;
select ob_engagement.award(p.id,true) from public.profiles p;
revoke all on all functions in schema ob_engagement from public,anon,authenticated;
revoke all on function public.ob_my_badges(),public.ob_seen_badge(text),public.ob_visit() from public,anon;
grant execute on function public.ob_my_badges(),public.ob_seen_badge(text),public.ob_visit() to authenticated;
revoke all on function public.ob_public_badges(text) from public;
grant execute on function public.ob_public_badges(text) to anon,authenticated;
select cron.schedule('onlybins-award-badges','*/5 * * * *','select ob_engagement.refresh_awards()');
