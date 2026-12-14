do $fix$
declare definition text:=pg_get_functiondef('public.ob_battle_manage(text,uuid,uuid,uuid,timestamptz,timestamptz,text)'::regprocedure);
begin
 definition:=replace(definition,'ob_engagement.card(b,true)','ob_engagement.card(listed,true)');
 definition:=replace(definition,'starts_at desc limit 60)b)','starts_at desc limit 60)listed)');
 execute definition;
end $fix$;
