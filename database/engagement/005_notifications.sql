-- Optional delivery is off until a separate environment-specific activation.
create table ob_engagement.delivery_settings (
 singleton boolean primary key default true check(singleton), transport boolean not null default false,
 digest_hour int not null default 10 check(digest_hour between 0 and 23),
 closing_hours int not null default 8 check(closing_hours between 1 and 23),
 started_at timestamptz not null default now()
);
insert into ob_engagement.delivery_settings default values;
create table ob_engagement.events (
 id uuid primary key default gen_random_uuid(), recipient uuid not null references public.profiles on delete cascade,
 category text not null references ob_engagement.categories, event_key text not null, body text not null, path text not null,
 created_at timestamptz not null default now(), expires_at timestamptz not null, campaign uuid, processed_at timestamptz, opened_at timestamptz,
 unique(recipient,event_key)
);
create index on ob_engagement.events(created_at) where processed_at is null;
create unique index on ob_engagement.events(campaign) where campaign is not null;
create function ob_engagement.emit(who uuid,cat text,identity_key text,message text,destination text,expires timestamptz)
returns void language sql set search_path='' as $$
 insert into ob_engagement.events(recipient,category,event_key,body,path,expires_at)
 select p.user_id,cat,identity_key,message,destination,expires from ob_engagement.preferences p join ob_engagement.categories c on c.key=cat
 where p.user_id=who and cat=any(p.categories) and c.enabled and expires>now()
 on conflict(recipient,event_key) do nothing
$$;
create function ob_engagement.on_love() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.decision='love' then
 perform ob_engagement.emit(b.owner_id,'own_bins','love/'||new.id,
   case when mod(length(replace(new.id::text,'a','')),2)=0 then 'Someone’s got a crush on '||b.title||'.' else b.title||' just caught someone’s eye.' end,
   '/bin/'||b.id, now()+interval '1 day') from public.bins b where b.id=new.bin_id and b.moderation_status='approved' and b.owner_id<>new.voter_id;
 end if;return null;
end $$;
create trigger ob_notify_love after insert on public.votes for each row execute function ob_engagement.on_love();
create function ob_engagement.on_approval() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.moderation_status='approved' and old.moderation_status is distinct from new.moderation_status then
 perform ob_engagement.emit(new.owner_id,'own_bins','approved/'||new.id,'Your bin “'||new.title||'” has been approved.','/bin/'||new.id,now()+interval '3 days');
 end if;return null;
end $$;
create trigger ob_notify_approval after update of moderation_status on public.bins for each row execute function ob_engagement.on_approval();
create function ob_engagement.on_award() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not new.historical then perform ob_engagement.emit(new.user_id,'badges','badge/'||new.slug,
 'Look at you, you little bin legend. You unlocked '||b.title||'.','/my-onlybins?section=achievements#badge-'||b.slug,now()+interval '3 days')
 from ob_engagement.badges b where b.slug=new.slug;end if;return null;
end $$;
create trigger ob_notify_award after insert on ob_engagement.awards for each row execute function ob_engagement.on_award();

-- Snapshot the actual all-time Bin Lover score once per UK day. A change of tie position alone does not count.
create table ob_engagement.ranks(user_id uuid references public.profiles on delete cascade,day date,rank bigint, primary key(user_id,day));
create function ob_engagement.scheduled_events() returns void language plpgsql set search_path='' as $$
declare cfg ob_engagement.delivery_settings; p ob_engagement.preferences; b ob_engagement.battles;
 today date:=(now() at time zone 'Europe/London')::date; local_now timestamp; last_day date; w record; badge_count int;
 last_run timestamptz; week date:=date_trunc('week',now() at time zone 'UTC')::date; tally int; next_period text;
