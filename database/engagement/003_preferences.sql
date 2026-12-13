create table ob_engagement.categories (
  key text primary key,label text not null,description text not null, enabled boolean not null default true
);
insert into ob_engagement.categories(key,label,description) values
('battles','Weekly Bin Battles','New matches and a reminder before voting closes.'),
('competitors','Your competing bins','Your bin is picked for a battle or takes the crown.'),
('own_bins','Your uploaded bins','Approval updates and loves on your bins.'),
('rankings','Leaderboards','Weekly winners, top-three places and overtakes.'),
('badges','Achievements','New badges and a single welcome summary for past awards.'),
('discovery','New bins','A nudge when there are approved bins you haven’t voted on.'),
('summary','Activity summaries','Your recent votes, battles and badges in one message.'),
('reminders','Inactivity reminders','A nudge after seven and thirty days away.');
create table ob_engagement.preferences (
  user_id uuid primary key references public.profiles on delete cascade, categories text[] not null default '{}',
  frequency text not null check(frequency in ('daily','weekly')), quiet_start time, quiet_end time,
  zone text not null, updated_at timestamptz not null default now(), check((quiet_start is null)=(quiet_end is null)),
  check(quiet_start is null or quiet_start<>quiet_end)
);
create table ob_engagement.consent_history (
 id bigint generated always as identity primary key,user_id uuid not null references public.profiles on delete cascade,
 happened_at timestamptz not null default now(), wording text not null, categories text[] not null, action text not null
);
create index consent_user_time on ob_engagement.consent_history(user_id,happened_at);
create function public.ob_preferences() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('options',(select jsonb_agg(to_jsonb(c)-'enabled' order by key) from ob_engagement.categories c),
 'settings',(select to_jsonb(p)-'user_id' from ob_engagement.preferences p where user_id=auth.uid()))
$$;
create function public.ob_save_preferences(p_categories text[],p_frequency text,p_start time,p_end time,p_zone text,p_action text,p_wording text)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); chosen text[];
begin
 if who is null or p_wording is distinct from 'phase1-push-v1' or p_action not in('all','custom','decline') or p_action is null
 or p_categories is null or array_position(p_categories,null) is not null
 or exists(select unnest(p_categories) except select key from ob_engagement.categories)
 or not exists(select from pg_timezone_names where name=p_zone)
 then raise exception 'Check your notification choices and try again.'; end if;
 select coalesce(array_agg(distinct c order by c),'{}') into chosen from unnest(p_categories)c;
 if (p_action='all' and cardinality(chosen)<>(select count(*) from ob_engagement.categories)) or (p_action='decline' and cardinality(chosen)>0)
 then raise exception 'Notification choices do not match your selection.'; end if;
 insert into ob_engagement.preferences values(who,chosen,p_frequency,p_start,p_end,p_zone,now())
 on conflict(user_id) do update set categories=excluded.categories,frequency=excluded.frequency,quiet_start=excluded.quiet_start,
 quiet_end=excluded.quiet_end,zone=excluded.zone,updated_at=now();
 insert into ob_engagement.consent_history(user_id,wording,categories,action) values(who,p_wording,chosen,p_action);
end $$;
revoke all on function public.ob_preferences(),public.ob_save_preferences(text[],text,time,time,text,text,text) from public,anon;
grant execute on function public.ob_preferences(),public.ob_save_preferences(text[],text,time,time,text,text,text) to authenticated;
