-- Keep existing administrator checks and directory rules; add missing task-photo fields.
do $patch$
declare
  src text;
  needle text := $$'workflow',j->'workflow','ownerUid',p_uid$$;
  replacement text := $$'workflow',j->'workflow','ownerUid',p_uid,'owner',j->>'owner','note',j->>'note','completedAt',j->>'completedAt','taskPhotos',coalesce(j->'taskPhotos','[]'::jsonb),'taskPhotosVersion',j->'taskPhotosVersion'$$;
begin
  src:=pg_get_functiondef('public.planner_survey_data(text,uuid,text)'::regprocedure);
  if position('taskPhotosVersion' in src)>0 then return; end if;
  if position(needle in src)=0 then raise exception 'Unexpected function body; no change applied'; end if;
  execute replace(src,needle,replacement);
end $patch$;
notify pgrst,'reload schema';

