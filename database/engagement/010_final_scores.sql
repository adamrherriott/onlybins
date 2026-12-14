-- Retain only anonymous totals after close so account deletion cannot rewrite a published winner.
create table ob_engagement.final_scores (
 battle_id uuid primary key references ob_engagement.battles on delete cascade,
 left_total bigint not null, right_total bigint not null
);
create function ob_engagement.freeze_score(target uuid) returns void language sql set search_path='' as $$
 insert into ob_engagement.final_scores
 select b.id,count(v.voter_id) filter(where v.bin_id=b.left_bin), count(v.voter_id) filter(where v.bin_id=b.right_bin)
 from ob_engagement.battles b left join ob_engagement.ballots v on v.battle_id=b.id
 where b.id=target and b.ends_at<=now() and not b.cancelled group by b.id
 on conflict(battle_id) do nothing
$$;
create function ob_engagement.before_ballot_removal() returns trigger language plpgsql security definer set search_path='' as $$
begin perform ob_engagement.freeze_score(old.battle_id);return old;end $$;
create trigger ob_save_closed_totals before delete on ob_engagement.ballots for each row execute function ob_engagement.before_ballot_removal();
create function ob_engagement.score(target uuid,side uuid) returns bigint language sql stable set search_path='' as $$
 select coalesce((select case side when b.left_bin then s.left_total when b.right_bin then s.right_total end
 from ob_engagement.final_scores s join ob_engagement.battles b on b.id=s.battle_id where s.battle_id=target),
 (select count(*) from ob_engagement.ballots where battle_id=target and bin_id=side))
$$;
create function ob_engagement.is_winner(b ob_engagement.battles,side uuid) returns boolean language sql stable set search_path='' as $$
 select b.ends_at<=now() and not b.cancelled and side in(b.left_bin,b.right_bin) and n>0 and n>=other from
 (select ob_engagement.score(b.id,side) n,ob_engagement.score(b.id,case side when b.left_bin then b.right_bin else b.left_bin end) other) scores
$$;
create or replace function public.ob_bin_honours(p_bin uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('battles',(select count(*) from ob_engagement.battles b where p_bin in(left_bin,right_bin) and ob_engagement.is_winner(b,p_bin)),
 'weekly',(select count(*) from onlybins_admin_private.weekly_winners where kind='bin' and bin_id=p_bin))
 where exists(select from public.bins where id=p_bin and moderation_status='approved')
$$;
do $fix$
declare definition text;
begin
 definition:=pg_get_functiondef('ob_engagement.card(ob_engagement.battles,boolean)'::regprocedure);
 execute replace(definition,'(select count(*) from ob_engagement.ballots v where v.battle_id=b.id and v.bin_id=side.id)','ob_engagement.score(b.id,side.id)');
 definition:=pg_get_functiondef('ob_engagement.progress(uuid)'::regprocedure);
 definition:=regexp_replace(definition,'battle_scores as\(select b.id,b.left_bin,.*?group by b.id\)',
   'battle_scores as(select b.id,b.left_bin,b.right_bin,ob_engagement.score(b.id,b.left_bin) l,ob_engagement.score(b.id,b.right_bin) r from ob_engagement.battles b where not cancelled and ends_at<=now() and exists(select from owned where id in(b.left_bin,b.right_bin)))','s');
 execute replace(replace(definition,'(l>=r and','(l>0 and l>=r and'),'(r>=l and','(r>0 and r>=l and');
 definition:=pg_get_functiondef('ob_engagement.scheduled_events()'::regprocedure);
 execute replace(definition,'(select count(*)>0 and 2*count(*) filter(where bin_id=x.id)>=count(*) from ob_engagement.ballots where battle_id=c.id)','ob_engagement.is_winner(c,x.id)');
end $fix$;
revoke all on all functions in schema ob_engagement from public,anon,authenticated;
select cron.schedule('onlybins-battle-transition','0 * * * *',
 $job$select ob_engagement.freeze_score(b.id) from ob_engagement.battles b where not cancelled and ends_at<=now() and not exists(select from ob_engagement.final_scores s where s.battle_id=b.id);select ob_engagement.tick()$job$);
