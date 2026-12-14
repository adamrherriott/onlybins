-- Rename the profile alias so it never shadows the preferences record in PL/pgSQL.
do $fix$
declare definition text:=pg_get_functiondef('ob_engagement.scheduled_events()'::regprocedure);
begin
  definition:=replace(definition,'select p.id,2*','select person.id,2*');
  definition:=replace(definition,'=p.id','=person.id');
  definition:=replace(definition,'from public.profiles p)','from public.profiles person)');
  execute definition;
end $fix$;
-- A manual weekly announcement can follow an automated one. Keep eligible unsent recipients
-- while suppressing devices that already received (or may have received) the same winner.
create function ob_engagement.match_manual_winner() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.push_campaign_devices m set state='skipped' where m.campaign_id=new.campaign_id and m.state='pending'
 and exists(select from ob_engagement.events e join public.push_campaign_devices d on d.campaign_id=e.campaign
 where e.event_key='weekly/'||new.week||'/'||new.kind and d.subscription_id=m.subscription_id and d.state in('accepted','sending','uncertain'));
 update public.push_campaign_devices d set state='skipped' from ob_engagement.events e where d.campaign_id=e.campaign and d.state='pending'
 and e.event_key='weekly/'||new.week||'/'||new.kind;
 update ob_engagement.events set expires_at=least(now(),expires_at) where event_key='weekly/'||new.week||'/'||new.kind;
 return null;
end $$;
revoke all on function ob_engagement.match_manual_winner() from public,anon,authenticated;
create trigger ob_manual_winner after insert on onlybins_admin_private.winner_announcements for each row execute function ob_engagement.match_manual_winner();
