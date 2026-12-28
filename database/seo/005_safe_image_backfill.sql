begin;
CREATE OR REPLACE FUNCTION onlybins_seo_private.fill_dimensions(p_id uuid, p_path text, p_updated_at timestamp with time zone, p_width integer, p_height integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  saved public.bins%rowtype;
  previous text := coalesce(current_setting('onlybins.moderating', true),'');
  matched boolean;
begin
  if p_width is null or p_height is null or
     p_width not between 1 and 16384 or p_height not between 1 and 16384 then
    raise exception 'Invalid photo dimensions';
  end if;
  perform set_config('onlybins.moderating','on',true);
  update public.bins as b set image_width = p_width, image_height = p_height
    where b.id = p_id and b.image_path = p_path and b.updated_at = p_updated_at
      and b.moderation_status = 'approved'
      and b.image_width is null and b.image_height is null
    returning b.* into saved;
  matched := found;
  perform set_config('onlybins.moderating',previous,true);
  if not matched then return false; end if;
  if saved.moderation_status is distinct from 'approved' or
     saved.image_path is distinct from p_path or
     saved.image_width is distinct from p_width or saved.image_height is distinct from p_height then
    raise exception 'Unexpected change during photo maintenance';
  end if;
  return true;
end;
$function$;
revoke all on function onlybins_seo_private.fill_dimensions(uuid,text,timestamptz,integer,integer)
  from public, anon, authenticated, service_role;
commit;
