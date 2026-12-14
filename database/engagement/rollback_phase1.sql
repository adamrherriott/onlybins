-- Removes Phase 1 data. Export awards, ballots and consent records before approving any real rollback.
-- Run after restoring the application version that precedes Phase 1. This script is deliberately not scheduled.
select cron.unschedule(jobid) from cron.job where jobname in
 ('onlybins-battle-transition','onlybins-award-badges','onlybins-plan-notifications','onlybins-expire-engagement-logs');
drop trigger if exists ob_earn_on_discover on public.votes;
drop trigger if exists ob_earn_on_approval on public.bins;
drop trigger if exists ob_notify_love on public.votes;
drop trigger if exists ob_notify_approval on public.bins;
drop trigger if exists ob_battle_withdrawal on public.bins;
drop trigger if exists ob_manual_winner on onlybins_admin_private.winner_announcements;
drop function if exists public.ob_battle_current(),public.ob_battle_history(timestamptz),
 public.ob_battle_manage(text,uuid,uuid,uuid,timestamptz,timestamptz,text),public.ob_battle_vote(uuid,uuid),
 public.ob_bin_honours(uuid),public.ob_my_badges(),public.ob_seen_badge(text),public.ob_public_badges(text),
 public.ob_visit(),public.ob_preferences(),public.ob_save_preferences(text[],text,time,time,text,text,text),
 public.ob_delivery_subscription(uuid,boolean,uuid),public.ob_notice_open(uuid),public.ob_engagement_dashboard(),
 public.ob_engagement_control(text,text,boolean,int,int),public.ob_preview_my_push_status(),public.ob_preview_vapid(),public.ob_preview_push_public_key();
drop schema ob_engagement cascade;
