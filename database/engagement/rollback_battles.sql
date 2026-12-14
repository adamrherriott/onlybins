-- Stage 1A only. After later stages are installed, use rollback_phase1.sql.
-- Destructive rollback for the battle feature. Export ballots and history first.
begin;
select cron.unschedule(jobid) from cron.job where jobname='onlybins-battle-transition';
drop trigger if exists ob_battle_withdrawal on public.bins;
drop function if exists public.ob_battle_current(), public.ob_battle_history(timestamptz),
  public.ob_battle_manage(text,uuid,uuid,uuid,timestamptz,timestamptz,text),
  public.ob_battle_vote(uuid,uuid), public.ob_bin_honours(uuid);
drop function ob_engagement.card(ob_engagement.battles,boolean), ob_engagement.tick(), ob_engagement.withdraw_bin(), ob_engagement.window_for(timestamptz,text);
drop table ob_engagement.battle_log, ob_engagement.ballots, ob_engagement.battles, ob_engagement.settings;
commit;
