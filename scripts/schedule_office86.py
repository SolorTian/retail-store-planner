"""A verified shared office matrix supplies a location, never the assignee."""
import calendar,json,re,urllib.parse
from datetime import date
from html import unescape

OFFICE_ID='7117'
OFFICE_NAME='龍潭營業所'

def office_source(request,period,user,parse_batch):
 if not user.get('dept_id'):return None
 url,body=request('/ubmsys_task/batchlists')
 if '/login' in url:raise ValueError('Company session expired')
 page=body.decode('utf-8');m=re.search(r'var\s+user_group\s*=\s*',page)
 if not m:raise ValueError('Office employee catalogue unavailable')
 groups=json.JSONDecoder().raw_decode(page[m.end():])[0]
 shared=[u for rows in groups.values() for u in rows if u.get('user_name')=='1502' and str(u.get('dept_id'))==str(user['dept_id'])]
 if len(shared)!=1:return None
 shared=shared[0]
 if not str(shared['user_id']).isdigit():raise ValueError('Invalid office employee')
 path=f"/ubmsys_task/batch/{shared['user_id']}/{period}"
 url,body=request(path)
 if '/login' in url:raise ValueError('Company session expired')
 catalog,states,hidden=parse_batch(body.decode('utf-8'),period,shared)
 office=[c for c in catalog['customers'] if c['id']==OFFICE_ID and c['name'].strip()==OFFICE_NAME and c['channel'].strip()=='其他類別']
 if len(office)!=1:return None
 return {'path':path,'catalog':catalog,'states':states,'hidden':hidden,'office':office[0]}

def read_personal_office(request,period,user):
 from sync_ttl_work import parse_work
 y,m=map(int,period.split('-'));dates=period+'-01 ~ '+period+'-'+str(calendar.monthrange(y,m)[1])
 query={'period':'0','interval_type':'0','task_daterange':dates,'user_id':str(user['user_id']),'ch_store_id':OFFICE_ID}
 url,body=request('/ubmsys_task/lists?'+urllib.parse.urlencode(query))
 if '/login' in url:raise ValueError('Company session expired')
 links=[urllib.parse.urljoin(url,unescape(x)) for x in re.findall(r'href=["\']([^"\']+)["\']',body.decode('utf-8'))]
 link=next((x for x in links if urllib.parse.urlsplit(x).path=='/ubmsys_task/lists' and urllib.parse.parse_qs(urllib.parse.urlsplit(x).query).get('taskExport')==['3']),None)
 if not link:raise ValueError('Office verification export unavailable')
 split=urllib.parse.urlsplit(link);params=urllib.parse.parse_qs(split.query,keep_blank_values=True)
 params.update({k:[v] for k,v in query.items()});params['taskExport']=['1'];params['title']=['batch_delete,period_work_date,department,salesman,read_status,executive_task,task_proccess,channel,channel_store_code,channel_store,created_date,status,checkin_time,task_finish_date,task_id,management,']
 _,data=request(urllib.parse.urlunsplit((split.scheme,split.netloc,split.path,urllib.parse.urlencode(params,doseq=True),'')))
 if not data.startswith(b'PK'):raise ValueError('Office verification export invalid')
 rows=parse_work(data)['items'];found={}
 for row in rows:
  if row.get('owner','').lstrip('*＊ ').strip()!=user['user_name'].lstrip('*＊ ').strip() or row.get('name','').strip()!=OFFICE_NAME:continue
  if re.search(r'取消|刪除|作廢',row.get('status','')):continue
  stamp=re.match(r'^(20\d{2}-\d{2}-\d{2})[ T]\d{2}:\d{2}',row.get('plannedAt',''))
  if stamp and row.get('id'):found.setdefault(stamp[1],set()).add(row['id'])
 return found

