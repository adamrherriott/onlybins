GRANT SELECT, INSERT ON public.votes TO authenticated;
GRANT ALL ON public.votes TO service_role;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own decisions" ON public.votes FOR SELECT TO authenticated USING (voter_id = auth.uid());
CREATE POLICY "Vote as yourself on approved bins" ON public.votes FOR INSERT TO authenticated WITH CHECK (voter_id = auth.uid() AND EXISTS (SELECT 1 FROM public.bins WHERE id = bin_id AND moderation_status = 'approved'));
CREATE OR REPLACE FUNCTION public.guard_vote() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL OR NEW.voter_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'You can only vote as yourself.' USING ERRCODE = '42501'; END IF;
 PERFORM 1 FROM public.bins WHERE id = NEW.bin_id AND moderation_status = 'approved' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'This bin is no longer available for voting.' USING ERRCODE = '42501'; END IF;
 NEW.created_at := now();
 RETURN NEW;
END $$;
CREATE TRIGGER guard_vote BEFORE INSERT ON public.votes FOR EACH ROW EXECUTE FUNCTION public.guard_vote();
REVOKE ALL ON FUNCTION public.guard_vote() FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.discover_unvoted() RETURNS SETOF public.bins LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 SELECT b.* FROM public.bins b
 WHERE auth.uid() IS NOT NULL AND b.moderation_status = 'approved'
 AND NOT EXISTS (SELECT 1 FROM public.votes v WHERE v.bin_id = b.id AND v.voter_id = auth.uid())
 ORDER BY b.created_at DESC, b.id DESC LIMIT 40
$$;
REVOKE ALL ON FUNCTION public.discover_unvoted() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.discover_unvoted() TO authenticated;