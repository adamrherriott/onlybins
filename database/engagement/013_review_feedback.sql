-- Keep awards and progress intact while giving each achievement family one mark.
update ob_engagement.badges set symbol = case metric
  when 'uploads' then 'camera' when 'wins' then 'trophy' when 'single_loves' then 'catch'
end where metric in ('uploads','wins','single_loves');

create or replace function public.ob_public_badges(p_username text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('username',p.username,'badges',(select coalesce(jsonb_agg(jsonb_build_object('slug',b.slug,'name',b.title,
 'goal',b.goal,'symbol',b.symbol,'description',b.description) order by awarded_at),'[]') from ob_engagement.awards a join ob_engagement.badges b using(slug)
 where a.user_id=p.id)) from public.profiles p where p.username=p_username
$$;

create or replace function public.ob_save_preferences(p_categories text[],p_frequency text,p_start time,p_end time,p_zone text,p_action text,p_wording text)
returns void language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); chosen text[];
begin
 if who is null or (p_wording is null or p_wording not in ('phase1-push-v1','phase1-push-v2')) or p_action not in('all','custom','decline') or p_action is null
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

-- Keep previously delivered /#battle links usable via the Discover redirect.
do $migration$
declare definition text := pg_get_functiondef('ob_engagement.scheduled_events()'::regprocedure);
begin
  execute replace(definition, '''/#battle''', '''/battles''');
end $migration$;
