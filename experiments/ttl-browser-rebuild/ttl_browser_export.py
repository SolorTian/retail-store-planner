"""Independent, read-only TTL report exporter. Normal browser UI; no legacy imports."""
from __future__ import annotations
import hashlib
import io
import json
import os
import re
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

LOGIN_URL = 'https://ttl.unidyna.com/ubmsys/login'
ORIGIN = 'https://ttl.unidyna.com'
MAX_DOWNLOAD = 25 * 1024 * 1024

class StageFailure(Exception):
    def __init__(self, stage, code):
        self.stage, self.code = stage, code
        super().__init__(code)

def emit(stage, status, **details):
    print(json.dumps({'time':datetime.now(ZoneInfo('Asia/Taipei')).isoformat(timespec='seconds'),
                      'stage':stage,'status':status,**details}, ensure_ascii=True), flush=True)

def company_url(value, base=ORIGIN):
    target = urllib.parse.urljoin(base, value)
    u = urllib.parse.urlsplit(target)
    if u.scheme != 'https' or u.netloc != 'ttl.unidyna.com' or u.username or u.password or u.fragment:
        raise StageFailure('navigation','unexpected_destination')
    return target

def identities(env=os.environ):
    raw = env.get('TTL_ACCOUNTS_JSON','').strip()
    try:
        rows = json.loads(raw) if raw else [{'account':env.get('TTL_ACCOUNT',''), 'password':env.get('TTL_PASSWORD','')}]
    except (ValueError,TypeError):
        raise StageFailure('credentials','invalid_secret_format') from None
    if not isinstance(rows,list) or not 1 <= len(rows) <= 10:
        raise StageFailure('credentials','invalid_secret_format')
    seen = set()
    for row in rows:
        if not isinstance(row,dict):raise StageFailure('credentials','invalid_secret_format')
        account,password = row.get('account'),row.get('password')
        if not isinstance(account,str) or not re.fullmatch(r'\d{4,12}@ttl\.com',account):
            raise StageFailure('credentials','account_secret_missing_or_invalid')
        if not isinstance(password,str) or not 1 <= len(password) <= 256 or any(c in password for c in '\r\n'):
            raise StageFailure('credentials','password_secret_missing_or_invalid')
        if account in seen:raise StageFailure('credentials','duplicate_account')
        seen.add(account)
    return rows

def mask_secrets(rows):
    if not os.environ.get('GITHUB_ACTIONS'):return
    for row in rows:
        for value in (row['account'],row['account'].split('@')[0],row['password']):
            print('::add-mask::'+value.replace('%','%25').replace('\r','%0D').replace('\n','%0A'),flush=True)

def validate_export_link(href, employee_id, year, base):
    target=company_url(href,base);u=urllib.parse.urlsplit(target);q=urllib.parse.parse_qs(u.query)
    if q.get('user_id') != [employee_id]:raise StageFailure('export_link','person_filter_mismatch')
    if q.get('str_date') != [str(year)]:raise StageFailure('export_link','year_filter_mismatch')
    return target

def parse_workbook(data, year):
    if not isinstance(data,bytes) or not data or len(data)>MAX_DOWNLOAD:
        raise StageFailure('excel_validation','invalid_download_size')
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            names=set(archive.namelist())
            if 'xl/workbook.xml' not in names or sum(x.file_size for x in archive.infolist())>200*1024*1024:
                raise ValueError()
        import openpyxl
        book=openpyxl.load_workbook(io.BytesIO(data),read_only=True,data_only=True)
    except Exception:
        raise StageFailure('excel_validation','not_valid_xlsx') from None
    codes={'店家代碼','通路店家代碼','客戶代碼','店家編號','客戶代號'}
    names={'店家名稱','通路店家名稱','客戶名稱'}
    normalized=lambda v:re.sub(r'\s+','',str(v or ''))
    try:
        for sheet in book.worksheets:
            rows=sheet.iter_rows(values_only=True);prefix=[];header=None
            for _ in range(30):
                row=next(rows,None)
                if row is None:break
                prefix.append(row);labels=[normalized(v) for v in row]
                code_cols=[i for i,v in enumerate(labels) if v in codes]
                name_cols=[i for i,v in enumerate(labels) if v in names]
                if code_cols and name_cols:
                    header=(code_cols[0],name_cols[0]);break
            if not header:continue
            # Monthly group headings may be above or below the store header.
            following=[]
            for _ in range(3):
                row=next(rows,None)
                if row is not None:following.append(row)
            month_columns={}
            header_rows=prefix+[r for r in following if all(not normalized(r[i]) or normalized(r[i]) in codes|names for i in header if i<len(r))]
            for row in header_rows:
                for col,value in enumerate(row):
                    label=normalized(value)
                    match=re.fullmatch(r'(?:(?:'+str(year)+r')[/年-])?(1[0-2]|[1-9])(?:月(?:份)?)?',label)
                    if match and col>max(header):month_columns.setdefault(int(match[1]),col)
            if len(month_columns)!=12:raise StageFailure('excel_schema','twelve_months_not_found')
            valid=[]
            def collect(row):
                code=normalized(row[header[0]]) if len(row)>header[0] else ''
                name=normalized(row[header[1]]) if len(row)>header[1] else ''
                if code and name and code not in codes and code not in {'總計','合計'}:
                    valid.append((year,code))
            for row in following:collect(row)
            for row in rows:collect(row)
            if not valid:raise StageFailure('excel_schema','no_store_records')
            # No business rows, names, actual counts or raw files leave runner storage.
            return {'xlsxValid':True,'storeRecordsParsed':True,'monthColumns':12,
                    'reportSha256':hashlib.sha256(data).hexdigest()}
        raise StageFailure('excel_schema','store_headers_not_found')
    finally:book.close()

