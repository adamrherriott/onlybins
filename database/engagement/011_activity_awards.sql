-- Capture a threshold at the action itself, even if a bin is later removed.
create function ob_engagement.action_awards() returns trigger language plpgsql security definer set search_path='' as $$
begin
 case tg_table_name
 when 'votes' then
  perform ob_engagement.award(new.voter_id,false);
  if new.decision='love' then perform ob_engagement.award(b.owner_id,false) from public.bins b where b.id=new.bin_id and b.owner_id<>new.voter_id;end if;
 when 'bins' then
  if new.moderation_status='approved' then perform ob_engagement.award(new.owner_id,false);end if;
 when 'ballots' then perform ob_engagement.award(new.voter_id,false);
 when 'activity_days' then perform ob_engagement.award(new.user_id,false);
 end case;
 return null;
end $$;
revoke all on function ob_engagement.action_awards() from public,anon,authenticated;
create trigger ob_earn_on_discover after insert on public.votes for each row execute function ob_engagement.action_awards();
create trigger ob_earn_on_approval after update of moderation_status on public.bins for each row when (new.moderation_status='approved' and old.moderation_status is distinct from new.moderation_status) execute function ob_engagement.action_awards();
create trigger ob_earn_on_battle after insert on ob_engagement.ballots for each row execute function ob_engagement.action_awards();
create trigger ob_earn_on_visit after insert on ob_engagement.activity_days for each row execute function ob_engagement.action_awards();
