-- Apply after 016_bin_type.sql in the isolated test database first.
begin;
insert into ob_engagement.badges(slug,title,metric,goal,description,symbol,hidden)
values ('fussy-flirt','The Fussy Flirt','passes',50,'Pass on 50 bins in Discover.','fussy-flirt',false)
on conflict(slug) do nothing;

-- Backfill only this badge, without generating notifications for historic votes.
-- Existing award triggers handle future awards, and retain earned awards.
insert into ob_engagement.awards(user_id,slug,historical,seen_at)
select p.id,'fussy-flirt',true,now()
from public.profiles p
join public.votes v on v.voter_id=p.id
where v.decision='pass'
group by p.id
having count(*)>=50
on conflict do nothing;
commit;
