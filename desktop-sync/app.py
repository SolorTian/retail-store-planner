"""Local browser exports with administrator-authorized cloud job processing."""
from __future__ import annotations
import sys,os,json,re,secrets,threading,queue,time,zipfile,io,calendar,webbrowser
from pathlib import Path
from datetime import datetime,timedelta
from urllib.parse import urlsplit,urlencode,urljoin,parse_qs,urlunsplit
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
ROOT=Path(__file__).resolve().parent
sys.path.insert(0,str(ROOT/'vendor'))
DATA=ROOT/'private'; DOWNLOADS=ROOT/'downloads'
for p in (DATA,DOWNLOADS):p.mkdir(exist_ok=True)
ORIGIN='https://ttl.unidyna.com'
PRESETS=[('田琰澤','1111247'),('王信文','1071053'),('朱柏穎','1151035'),('陳柏安','1151029'),('方維','1101053'),('營業所共用','1502')]
LOCK=threading.RLock(); JOBS=queue.Queue(); STOP=threading.Event()
STATE={'busy':False,'message':'先登入各訪員，再同步全部。','accounts':[],'waiting':False,'running':None,'lastBatch':None}
CLOUD=None
LOGIN_PASSWORDS={}
CONFIG=DATA/'accounts.json'

def set_login_password(accounts,password):
    if not isinstance(password,str) or not 1<=len(password)<=256 or any(c in password for c in '\r\n'):raise ValueError('密碼格式不符')
    allowed={a['account'] for a in STATE['accounts']}
    if not isinstance(accounts,list) or not accounts or any(not isinstance(x,str) or x not in allowed for x in accounts):raise ValueError('請選擇已建立的訪員')
    with LOCK:
        for account in accounts:LOGIN_PASSWORDS[account]=(password,time.monotonic()+4*3600)

def password_login(page,a):
    with LOCK:entry=LOGIN_PASSWORDS.pop(a['account'],None)
    if not entry or entry[1]<=time.monotonic():return False
    current=urlsplit(page.url)
    if current.scheme!='https' or current.netloc!='ttl.unidyna.com' or current.path!='/ubmsys/login':return False
    # One normal form submission per supplied account. Nothing is written to disk.
    page.locator('#user_account').fill(a['account'])
    page.locator('#user_pwd').fill(entry[0])
    page.locator('a').filter(has_text=re.compile(r'^\s*登入\s*$')).click()
    return True
def save():
    with LOCK:
        CONFIG.write_text(json.dumps([{k:a[k] for k in ('name','account','enabled')} for a in STATE['accounts']],ensure_ascii=False),encoding='utf-8')
def account_id(value):
    if not re.fullmatch(r'\d{4,12}@ttl\.com',value):raise ValueError('請輸入數字工號@ttl.com')
    return value.split('@')[0]
def init():
    rows=json.loads(CONFIG.read_text('utf-8')) if CONFIG.exists() else [{'name':n,'account':i+'@ttl.com','enabled':i!='1502'} for n,i in PRESETS]
    for r in rows:
        account_id(r['account']);r.update(status='尚未檢查登入',detail='',files=[],lastSuccess=None,step=0,total=5)
        STATE['accounts'].append(r)
    save()
def origin_url(path):
    if not isinstance(path,str) or any(c in path for c in '\r\n\\'):raise ValueError('不安全的資料網址')
    value=urljoin(ORIGIN+'/',path);u=urlsplit(value)
    if u.scheme!='https' or u.netloc!='ttl.unidyna.com' or u.username or u.fragment:raise ValueError('只允許業務王的正常網址')
    return value
def period_range(period):
    if not re.fullmatch(r'20\d{2}-(0[1-9]|1[0-2])',period):raise ValueError('月份格式有誤')
    y,m=map(int,period.split('-'));start=datetime(y,m,1);previous=(start-timedelta(days=1)).replace(day=1)
    end=datetime(y,m,calendar.monthrange(y,m)[1]);return previous.strftime('%Y-%m-%d')+' ~ '+end.strftime('%Y-%m-%d')
def note(a,status,detail='',**kw):
    with LOCK:a.update(status=status,detail=detail,**kw)
