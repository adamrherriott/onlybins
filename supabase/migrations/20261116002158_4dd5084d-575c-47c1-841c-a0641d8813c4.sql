ALTER FUNCTION public.binboard_loves(text) SECURITY INVOKER;
REVOKE ALL ON FUNCTION public.binboard_loves(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.binboard_loves(text) TO service_role;