begin
 if not pg_try_advisory_xact_lock(726291351) then return;end if;
 select * into strict cfg from ob_engagement.delivery_settings;
 if not exists(select from ob_engagement.preferences where cardinality(categories)>0) then return;end if;
 select * into b from ob_engagement.battles where not cancelled and starts_at<=now() and ends_at>now() order by starts_at desc limit 1;
 if extract(hour from now() at time zone 'Europe/London')>=cfg.digest_hour and not exists(select from ob_engagement.ranks where day=today) then
 with scores as (select p.id,2*(select count(*) from public.bins where owner_id=p.id and moderation_status='approved')+
 (select count(*) from public.votes v join public.bins x on x.id=v.bin_id where v.voter_id=p.id and x.moderation_status='approved')+
 (select coalesce(sum(case when decision='love' then 1 else -1 end),0) from public.votes v join public.bins x on x.id=v.bin_id where x.owner_id=p.id and x.moderation_status='approved') score
 from public.profiles p)
 insert into ob_engagement.ranks select id,today,rank() over(order by score desc) from scores on conflict do nothing;
 end if;
 for p in select * from ob_engagement.preferences where cardinality(categories)>0 loop
 local_now:=now() at time zone p.zone;
 if b.id is not null then
 if exists(select from public.bins where owner_id=p.user_id and id in(b.left_bin,b.right_bin)) and 'competitors'=any(p.categories) then
 perform ob_engagement.emit(p.user_id,'competitors','selected/'||b.id,'Your bin’s got a date! See who it’s up against.','/#battle',b.ends_at);
 else perform ob_engagement.emit(p.user_id,'battles','open/'||b.id,'Two bins are fighting for your affection.','/#battle',b.ends_at);end if;
 if b.ends_at<=now()+make_interval(hours=>cfg.closing_hours) and not exists(select from ob_engagement.ballots where battle_id=b.id and voter_id=p.user_id) then
 perform ob_engagement.emit(p.user_id,'battles','closing/'||b.id,'Still playing hard to get? Voting closes soon.','/#battle',b.ends_at);end if;
 end if;
 for w in select x.id,x.title,c.id contest from ob_engagement.battles c join public.bins x on x.id in(c.left_bin,c.right_bin)
 where not c.cancelled and c.ends_at between greatest(cfg.started_at,now()-interval '1 day') and now() and x.moderation_status='approved' and x.owner_id=p.user_id
 and (select count(*)>0 and 2*count(*) filter(where bin_id=x.id)>=count(*) from ob_engagement.ballots where battle_id=c.id)
 loop perform ob_engagement.emit(p.user_id,'competitors','champion/'||w.contest||'/'||w.id,w.title||' is a Battle Champion. You’ve smashed it.','/bin/'||w.id,now()+interval '1 day');end loop;
 select count(*) into badge_count from ob_engagement.awards where user_id=p.user_id and historical;
 if badge_count>0 and now()<cfg.started_at+interval '30 days' then perform ob_engagement.emit(p.user_id,'badges','welcome',
 'You’ve already earned '||badge_count||' badges. Meet your collection.','/my-onlybins?section=achievements',cfg.started_at+interval '30 days');end if;
 if extract(hour from local_now)<cfg.digest_hour then continue;end if;
 for w in select a.*,x.title from onlybins_admin_private.weekly_winners a left join public.bins x on x.id=a.bin_id and x.moderation_status='approved'
 where a.week=week-7 and ((week::timestamp at time zone 'UTC')>=cfg.started_at) and (a.kind='binfluencer' or x.id is not null)
 and not exists(select from onlybins_admin_private.winner_announcements m where m.week=a.week and m.kind=a.kind)
 loop perform ob_engagement.emit(p.user_id,'rankings','weekly/'||w.week||'/'||w.kind,case w.kind when 'bin' then 'There’s a new hottie in town. Meet '||w.title||'.' else 'Meet this week’s most desirable Binfluencer.' end,
 case w.kind when 'bin' then '/bin/'||w.bin_id else '/binfluencers?period=weekly&sort=lover' end,(week+7)::timestamp at time zone 'UTC');end loop;
 for w in with scores as (select x.id,x.title,x.owner_id,rank() over(order by count(*) desc) place from public.votes v join public.bins x on x.id=v.bin_id
 where x.moderation_status='approved' and v.decision='love' and v.created_at>=week::timestamp at time zone 'UTC' group by x.id)
 select * from scores where place<=3 and owner_id=p.user_id loop
 perform ob_engagement.emit(p.user_id,'rankings','top3/'||week||'/'||w.id,'Things are getting serious. '||w.title||' is in the weekly top three.','/binboard?period=weekly',(week+7)::timestamp at time zone 'UTC');end loop;
 if exists(select from ob_engagement.ranks n join ob_engagement.ranks o using(user_id) where n.user_id=p.user_id and n.day=today and o.day=today-1 and n.rank>o.rank) then
 perform ob_engagement.emit(p.user_id,'rankings','overtaken/'||week,'You’ve got competition on the Binfluencer board.','/binfluencers?period=all&sort=lover',now()+interval '1 day');end if;
 if exists(select from public.bins x where x.moderation_status='approved' and x.updated_at>=greatest(cfg.started_at,now()-interval '1 day')
 and x.owner_id<>p.user_id and not exists(select from public.votes where bin_id=x.id and voter_id=p.user_id)) then
 perform ob_engagement.emit(p.user_id,'discovery','discover/'||local_now::date,'Fresh bins have arrived. Fancy a swipe?','/',now()+interval '1 day');end if;
 select greatest(max(day),(select (created_at at time zone 'Europe/London')::date from public.profiles where id=p.user_id)) into last_day from ob_engagement.activity_days where user_id=p.user_id;
 if today-last_day in(7,30) and last_day>= (cfg.started_at at time zone 'Europe/London')::date then
 perform ob_engagement.emit(p.user_id,'reminders','away/'||last_day||'/'||(today-last_day),case today-last_day when 7 then 'We thought we had something special…' else 'Hey stranger. Remember us?' end,'/',now()+interval '1 day');end if;
 if 'summary'=any(p.categories) and (p.frequency='daily' or extract(isodow from local_now)=1) then
 last_run:=(local_now::date - case p.frequency when 'weekly' then 7 else 1 end)::timestamp at time zone p.zone;
 select count(*) into tally from ob_engagement.ballots where voter_id=p.user_id and cast_at>=last_run and cast_at<local_now::date::timestamp at time zone p.zone;
 next_period:=p.frequency||'/'||local_now::date;
 perform ob_engagement.emit(p.user_id,'summary','digest/'||next_period,format('Your catch-up: %s Discover votes, %s battle votes and %s new badges.',
 (select count(*) from public.votes where voter_id=p.user_id and created_at>=last_run and created_at<local_now::date::timestamp at time zone p.zone),tally,
 (select count(*) from ob_engagement.awards where user_id=p.user_id and not historical and awarded_at>=last_run and awarded_at<local_now::date::timestamp at time zone p.zone)),
 '/my-onlybins?section=achievements',now()+interval '1 day');end if;
 end loop;
 delete from ob_engagement.ranks where day<today-8;