def normal_identity(page,staff):
    if urlsplit(page.url).netloc!='ttl.unidyna.com':return False
    # Confirm the signed-in greeting, never infer identity from a report/customer row.
    # Flush browser events before checking the cached URL after manual sign-in.
    greeting=page.locator('a').filter(has_text='您好').all_text_contents()
    if '/login' in page.url:return False
    return any(re.search(r'(?:[-－]|\s)'+re.escape(staff)+r'(?!\d)',s) for s in greeting)
def navigate(page,path):
    u=origin_url(path)
    response=page.goto(u,wait_until='domcontentloaded',timeout=60000)
    if urlsplit(page.url).netloc!='ttl.unidyna.com':raise ValueError('頁面離開業務王，已停止')
    if response and response.status>=400:raise ValueError('頁面 HTTP '+str(response.status)+'；請在瀏覽器確認登入或驗證，未反覆重試')
    if '/login' in page.url and '/login' not in u:raise ValueError('登入已到期，請按「登入」後再同步')
def login(page,a):
    staff=account_id(a['account'])
    try:navigate(page,'/ubmsys/system')
    except Exception:pass
    if normal_identity(page,staff):note(a,'已登入','已確認本人帳號');return True
    # The user logs in normally, including company verification. No clearance/cookie import.
    note(a,'等待登入','請在獨立 Chrome 視窗登入 '+a['account']);STATE.update(waiting=True,message='正在等待 '+a['name']+' 登入')
    if '/login' not in page.url:
        try:navigate(page,'/ubmsys/login')
        except Exception:pass
    password_login(page,a)
    deadline=time.monotonic()+600
    while time.monotonic()<deadline and not STOP.is_set():
        if page.is_closed():break
        try:
            if normal_identity(page,staff):note(a,'已登入','登入已確認；此裝置保留獨立登入狀態');return True
        except Exception:pass
        time.sleep(1)
    note(a,'需要登入','未確認本人登入；本帳號已略過');return False
def links(page):return page.locator('a[href]').evaluate_all('(nodes)=>nodes.map(a=>a.getAttribute("href"))')
def find_link(page,test):
    found=next((x for x in links(page) if test(urlsplit(urljoin(ORIGIN,x)))),None)
    if not found:raise ValueError('找不到此帳號的匯出入口，其他資料仍保留')
    return origin_url(found)
def change_query(url,values):
    u=urlsplit(origin_url(url));q=parse_qs(u.query,keep_blank_values=True);q.update({k:[v] for k,v in values.items()})
    return urlunsplit((u.scheme,u.netloc,u.path,urlencode(q,doseq=True),''))
def validate_xlsx(path):
    with zipfile.ZipFile(path) as z:
        names=set(z.namelist())
        if 'xl/workbook.xml' not in names or not any(n.startswith('xl/worksheets/sheet') for n in names):raise ValueError('下載不是有效 Excel，未列為成功')
def download(page,url,dest):
    url=origin_url(url)
    with page.expect_download(timeout=90000) as pending:
        try:page.goto(url,timeout=90000,wait_until='commit')
        except Exception as e:
            if 'ERR_ABORTED' not in str(e) and 'Download is starting' not in str(e):raise
    item=pending.value
    if item.failure():raise ValueError('Excel 下載中斷')
    temporary=dest.with_suffix('.part');item.save_as(str(temporary))
    try:validate_xlsx(temporary);temporary.replace(dest)
    finally:
        if temporary.exists():temporary.unlink()
def catalogue(page,a,period,dest):
    navigate(page,'/ubmsys_task/batchlists');staff=account_id(a['account'])
    page.locator('#user_id').wait_for(state='attached')
    page.wait_for_function("document.querySelector('#user_id')?.options.length > 1",timeout=15000)
    options=page.locator('#user_id option').evaluate_all('(ns)=>ns.map(o=>({id:o.value,name:o.textContent}))')
    people=[o for o in options if re.search(r'(?:[-－]|^)'+re.escape(staff)+r'$',o['name'].strip())]
    if len(people)!=1:raise ValueError('無法確認本人的排班身分')
    uid=people[0]['id']
    if not uid.isdigit():raise ValueError('人員代碼格式已變更')
    navigate(page,'/ubmsys_task/batch/'+uid+'/'+period)
    data=page.evaluate('''()=>({custom:Array.from(document.querySelector('select[name="task_matter_id[]"]')?.options||[]).filter(o=>o.value).map(o=>({id:o.value,name:o.text})),packages:Array.from(document.querySelector('select[name="task_proc_id"]')?.options||[]).filter(o=>o.value).map(o=>({id:o.value,name:o.text})),customers:Array.from(document.querySelectorAll('tr')).map(r=>{const ds=r.querySelectorAll('td[data-val]'),cs=r.querySelectorAll('td');return ds.length?{id:ds[0].getAttribute('data-val').split('-')[0],name:cs[1]?.innerText,channel:cs[0]?.innerText,grade:cs[2]?.innerText}:null}).filter(Boolean)})''')
    if not data['custom'] or not data['packages'] or not data['customers']:raise ValueError('排班選單不完整，未覆蓋既有檔案')
    data.update(account=a['account'],period=period,fetchedAt=datetime.now().isoformat(),employee=people[0])
    dest.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
