ALTER FUNCTION public.guard_vote() SECURITY DEFINER;
REVOKE ALL ON public.votes FROM anon, authenticated;
GRANT SELECT, INSERT ON public.votes TO authenticated;
GRANT ALL ON public.votes TO service_role;
DO $$
DECLARE actor uuid; target uuid; spoof uuid := gen_random_uuid();
BEGIN
 SELECT b.owner_id, b.id INTO actor, target FROM public.bins b WHERE b.moderation_status='approved' AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.bin_id=b.id AND v.voter_id=b.owner_id) LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'An unvoted approved bin is needed for voting security checks.'; END IF;
 BEGIN
  PERFORM set_config('request.jwt.claim.sub', actor::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub',actor,'role','authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.votes(bin_id,voter_id,decision) VALUES(target,actor,'love');
  IF NOT EXISTS (SELECT 1 FROM public.votes WHERE bin_id=target AND voter_id=actor AND decision='love') THEN RAISE EXCEPTION 'Saved self-vote could not be read.'; END IF;
  IF EXISTS (SELECT 1 FROM public.discover_unvoted() WHERE id=target) THEN RAISE EXCEPTION 'Voted bin remained in Discover.'; END IF;
  BEGIN
   INSERT INTO public.votes(bin_id,voter_id,decision) VALUES(target,actor,'pass');
   RAISE EXCEPTION 'Duplicate vote was accepted.';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
   INSERT INTO public.votes(bin_id,voter_id,decision) VALUES(target,spoof,'love');
   RAISE EXCEPTION 'Spoofed voter was accepted.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
   INSERT INTO public.votes(bin_id,voter_id,decision) VALUES(spoof,actor,'love');
   RAISE EXCEPTION 'Non-approved bin was accepted.';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF has_table_privilege('anon','public.votes','INSERT') THEN RAISE EXCEPTION 'Anonymous vote insert privilege found.'; END IF;
  IF has_table_privilege('authenticated','public.votes','UPDATE') OR has_table_privilege('authenticated','public.votes','DELETE') THEN RAISE EXCEPTION 'Votes can be edited or deleted.'; END IF;
  RESET ROLE;
  RAISE EXCEPTION 'voting_checks_rollback' USING ERRCODE='P0002';
 EXCEPTION WHEN no_data_found THEN
  IF SQLERRM <> 'voting_checks_rollback' THEN RAISE; END IF;
  RAISE NOTICE 'PASS: self-voting, saved readback, queue exclusion, duplicate, spoof, approval, anonymous and immutability checks. Test writes rolled back.';
 END;
END $$;