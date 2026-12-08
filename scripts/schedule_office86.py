"""A verified shared office matrix supplies a location, never the assignee."""
import calendar,json,re,urllib.parse
from datetime import date
from html import unescape

OFFICE_ID='7117'
OFFICE_NAME='龍潭營業所'

def office_source(request,period,user,parse_batch):
 if not user.get('dept_id') or user.get('user_name')=='1502':return None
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
  stamp=re.match(r'^(20\d{2}-\d{2}-\d{2})[ T]08:00(?::00)?(?:\D|$)',row.get('plannedAt',''))
  if stamp and row.get('id'):found.setdefault(stamp[1],set()).add(row['id'])
 return found

def enrich_catalog(request,period,user,catalog,parse_batch):
 catalog['officeSupport86']=True
 if any(c['id']==OFFICE_ID for c in catalog['customers']):return catalog
 source=office_source(request,period,user,parse_batch)
 if not source:return catalog
 existing=read_personal_office(request,period,user)
 office={**source['office'],'existing':sorted(existing),'available':[f'{period}-{n:02d}' for n in range(1,calendar.monthrange(*map(int,period.split('-')))[1]+1) if f'{period}-{n:02d}' not in existing],'office86':True}
 catalog['customers'].append(office)
 return catalog

def prepare_office(request,period,user,plan,today,parse_batch,validate_plan):
 source=office_source(request,period,user,parse_batch)
 if not source:raise ValueError('Office location unavailable')
 if any(str(c.get('store'))!=OFFICE_ID for c in plan.get('cells',[])):raise ValueError('Invalid office location')
 # Shared employee existing flags are deliberately replaced with the assignee's evidence.
 existing=read_personal_office(request,period,user)
 states={key:(key[1] in existing) for key in source['states'] if key[0]==OFFICE_ID}
 catalog={**source['catalog'],'customers':[source['office']]}
 selected,skipped=validate_plan(plan,catalog,states,today)
 return source,selected,skipped,existing

def execute_office(request,period,user,plan,today,parse_batch,validate_plan):
 source,selected,skipped,before=prepare_office(request,period,user,plan,today,parse_batch,validate_plan)
 if not selected:return {'verified':True,'created':0,'skipped':len(skipped)}
 blocked={'data','user_ids[]','task_str_time','task_type','task_proc_id','task_matter_id[]','task_title'}
 fields=[(k,v) for k,v in source['hidden'] if k not in blocked]
 # Only the bound visitor is ever sent as the assignee, not the shared matrix owner.
 fields.extend([('user_ids[]',str(user['user_id'])),('task_str_time','08:00'),('task_type',source['catalog']['flowValues'][plan['type']]),('task_title','常態工作'),('data',','.join(source['states'].tokens[k] for k in selected)+',')])
 if plan['type']=='1':fields.append(('task_proc_id',plan['package']))
 else:fields.extend(('task_matter_id[]',step) for step in plan['custom'])
 interrupted=False
 try:request(source['path'],fields)
 except Exception:interrupted=True
 try:
  after=read_personal_office(request,period,user)
  confirmed=[k for k in selected if after.get(k[1],set())-before.get(k[1],set())]
 except Exception:confirmed=[]
 return {'verified':len(confirmed)==len(selected),'created':len(confirmed),'skipped':len(skipped),'responseInterrupted':interrupted}