def challenge_on(page):
    text=page.locator('body').inner_text(timeout=10000)[:10000].lower()
    return any(s in text for s in ('verify you are human','just a moment','checking your browser','確認您是真人','驗證您是人類'))

def safe_page(page,stage):
    company_url(page.url)
    if challenge_on(page):raise StageFailure(stage,'interactive_verification_required')

def click_company_link(page,pattern,stage):
    links=page.locator('a').filter(has_text=re.compile(pattern))
    links.first.wait_for(state='visible',timeout=20000)
    link=links.first;href=link.get_attribute('href')
    if href and not href.startswith(('javascript:','#')):company_url(href,page.url)
    link.click(timeout=25000);page.wait_for_load_state('domcontentloaded')
    safe_page(page,stage)

def run_account(browser,account,password,year):
    context=browser.new_context(accept_downloads=True,locale='zh-TW',timezone_id='Asia/Taipei')
    context.set_default_timeout(25000);context.set_default_navigation_timeout(45000)
    page=context.new_page();stage='login_open';statuses=[];opening={}
    def response_seen(response):
        if response.request.is_navigation_request() and response.frame==page.main_frame and urllib.parse.urlsplit(response.url).netloc=='ttl.unidyna.com':
            statuses.append({'stage':stage,'http':response.status,'path':urllib.parse.urlsplit(response.url).path})
    page.on('response',response_seen)
    try:
        emit(stage,'started');response=page.goto(LOGIN_URL,wait_until='domcontentloaded')
        company_url(page.url)
        if response:
            headers=response.headers
            opening={'http':response.status,'serverCloudflare':headers.get('server','').lower()=='cloudflare',
                     'challengeHeader':headers.get('cf-mitigated','').lower()=='challenge',
                     'htmlResponse':'text/html' in headers.get('content-type','').lower()}
        username=page.locator('#user_account');password_field=page.locator('#user_pwd')
        try:
            username.wait_for(state='visible',timeout=15000);password_field.wait_for(state='visible',timeout=15000)
        except Exception:
            safe_page(page,stage)
            if response and response.status>=400:raise StageFailure(stage,'http_'+str(response.status)) from None
            raise StageFailure(stage,'login_form_not_visible') from None
        safe_page(page,stage)
        stage='login_submit';emit(stage,'started')
        username.fill(account);password_field.fill(password)
        # Normal UI login once; let the site's own JavaScript build its request.
        page.locator('a').filter(has_text=re.compile(r'^\s*登入\s*$')).click()
        staff=account.split('@')[0]
        greeting=page.locator('a').filter(has_text=re.compile(r'您好.*[-－]\s*'+re.escape(staff)+r'\s*$'))
        try:greeting.first.wait_for(state='visible',timeout=35000)
        except Exception:
            safe_page(page,stage)
            raise StageFailure(stage,'identity_not_confirmed') from None
        safe_page(page,stage);emit(stage,'identity_confirmed')
        stage='report_menu';emit(stage,'started')
        menu=page.locator('#sideMenu a').filter(has_text=re.compile('報表管理'))
        if not menu.first.is_visible() or '報表管理' not in menu.first.inner_text():page.locator('#sider_bar_toggle').click()
        menu.first.click()
        click_company_link(page,'客戶拜訪報表',stage)
        stage='visit_report';click_company_link(page,'拜訪次數統計表',stage);emit(stage,'opened')
        stage='person_filter'
        select=page.locator('select#user_id');select.wait_for(state='attached')
        page.wait_for_function("(staff)=>Array.from(document.querySelector('select#user_id')?.options||[]).some(o=>o.text.trim().endsWith('-'+staff)||o.text.trim()===staff)",arg=staff,timeout=20000)
        people=select.locator('option').evaluate_all('(nodes)=>nodes.map(o=>({value:o.value,text:o.text.trim()}))')
        own=[o for o in people if re.search(r'(?:[-－]|^)'+re.escape(staff)+r'$',o['text'])]
        if len(own)!=1 or not own[0]['value'].isdigit():raise StageFailure(stage,'person_not_unique')
        employee_id=own[0]['value'];select.select_option(employee_id)
        page.get_by_role('button',name=re.compile('搜尋')).click()
        safe_page(page,stage)
        stage='export_link';link=page.locator('a').filter(has_text=re.compile('訪站紀錄匯出')).first
        link.wait_for(state='visible')
        validate_export_link(link.get_attribute('href'),employee_id,year,page.url)
        stage='export_download';emit(stage,'started')
        with page.expect_download(timeout=90000) as pending:link.click(timeout=30000)
        download=pending.value
        if download.failure():raise StageFailure(stage,'download_failed')
        with tempfile.TemporaryDirectory(prefix='ttl-readonly-') as temporary:
            target=Path(temporary)/'report.xlsx';download.save_as(str(target))
            if target.stat().st_size>MAX_DOWNLOAD:raise StageFailure(stage,'download_too_large')
            stage='excel_validation';result=parse_workbook(target.read_bytes(),year)
        emit(stage,'passed')
        return {'ok':True,'stage':'complete',**result,'opening':opening,'navigation':statuses}
    except StageFailure as exc:
        return {'ok':False,'stage':exc.stage,'reason':exc.code,'opening':opening,'navigation':statuses}
    except Exception as exc:
        # Never stringify browser exceptions: selectors may contain account identifiers.
        return {'ok':False,'stage':stage,'reason':type(exc).__name__,'opening':opening,'navigation':statuses}
    finally:context.close()

