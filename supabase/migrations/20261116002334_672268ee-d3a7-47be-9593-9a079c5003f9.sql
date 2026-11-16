DO $$
DECLARE actor uuid; a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); d uuid:=gen_random_uuid(); e uuid:=gen_random_uuid(); week_start timestamptz:=date_trunc('week',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
BEGIN
 SELECT id INTO actor FROM public.profiles LIMIT 1;
 IF actor IS NULL THEN RAISE EXCEPTION 'A profile is required for rollback-only tests'; END IF;
 BEGIN
  PERFORM set_config('onlybins.moderating','on',true);
  INSERT INTO public.bins(id,owner_id,title,city,country,category,image_path,moderation_status,created_at) VALUES
   (a,actor,'Ranking test A','Test','Test','recycling','test/a','approved','2020-01-01'),
   (b,actor,'Ranking test B','Test','Test','recycling','test/b','approved','2020-01-01'),
   (c,actor,'Pass-only test','Test','Test','recycling','test/c','approved',now()),
   (d,actor,'Prior-period test','Test','Test','recycling','test/d','approved',now()),
   (e,actor,'Hidden test','Test','Test','recycling','test/e','approved',now());
  PERFORM set_config('request.jwt.claim.sub',actor::text,true);
  INSERT INTO public.votes(bin_id,voter_id,decision) VALUES(a,actor,'love'),(b,actor,'love'),(c,actor,'pass'),(d,actor,'love'),(e,actor,'love');
  UPDATE public.votes SET created_at=week_start WHERE bin_id IN(a,b);
  UPDATE public.votes SET created_at=week_start-interval '1 microsecond' WHERE bin_id=d;
  UPDATE public.bins SET moderation_status='hidden' WHERE id=e;
  IF (SELECT love_count FROM public.binboard_loves('weekly') WHERE bin_id=a) IS DISTINCT FROM 1::bigint THEN RAISE EXCEPTION 'First Love or vote-date boundary failed'; END IF;
  IF EXISTS(SELECT 1 FROM public.binboard_loves('all') WHERE bin_id IN(c,e)) THEN RAISE EXCEPTION 'Pass-only or hidden bin included'; END IF;
  IF EXISTS(SELECT 1 FROM public.binboard_loves('weekly') WHERE bin_id=d) THEN RAISE EXCEPTION 'Prior-period vote included'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.binboard_loves('all') WHERE bin_id=d AND love_count=1) THEN RAISE EXCEPTION 'All-time scoring failed'; END IF;
  IF ((SELECT rank FROM public.binboard_loves('weekly') WHERE bin_id=a) < (SELECT rank FROM public.binboard_loves('weekly') WHERE bin_id=b)) IS DISTINCT FROM (a<b) THEN RAISE EXCEPTION 'Deterministic tie failed'; END IF;
  UPDATE public.votes SET created_at=(date_trunc('month',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')-interval '1 microsecond' WHERE bin_id=d;
  IF EXISTS(SELECT 1 FROM public.binboard_loves('monthly') WHERE bin_id=d) THEN RAISE EXCEPTION 'Monthly boundary failed'; END IF;
  UPDATE public.votes SET created_at=(date_trunc('year',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC')-interval '1 microsecond' WHERE bin_id=d;
  IF EXISTS(SELECT 1 FROM public.binboard_loves('yearly') WHERE bin_id=d) THEN RAISE EXCEPTION 'Yearly boundary failed'; END IF;
  IF has_table_privilege('anon','public.votes','SELECT') OR has_function_privilege('anon','public.binboard_loves(text)','EXECUTE') THEN RAISE EXCEPTION 'Private vote access exposed'; END IF;
  RAISE EXCEPTION 'binboard_test_rollback' USING ERRCODE='P0002';
 EXCEPTION WHEN no_data_found THEN
  IF SQLERRM <> 'binboard_test_rollback' THEN RAISE; END IF;
  RAISE NOTICE 'PASS: Love scoring, self-vote eligibility, Pass zero, vote dates, UTC boundaries, deterministic ties, approval filtering and privacy. All test writes rolled back.';
 END;
END $$;