def office_targets88(plan):
 targets={}
 for cell in plan.get('cells',[]):
  n=cell.get('requiredTasks88',1)
  if type(n) is not int or n not in (1,2) or str(cell.get('store'))!=OFFICE_ID:raise ValueError('Invalid office task count')
  if cell['date'] in targets:raise ValueError('Duplicate office date')
  targets[cell['date']]=n
 return targets

def enrich_catalog(request,period,user,catalog,parse_batch):
 catalog['officeSupport86']=True;catalog['officePolicy88']=2
 own=[c for c in catalog['customers'] if c['id']==OFFICE_ID and c['name'].strip()==OFFICE_NAME]
 source=office_source(request,period,user,parse_batch) if not own else None
 original=own[0] if own else source['office'] if source else None
 if original is None:return catalog
 existing=read_personal_office(request,period,user);counts={d:len(ids) for d,ids in existing.items()};full={d for d,n in counts.items() if n>=2}
 office={**original,'existing':sorted(full),'existingCounts88':counts,'available':[f'{period}-{n:02d}' for n in range(1,calendar.monthrange(*map(int,period.split('-')))[1]+1) if f'{period}-{n:02d}' not in full],'office86':True}
 catalog['customers']=[c for c in catalog['customers'] if c['id']!=OFFICE_ID]+[office]
 return catalog

def prepare_office(request,period,user,plan,today,parse_batch,validate_plan):
 source=office_source(request,period,user,parse_batch)
 if not source:raise ValueError('Office location unavailable')
 if any(str(c.get('store'))!=OFFICE_ID for c in plan.get('cells',[])):raise ValueError('Invalid office location')
 # Shared employee existing flags are deliberately replaced with the assignee's evidence.
 existing=read_personal_office(request,period,user)
 targets=office_targets88(plan)
 states={key:(len(existing.get(key[1],set()))>=targets.get(key[1],1)) for key in source['states'] if key[0]==OFFICE_ID}
 catalog={**source['catalog'],'customers':[source['office']]}
 selected,skipped=validate_plan(plan,catalog,states,today)
 return source,selected,skipped,existing

def execute_office(request,period,user,plan,today,parse_batch,validate_plan):
 source,selected,skipped,before=prepare_office(request,period,user,plan,today,parse_batch,validate_plan)
 targets=office_targets88(plan);current=before
 existing_count=sum(min(target,len(before.get(d,set()))) for d,target in targets.items())
 blocked={'data','user_ids[]','task_str_time','task_type','task_proc_id','task_matter_id[]','task_title'}
 created=0;interrupted=False
 # Each round is a distinct missing task, never a retry of an uncertain POST.
 for _ in range(2):
  needed=[k for k in selected if len(current.get(k[1],set()))<targets[k[1]]]
  if not needed:break
  fields=[(k,v) for k,v in source['hidden'] if k not in blocked]
  fields.extend([('user_ids[]',str(user['user_id'])),('task_str_time','08:00'),('task_type',source['catalog']['flowValues'][plan['type']]),('task_title','常態工作'),('data',','.join(source['states'].tokens[k] for k in needed)+',')])
  if plan['type']=='1':fields.append(('task_proc_id',plan['package']))
  else:fields.extend(('task_matter_id[]',step) for step in plan['custom'])
  post_error=False
  try:request(source['path'],fields)
  except Exception:post_error=True;interrupted=True
  try:after=read_personal_office(request,period,user)
  except Exception:return {'verified':False,'created':created,'skipped':existing_count,'responseInterrupted':interrupted}
  increments={k:len(after.get(k[1],set())-current.get(k[1],set())) for k in needed}
  created+=sum(min(1,n) for n in increments.values())
  if any(n<1 for n in increments.values()):return {'verified':False,'created':created,'skipped':existing_count,'responseInterrupted':interrupted}
  current=after
 verified=all(len(current.get(d,set()))>=target for d,target in targets.items())
 return {'verified':verified,'created':created,'skipped':existing_count,'responseInterrupted':interrupted,'officeConfirmedDates88':[d for d in targets if len(current.get(d,set()))>=2]}
