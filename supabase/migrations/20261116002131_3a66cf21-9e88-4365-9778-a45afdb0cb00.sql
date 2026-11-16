CREATE OR REPLACE FUNCTION public.binboard_loves(_period text DEFAULT 'weekly')
RETURNS TABLE(bin_id uuid, title text, city text, country text, image_path text, love_count bigint, rank bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE start_at timestamptz; end_at timestamptz;
BEGIN
 IF _period NOT IN ('weekly','monthly','yearly','all') THEN RAISE EXCEPTION 'Invalid Binboard period.' USING ERRCODE='22023'; END IF;
 IF _period <> 'all' THEN
  start_at := date_trunc(CASE _period WHEN 'weekly' THEN 'week' WHEN 'monthly' THEN 'month' ELSE 'year' END, now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
  end_at := (start_at AT TIME ZONE 'UTC' + CASE _period WHEN 'weekly' THEN interval '1 week' WHEN 'monthly' THEN interval '1 month' ELSE interval '1 year' END) AT TIME ZONE 'UTC';
 END IF;
 RETURN QUERY
 WITH totals AS (
  SELECT b.id, b.title, b.city, b.country, b.image_path, count(*) AS loves
  FROM public.bins b JOIN public.votes v ON v.bin_id=b.id
  WHERE b.moderation_status='approved' AND v.decision='love'
   AND v.created_at <= now()
   AND (_period='all' OR (v.created_at >= start_at AND v.created_at < end_at))
  GROUP BY b.id
 )
 SELECT t.id,t.title,t.city,t.country,t.image_path,t.loves,
  row_number() OVER (ORDER BY t.loves DESC,t.id ASC)
 FROM totals t ORDER BY t.loves DESC,t.id ASC LIMIT 100;
END $$;
REVOKE ALL ON FUNCTION public.binboard_loves(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.binboard_loves(text) TO anon, authenticated;
CREATE INDEX IF NOT EXISTS votes_love_period_idx ON public.votes (created_at, bin_id) WHERE decision='love';