def export_one(page,a,period,kind,dest):
    y,m=map(int,period.split('-'));dates=period_range(period)
    if kind=='catalogue':catalogue(page,a,period,dest);return
    if kind=='customers':
        navigate(page,'/ubmsys_customer/lists/');url=find_link(page,lambda u:'/ubmsys_customer/export/' in u.path)
    elif kind=='visits':
        navigate(page,'/ubmsys_report_location/lists?str_date='+str(y));url=find_link(page,lambda u:'/lists/channel_store/1' in u.path);url=change_query(url,{'str_date':str(y)})
    elif kind=='work':
        navigate(page,'/ubmsys_task/lists?'+urlencode({'period':'0','interval_type':'0','task_daterange':dates}));url=find_link(page,lambda u:u.path=='/ubmsys_task/lists' and parse_qs(u.query).get('taskExport')==['3']);url=change_query(url,{'taskExport':'1','task_daterange':dates,'period':'0','interval_type':'0'})
        url=change_query(url,{'title':'batch_delete,period_work_date,department,salesman,accompany_supervisor,read_status,executive_task,task_proccess,channel,channel_store_code,channel_store,customer_name,channel_store_address,customer_lvl,created_date,status,create_user,checkin_time,mobile_fake_gps,mobile_root,task_finish_date,task_note,task_id,management,'})
    elif kind=='offsets':
        from cloud_report import offset_range
        start,end=offset_range();query={'date_daterange':start.isoformat()+' ~ '+end.isoformat(),'str_date':start.isoformat(),'end_date':end.isoformat(),'filter':'2'}
        navigate(page,'/ubmsys_checkin_error/lists?'+urlencode(query))
        departments=page.locator('#dept_id option').evaluate_all('(ns)=>ns.map(n=>n.value).filter(v=>v&&v!=="0")')
        if len(set(departments))==1:query['dept_id']=departments[0]
        url=find_link(page,lambda u:u.path=='/ubmsys_checkin_error/lists/1');url=change_query(url,query)
    elif kind=='fuel':
        navigate(page,'/ubmsys_report_oil_expense/custom_lists?'+urlencode({'task_str_date':period}));staff=account_id(a['account']);matches=[]
        for row in page.locator('tr').all():
            text=row.locator('td').first.inner_text() if row.locator('td').count() else ''
            if re.search(r'(?:[-－]|^)'+re.escape(staff)+r'$',text.strip()):matches += row.locator('a[href]').evaluate_all('(ns)=>ns.map(n=>n.getAttribute("href"))')
        matches=list({origin_url(x) for x in matches if urlsplit(urljoin(ORIGIN,x)).path=='/ubmsys_report_oil_expense/custom_form'})
        url=matches[0] if len(matches)==1 else None
        if not url:raise ValueError('本月沒有本人油料資料，或匯出入口不可用')
        query=parse_qs(urlsplit(url).query,keep_blank_values=True)
        if len(set(matches))!=1 or not query.get('user_id') or not query['user_id'][0]:raise ValueError('無法確認本人油料報表身分')
        navigate(page,url)
        # The company renders its export action in script/button markup, not
        # consistently as an anchor. Preserve the verified personal form query.
        if '/ubmsys_report_oil_expense/custom_form/export?' not in page.content():raise ValueError('本人油料報表尚未提供匯出入口')
        url=origin_url('/ubmsys_report_oil_expense/custom_form/export?'+urlencode(query,doseq=True))
    else:raise ValueError('未知資料類型')
    download(page,url,dest)
