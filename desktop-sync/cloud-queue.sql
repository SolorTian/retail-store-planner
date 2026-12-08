begin;
create table if not exists planner_private.desktop_control189(
 singleton boolean primary key default true check(singleton), enabled boolean not null default false,
 device_id uuid, last_seen timestamptz, updated_by uuid, updated_at timestamptz not null default now()
);
insert into planner_private.desktop_control189(singleton) values(true) on conflict do nothing;
create table if not exists planner_private.desktop_jobs189(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.planner_members(id),
 account text not null, fingerprint text not null, period text not null check(period ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
 request_key text not null, requested_by uuid not null, requested_at timestamptz not null default now(),
 status text not null default 'queued' check(status in ('queued','running','done','failed')),
 device_id uuid, token uuid, lease_until timestamptz, attempts integer not null default 0,
 progress text, finished_at timestamptz, error text, receipt jsonb,
 unique(owner_id,request_key)
);
alter table planner_private.desktop_control189 enable row level security;
alter table planner_private.desktop_jobs189 enable row level security;
revoke all on planner_private.desktop_control189,planner_private.desktop_jobs189 from public,anon,authenticated;

create or replace function public.planner_desktop189(action text,payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare ctl planner_private.desktop_control189%rowtype;j planner_private.desktop_jobs189%rowtype;
 d date:=timezone('Asia/Taipei',now())::date;slot integer;per text;target uuid;v_request_key text;
 device uuid;lease uuid;job_id uuid;binding record;v_receipt jsonb;docs jsonb;item jsonb;created integer:=0;
begin
 if not coalesce(planner_private.active_user(),false) then raise exception 'Active member required' using errcode='42501';end if;
 select * into ctl from planner_private.desktop_control189 where singleton;
 if action='status' then
  return jsonb_build_object('enabled',ctl.enabled,'online',coalesce(ctl.last_seen>now()-interval '90 seconds',false),'lastSeen',ctl.last_seen,
   'jobs',coalesce((select jsonb_agg(to_jsonb(x)) from (
    select q.id,q.owner_id as owner,q.account,q.period,q.status,q.progress,q.requested_at as "requestedAt",q.finished_at as "finishedAt",q.error,q.receipt
    from planner_private.desktop_jobs189 q where (planner_private.is_admin() or q.owner_id=auth.uid())
    order by q.requested_at desc limit 60) x),'[]'::jsonb));
 end if;
 if action='enable' then
  if not coalesce(planner_private.is_admin(),false) then raise exception 'Administrator required' using errcode='42501';end if;
  if jsonb_typeof(payload->'enabled') is distinct from 'boolean' then raise exception 'Enabled flag required';end if;
  update planner_private.desktop_control189 set enabled=(payload->>'enabled')::boolean,updated_by=auth.uid(),updated_at=now() where singleton;
  return jsonb_build_object('enabled',(payload->>'enabled')::boolean);
 end if;
 if action in ('enqueue','daily') then
  if not ctl.enabled then raise exception 'Desktop sync is not enabled';end if;
  if action='daily' then
   slot:=planner_private.daily_window79(now());
   if slot=0 then return jsonb_build_object('created',0);end if;
   per:=to_char(d,'YYYY-MM');v_request_key:='daily:'||d::text||':'||slot::text;
  else
   per:=coalesce(payload->>'period',to_char(d,'YYYY-MM'));
   if per !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' or per>to_char(d,'YYYY-MM') then raise exception 'Invalid month';end if;
   v_request_key:='manual:'||(payload->>'requestId')::uuid::text;
   if v_request_key is null then raise exception 'Request ID required';end if;
   target:=coalesce((payload->>'owner')::uuid,auth.uid());
   if (target<>auth.uid() or coalesce((payload->>'all')::boolean,false)) and not coalesce(planner_private.is_admin(),false) then raise exception 'Owner mismatch' using errcode='42501';end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('desktop189:'||v_request_key,0));
  insert into planner_private.desktop_jobs189(owner_id,account,fingerprint,period,request_key,requested_by)
   select c.owner_id,c.account_label,md5(c.envelope),per,v_request_key,auth.uid()
   from public.planner_credentials c join public.planner_members m on m.id=c.owner_id
   join auth.users u on u.id=m.id
   where m.active and c.data->>'verified'='true' and u.email_confirmed_at is not null
    and c.account_label ~ '^[0-9]{4,12}@ttl[.]com$'
    and (action='daily' or coalesce((payload->>'all')::boolean,false) or c.owner_id=target)
   on conflict on constraint desktop_jobs189_owner_id_request_key_key do nothing;
  get diagnostics created=row_count;
  return jsonb_build_object('created',created,'jobs',coalesce((select jsonb_agg(jsonb_build_object('id',id,'owner',owner_id,'account',account,'period',period,'status',status)) from planner_private.desktop_jobs189 where request_key=v_request_key and (action='daily' or planner_private.is_admin() or owner_id=auth.uid())),'[]'::jsonb));
 end if;
 if not coalesce(planner_private.is_admin(),false) then raise exception 'Administrator required' using errcode='42501';end if;
 device:=(payload->>'device')::uuid;
 if device is null then raise exception 'Device ID required';end if;
 if action='heartbeat' then
  -- One selected computer owns the queue. Takeover is an explicit administrator action.
  if ctl.device_id is not null and ctl.device_id<>device and ctl.last_seen>now()-interval '90 seconds' then raise exception 'Another sync computer is online';end if;
  update planner_private.desktop_control189 set device_id=device,last_seen=now() where singleton;
  return jsonb_build_object('enabled',ctl.enabled,'device',device);
 end if;
 if not ctl.enabled or ctl.device_id is distinct from device or ctl.last_seen<now()-interval '90 seconds' then raise exception 'Sync computer is offline or disabled';end if;
 if action='claim' then
  update planner_private.desktop_jobs189 set status='failed',error='同步電腦中斷，請重新建立更新工作',finished_at=now()
   where status='running' and lease_until<=now() and attempts>=3;
  select * into j from planner_private.desktop_jobs189
   where attempts<3 and (status='queued' or (status='running' and lease_until<=now())) order by (request_key like 'manual:%') desc,requested_at,id for update skip locked limit 1;
  if not found then return jsonb_build_object('job',null);end if;
  select c.account_label,md5(c.envelope) fingerprint into binding from public.planner_credentials c join public.planner_members m on m.id=c.owner_id where c.owner_id=j.owner_id and m.active and c.data->>'verified'='true';
  if not found or binding.fingerprint is distinct from j.fingerprint or binding.account_label is distinct from j.account then
   update planner_private.desktop_jobs189 set status='failed',error='帳號綁定已變更，請重新更新',finished_at=now() where id=j.id;
   return jsonb_build_object('job',null);
  end if;
  lease:=gen_random_uuid();
  update planner_private.desktop_jobs189 set status='running',device_id=device,token=lease,lease_until=now()+interval '25 minutes',attempts=attempts+1,progress='等待電腦確認本人登入',error=null where id=j.id;
  return jsonb_build_object('job',jsonb_build_object('id',j.id,'owner',j.owner_id,'account',j.account,'period',j.period,'lease',lease));
 end if;
 job_id:=(payload->>'id')::uuid;lease:=(payload->>'lease')::uuid;
 select * into j from planner_private.desktop_jobs189 where id=job_id for update;
 if not found or j.device_id is distinct from device or j.token is distinct from lease or lease is null then raise exception 'Job lease lost' using errcode='40001';end if;
 if action='publish' and j.status='done' then return jsonb_build_object('saved',true,'receipt',j.receipt,'id',j.id);end if;
 if j.status<>'running' or j.lease_until<=now() then raise exception 'Job lease expired' using errcode='40001';end if;
 if action='progress' then
  update planner_private.desktop_jobs189 set progress=left(coalesce(payload->>'message','同步中'),160),lease_until=now()+interval '25 minutes' where id=j.id;
  return jsonb_build_object('accepted',true);
 elsif action='fail' then
  update planner_private.desktop_jobs189 set status='failed',error=left(coalesce(payload->>'message','讀取未完成，原資料保留'),300),finished_at=now() where id=j.id;
  return jsonb_build_object('failed',true);
 elsif action='publish' then
  select c.account_label,md5(c.envelope) fingerprint into binding from public.planner_credentials c join public.planner_members m on m.id=c.owner_id where c.owner_id=j.owner_id and m.active and c.data->>'verified'='true';
  if not found or binding.fingerprint is distinct from j.fingerprint or binding.account_label is distinct from j.account then raise exception 'Binding changed' using errcode='40001';end if;
  docs:=payload->'documents';perform planner_private.validate_daily_snapshot(docs);
  -- Require the queued period, account, and staff; never accept arbitrary document writes.
  if exists(select 1 from jsonb_array_elements(docs) x where
   (x->>'bucket'='visits' and x#>>'{data,year}'<>left(j.period,4)) or
   (x->>'bucket'='workSnapshots' and x->>'id' not in (j.period,to_char((j.period||'-01')::date-interval '1 month','YYYY-MM'))) or
   (x->>'bucket'='settings' and x->>'id' like 'fuel_%' and x#>>'{data,account}' is distinct from j.account) or
   (x->>'bucket'='work' and x#>>'{data,staff}' is distinct from split_part(j.account,'@',1))) then raise exception 'Snapshot owner or period mismatch';end if;
  perform planner_private.apply_daily_snapshot(j.owner_id,docs);
  select data into v_receipt from public.planner_documents where owner_id=j.owner_id and bucket='settings' and document_id='syncReceipt';
  if v_receipt is null then raise exception 'Cloud receipt unavailable';end if;
  update planner_private.desktop_jobs189 set status='done',progress='已回存並核對雲端資料',finished_at=now(),receipt=v_receipt where id=j.id;
  return jsonb_build_object('saved',true,'id',j.id,'receipt',v_receipt);
 end if;
 raise exception 'Unsupported desktop action';
end;$$;
revoke all on function public.planner_desktop189(text,jsonb) from public,anon;
grant execute on function public.planner_desktop189(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