end $$;

create function ob_engagement.allowed(who uuid,cat text) returns boolean language sql stable set search_path='' as $$
 select exists(select from ob_engagement.preferences p join ob_engagement.categories c on c.key=cat
 where p.user_id=who and c.enabled and cat=any(p.categories) and
 (p.quiet_start is null or not (case when p.quiet_start<p.quiet_end then
 (now() at time zone p.zone)::time>=p.quiet_start and (now() at time zone p.zone)::time<p.quiet_end else
 (now() at time zone p.zone)::time>=p.quiet_start or (now() at time zone p.zone)::time<p.quiet_end end)))
$$;
create function ob_engagement.dispatch() returns void language plpgsql set search_path='' as $$
declare e ob_engagement.events; cid uuid; destination text;
begin
 if not(select transport from ob_engagement.delivery_settings) then return;end if;
 for e in select * from ob_engagement.events where processed_at is null and expires_at>now() and ob_engagement.allowed(recipient,category)
 order by created_at limit 100 for update skip locked loop
 if e.event_key like 'closing/%' and exists(select from ob_engagement.ballots where battle_id=split_part(e.event_key,'/',2)::uuid and voter_id=e.recipient) then
 update ob_engagement.events set processed_at=now() where id=e.id;continue;end if;
 if not exists(select from public.push_subscriptions where user_id=e.recipient) then
 update ob_engagement.events set processed_at=now() where id=e.id;continue;end if;
 destination:=split_part(e.path,'#',1)||case when position('?' in e.path)>0 then '&' else '?' end||'notice='||e.id||
 case when position('#' in e.path)>0 then '#'||split_part(e.path,'#',2) else '' end;
 insert into public.push_campaigns(title,body,path) values('OnlyBins',e.body,destination) returning id into cid;
 insert into public.push_campaign_devices(campaign_id,subscription_id) select cid,id from public.push_subscriptions where user_id=e.recipient;
 update ob_engagement.events set processed_at=now(),campaign=cid where id=e.id;
 end loop;
end $$;
create function ob_engagement.withdraw_choices() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update ob_engagement.events set expires_at=least(expires_at,now()) where recipient=new.user_id and not(category=any(new.categories)) and expires_at>now();
 return null;
end $$;
create trigger ob_withdraw_choices after update on ob_engagement.preferences for each row execute function ob_engagement.withdraw_choices();
create function public.ob_delivery_subscription(device uuid,admin_required boolean,p_campaign uuid)
returns table(endpoint text,p256dh text,auth text) language sql stable security definer set search_path='' as $$
 select s.endpoint,s.p256dh,s.auth from public.push_subscriptions s where s.id=device and (not admin_required or public.has_role(s.user_id,'admin'))
 and not exists(select from ob_engagement.events e where e.campaign=p_campaign and (
 e.recipient<>s.user_id or now()>=e.expires_at or not ob_engagement.allowed(e.recipient,e.category) or not(select transport from ob_engagement.delivery_settings)
 or (e.event_key like 'closing/%' and exists(select from ob_engagement.ballots where battle_id::text=split_part(e.event_key,'/',2) and voter_id=e.recipient))))
$$;
create function public.ob_notice_open(p_id uuid) returns void language sql security definer set search_path='' as $$
 update ob_engagement.events set opened_at=coalesce(opened_at,now()) where id=p_id and recipient=auth.uid() and campaign is not null
$$;
revoke all on function public.ob_delivery_subscription(uuid,boolean,uuid) from public,anon,authenticated;
grant execute on function public.ob_delivery_subscription(uuid,boolean,uuid) to service_role;
revoke all on function public.ob_notice_open(uuid) from public,anon;
grant execute on function public.ob_notice_open(uuid) to authenticated;
revoke all on all functions in schema ob_engagement from public,anon,authenticated;
select cron.schedule('onlybins-plan-notifications','*/15 * * * *','select ob_engagement.scheduled_events(); select ob_engagement.dispatch()');