def main():
    started=time.monotonic();output=Path(os.environ.get('DIAGNOSTIC_OUTPUT','diagnostic.json'))
    try:
        rows=identities();mask_secrets(rows)
        year=int(os.environ.get('REPORT_YEAR') or datetime.now(ZoneInfo('Asia/Taipei')).year)
        if not 2020<=year<=2100:raise StageFailure('configuration','invalid_year')
        from playwright.sync_api import sync_playwright
        results=[]
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=True)
            try:
                for index,row in enumerate(rows,1):
                    emit('account','started',index=index)
                    result=run_account(browser,row['account'],row['password'],year)
                    result['browserMode']='standard-headless'
                    if result.get('stage')=='login_open' and result.get('reason')=='http_403':
                        # Controlled comparison on the same VM, before any credential was submitted.
                        # No fingerprint overrides, proxy, stealth, challenge interaction or cookie import.
                        emit('headed_comparison','started',index=index)
                        headed=pw.chromium.launch(headless=False)
                        try:comparison=run_account(headed,row['account'],row['password'],year)
                        finally:headed.close()
                        result['headedComparison']={'browserMode':'standard-headed',**comparison}
                        if comparison['ok']:result={**comparison,'browserMode':'standard-headed','headlessComparison':result}
                    results.append({'accountIndex':index,**result});emit(result['stage'],'passed' if result['ok'] else 'failed',index=index,reason=result.get('reason'))
            finally:browser.close()
        result={'ok':all(r['ok'] for r in results),'mode':'read-only-no-database','year':year,'results':results,'seconds':round(time.monotonic()-started,1)}
    except StageFailure as exc:result={'ok':False,'stage':exc.stage,'reason':exc.code}
    except Exception as exc:result={'ok':False,'stage':'setup','reason':type(exc).__name__}
    output.write_text(json.dumps(result,ensure_ascii=True,indent=2),encoding='utf-8')
    print(json.dumps(result,ensure_ascii=True),flush=True)
    return 0 if result['ok'] else 1

if __name__=='__main__':raise SystemExit(main())
