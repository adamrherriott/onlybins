-- Administrator only. Read-only aggregate inputs for the existing weekly report.
-- A receipt is one URL in a batch. Repeated attempts can include the same URL.
with bounds as (
  select (now() at time zone 'UTC')::date as today
), windows as (
  select today - n as starts, today as ends, n from bounds cross join (values (7),(28)) w(n)
), reports as (
  select w.*, coalesce((
    select jsonb_object_agg(r.outcome, to_jsonb(r) - 'outcome')
    from (
      select d.outcome, sum(batches) as batches, sum(urls) as url_attempts,
        sum(settled) as matched_revisions, sum(urls - settled) as superseded
      from onlybins_seo_private.indexnow_daily d where d.day >= w.starts and d.day < w.ends
      group by d.outcome
    ) r
  ), '{}'::jsonb) as outcomes
  from windows w
), queue as (
  select count(*) filter (where next_attempt_at <= now()) as due,
    count(*) filter (where not isfinite(next_attempt_at)) as paused,
    count(*) filter (where next_attempt_at > now() and isfinite(next_attempt_at)) as waiting,
    count(*) filter (where attempts > 0 and isfinite(next_attempt_at)) as retrying,
    min(queued_at) filter (where isfinite(next_attempt_at)) as oldest_active,
    min(next_attempt_at) filter (where isfinite(next_attempt_at)) as next_attempt
  from onlybins_seo_private.indexnow_outbox
), last_seen as (
  select max(last_at) as last_recorded_result,
    max(last_at) filter (where outcome in ('200','202')) as last_receipt,
    max(last_at) filter (where outcome not in ('200','202')) as last_failure
  from onlybins_seo_private.indexnow_daily
)
select now() as measured_at, q.*, l.*,
  (select jsonb_agg(to_jsonb(r) order by n) from reports r) as full_utc_days,
  (select count(*) from public.bins where moderation_status = 'approved') as approved_now,
  (select count(*) from public.bins where moderation_status = 'approved'
    and (image_width is null or image_height is null)) as missing_dimensions
from queue q cross join last_seen l;
