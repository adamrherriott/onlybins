do $fix$
declare definition text:=pg_get_functiondef('ob_engagement.scheduled_events()'::regprocedure);
begin
 definition:=replace(definition,'week date:=','week_start date:=');
 definition:=replace(definition,'a.week=week-7','a.week=week_start-7');
 definition:=replace(definition,'(week::timestamp','(week_start::timestamp');
 definition:=replace(definition,'(week+7)','(week_start+7)');
 definition:=replace(definition,'>=week::timestamp','>=week_start::timestamp');
 definition:=replace(definition,'||week||','||week_start||');
 definition:=replace(definition,'||week,','||week_start,');
 execute definition;
end $fix$;