KINDS=[('catalogue','排班選單','json'),('customers','客戶與座標','xlsx'),('visits','年度拜訪次數','xlsx'),('work','近兩月工作','xlsx'),('fuel','油料里程','xlsx')]
def worker():
    from playwright.sync_api import sync_playwright
    while True:
        queued=JOBS.get();mode,ids,period=queued[:3];job=queued[3] if len(queued)>3 else None;STOP.clear()
        with LOCK:STATE.update(busy=True,waiting=False,message='正在啟動獨立 Chrome…')
        try:
            with sync_playwright() as pw:
                for a in [x for x in STATE['accounts'] if x['account'] in ids]:
                    if STOP.is_set():break
                    STATE['running']=a['account'];context=None
                    try:
                        context=pw.chromium.launch_persistent_context(str(DATA/'profiles'/account_id(a['account'])),channel='chrome',headless=False,chromium_sandbox=True,accept_downloads=True,viewport={'width':1280,'height':820})
                        page=context.pages[0] if context.pages else context.new_page()
                        if not login(page,a):
                            if job:CLOUD.rpc('fail',id=job['id'],lease=job['lease'],message='同步電腦尚未確認本人登入，請在電腦完成登入後重新更新')
                            continue
                        STATE['waiting']=False
                        if mode=='login':continue
                        folder=DOWNLOADS/account_id(a['account'])/(datetime.now().strftime('%Y%m%d-%H%M%S')+'-'+secrets.token_hex(2));folder.mkdir(parents=True)
                        if job:
                            from cloud_report import run_cloud_job
                            run_cloud_job(sys.modules[__name__],page,a,job,folder)
                            continue
                        results=[];selected_kinds=[entry for entry in KINDS if entry[0]=='visits'] if mode=='probe' else KINDS
                        for i,(kind,label,ext) in enumerate(selected_kinds):
                            if STOP.is_set():break
                            note(a,'同步中',label,step=i,total=len(selected_kinds));STATE['message']=a['name']+'：'+label
                            file=folder/(kind+'.'+ext)
                            try:
                                export_one(page,a,period,kind,file)
                                results.append({'kind':kind,'label':label,'ok':True,'file':str(file.relative_to(DOWNLOADS)),'time':datetime.now().isoformat()})
                            except Exception as e:
                                # No raw response, cookie, credential or Playwright traceback exposed.
                                message=str(e) if isinstance(e,ValueError) else '頁面載入或下載未完成；請確認瀏覽器登入、網站驗證或匯出格式'
                                results.append({'kind':kind,'label':label,'ok':False,'error':message})
                        successful=[r for r in results if r['ok']]
                        manifest={'account':a['account'],'period':period,'finishedAt':datetime.now().isoformat(),'results':results,'complete':len(successful)==len(selected_kinds)}
                        (folder/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
                        note(a,'已完成' if manifest['complete'] else '已停止' if STOP.is_set() else '部分完成' if successful else '同步失敗',str(len(successful))+'/'+str(len(selected_kinds))+' 項已下載到本機，尚未回存雲端',step=len(results),files=results,lastSuccess=datetime.now().isoformat() if manifest['complete'] else a['lastSuccess'])
                    except Exception as error:
                        message=str(error) if isinstance(error,ValueError) else '瀏覽器登入、下載或雲端回存未完成；請查看電腦狀態後重試'
                        note(a,'同步失敗',message)
                        if job:
                            try:CLOUD.rpc('fail',id=job['id'],lease=job['lease'],message=message)
                            except Exception:pass
                    finally:
                        if context:
                            try:context.close()
                            except Exception:pass
                STATE['lastBatch']=datetime.now().isoformat()
        except Exception:STATE['message']='同步服務啟動失敗，請檢查安裝或重新啟動工具'
        finally:
            with LOCK:STATE.update(busy=False,waiting=False,running=None,message='本次處理已結束；請查看每個項目的實際結果。')
            JOBS.task_done()
SESSION=secrets.token_urlsafe(32)
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def send(self,code,data,kind='application/json',cookie=False):
        body=data if isinstance(data,bytes) else json.dumps(data,ensure_ascii=False).encode()
        self.send_response(code);self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('X-Frame-Options','DENY')
        if cookie:self.send_header('Set-Cookie','sync_session='+SESSION+'; HttpOnly; SameSite=Strict; Path=/')
        self.end_headers();self.wfile.write(body)
    def authorized(self):return self.headers.get('Host')=='127.0.0.1:'+str(self.server.server_port) and 'sync_session='+SESSION in self.headers.get('Cookie','').split('; ')
    def do_GET(self):
        if self.headers.get('Host')!='127.0.0.1:'+str(self.server.server_port):return self.send(403,{})
        if self.path=='/':return self.send(200,(ROOT/'index.html').read_bytes(),'text/html; charset=utf-8',True)
        if not self.authorized():return self.send(403,{})
        if self.path=='/api/state':
            with LOCK:return self.send(200,{**STATE,'cloud':dict(CLOUD.status) if CLOUD else {'connected':False,'message':'尚未啟動網站連線'}})
        if self.path=='/download.zip':
            buf=io.BytesIO()
            with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
                for a in STATE['accounts']:
                    for f in a['files']:
                        if f.get('ok'):
                            p=(DOWNLOADS/f['file']).resolve()
                            if DOWNLOADS.resolve() in p.parents and p.is_file():z.write(p,p.relative_to(DOWNLOADS))
            return self.send(200,buf.getvalue(),'application/zip')
        return self.send(404,{})
    def do_POST(self):
        expected='http://127.0.0.1:'+str(self.server.server_port)
        if not self.authorized() or self.headers.get('Origin')!=expected:return self.send(403,{'error':'來源驗證失敗'})
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<16384:raise ValueError('請求過大')
            req=json.loads(self.rfile.read(size))
            with LOCK:
                if self.path=='/api/cloud/pair':
                    if CLOUD is None:raise ValueError('雲端連線未啟動')
                    CLOUD.pair(req.get('session'));return self.send(200,{'ok':True})
                if self.path=='/api/stop':STOP.set();return self.send(200,{'ok':True})
                if self.path=='/api/login-password':
                    set_login_password(req.get('accounts'),req.get('password'));return self.send(200,{'ok':True})
                if STATE['busy'] or not JOBS.empty():raise ValueError('已有工作執行中，請等待完成')
                if self.path=='/api/account':
                    aid=account_id(req['account']);existing=next((a for a in STATE['accounts'] if a['account']==req['account']),None)
                    if existing:existing['enabled']=bool(req.get('enabled',True))
                    else:STATE['accounts'].append({'name':str(req.get('name','訪員'))[:50],'account':aid+'@ttl.com','enabled':True,'status':'尚未登入','detail':'','files':[],'lastSuccess':None,'step':0,'total':5})
                    save();return self.send(200,{'ok':True})
                if self.path=='/api/start':
                    period=req.get('period','');period_range(period)
                    ids=[a['account'] for a in STATE['accounts'] if (a['account']==req.get('account') if req.get('account') else a['enabled'])]
                    if not ids:raise ValueError('請先選擇訪員')
                    mode=req.get('mode','sync')
                    if mode not in ('sync','login','probe'):raise ValueError('操作不符')
                    if mode in ('sync','probe'):
                        for a in STATE['accounts']:a['files']=[]
                    STATE['busy']=True;JOBS.put((mode,ids,period));return self.send(200,{'ok':True})
                raise ValueError('未知操作')
        except (ValueError,KeyError,TypeError):return self.send(400,{'error':'請檢查帳號、月份，或等待進行中的同步完成'})
        except (PermissionError,RuntimeError):return self.send(403,{'error':'網站管理者授權或雲端佇列尚未完成，請重新連接'})
def main():
    global CLOUD
    try:server=ThreadingHTTPServer(('127.0.0.1',8767),Handler)
    except OSError:
        webbrowser.open('http://127.0.0.1:8767');return
    init()
    from cloud_bridge import CloudBridge
    CLOUD=CloudBridge(sys.modules[__name__]);CLOUD.start()
    threading.Thread(target=worker,daemon=True).start()
    print('同步控制台：http://127.0.0.1:8767（此視窗請保持開啟）',flush=True)
    if '--no-open' not in sys.argv:webbrowser.open('http://127.0.0.1:8767')
    server.serve_forever()
if __name__=='__main__':main()
