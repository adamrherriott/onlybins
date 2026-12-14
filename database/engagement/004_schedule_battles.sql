create extension if not exists pg_cron;
select cron.schedule('onlybins-battle-transition','0 * * * *','select ob_engagement.tick()');
select ob_engagement.tick();
