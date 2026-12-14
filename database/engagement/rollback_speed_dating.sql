-- Disable the release transactionally. Preserve all date records and historical awards.
select cron.alter_job(jobid,active:=false) from cron.job where jobname='onlybins-date-week';
revoke execute on function public.ob_date_session(uuid,uuid),public.ob_date_set_allowance(int),public.ob_date_admin(text,text,int),public.ob_date_board(text) from anon,authenticated;
do $restore$ declare r record; begin
 for r in select value from ob_engagement.date_release_backup where value like 'CREATE OR REPLACE FUNCTION%' loop execute r.value; end loop;
 update ob_engagement.badges set enabled=false where slug like 'date-%';
 update ob_engagement.badges b set enabled=(v.value::jsonb->>'enabled')::boolean from ob_engagement.date_release_backup v where v.key='badge/'||b.slug;
 update ob_engagement.categories c set label=v.value::jsonb->>'label',description=v.value::jsonb->>'description' from ob_engagement.date_release_backup v where v.key='category/'||c.key;
end $restore$;
update ob_engagement.events set expires_at=least(expires_at,now()) where processed_at is null and (event_key like 'date-invite/%' or event_key like 'eligible/%' or event_key like 'badge/date-%');
grant execute on function public.ob_battle_current() to anon,authenticated;
grant execute on function public.ob_battle_vote(uuid,uuid),public.ob_battle_manage(text,uuid,uuid,uuid,timestamptz,timestamptz,text) to authenticated;
select cron.alter_job(jobid,active:=true) from cron.job where jobname='onlybins-battle-transition';
