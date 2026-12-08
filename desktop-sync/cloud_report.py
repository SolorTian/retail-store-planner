"""Normal browser exports, existing parsers, and atomic cloud publication."""
import calendar
import json
import re
import sys
import time
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'reporting'))
from sync_ttl_customers import parse_customers
from sync_ttl_visits import parse_items
from sync_ttl_work import parse_work, scope_work_export, parse_checkin_detail, work_range
from sync_ttl_fuel import parse_fuel
from sync_ttl_offsets import parse_offsets, offset_range
from sync_global_daily import prepare_documents

def anchor_day(period):
    year, month = map(int, period.split('-'))
    today = datetime.now(ZoneInfo('Asia/Taipei')).date()
    return min(today, date(year, month, calendar.monthrange(year, month)[1])).isoformat()

def collect_work_details(app, page, raw, staff, progress):
    snapshot = parse_work(scope_work_export(raw, staff))
    rows = [row for row in snapshot['items'] if row['checkInAt'] or row['completedAt']]
    deadline = time.monotonic() + 480
    missing = 0
    for index, row in enumerate(rows):
        if app.STOP.is_set():
            raise ValueError('已停止，原資料保留')
        if time.monotonic() > deadline:
            missing += len(rows) - index
            break
        if index % 20 == 0:
            progress('工作打卡明細 ' + str(index) + '／' + str(len(rows)))
        # A missing detail is unknown evidence, never a fabricated normal GPS point.
        app.navigate(page, '/ubmsys_task_message/lists/' + row['id'])
        detail = parse_checkin_detail(page.content(), row['owner'])
        if not detail:
            missing += 1
            continue
        detail['gpsCheckInAt'] = detail.get('checkInAt')
        if row['name'].strip() != '臨時點':
            detail.pop('checkInAt', None)
        row.update(detail)
    snapshot['detailUnknownCount'] = missing
    return snapshot

def run_cloud_job(app, page, account, job, folder):
    cloud = app.CLOUD
    progress = lambda message: cloud.progress(job, message)
    period = job['period']
    year, month = map(int, period.split('-'))
    staff = app.account_id(account['account'])
    files = []
    def read(kind, selected_period, label):
        if app.STOP.is_set():
            raise ValueError('已停止，原資料保留')
        progress(label)
        path = folder / (kind + '-' + selected_period + '.xlsx')
        app.export_one(page, account, selected_period, kind, path)
        files.append({'kind': kind, 'label': label, 'ok': True, 'file': str(path.relative_to(app.DOWNLOADS))})
        app.note(account, '同步中', label, files=list(files), step=len(files), total=6)
        return path.read_bytes()
    customers = parse_customers(read('customers', period, '讀取客戶與座標'), owner_staff=staff)
    visits = parse_items(read('visits', period, '讀取年度拜訪次數'))
    owned = {row['code'] for row in customers}
    visits = [row for row in visits if row['code'] in owned]
    raw_work = read('work', period, '讀取近兩月工作')
    work = collect_work_details(app, page, raw_work, staff, progress)
    start, _ = work_range(year, month)
    fuels = {}
    for fuel_period in (start.strftime('%Y-%m'), period):
        fy, fm = map(int, fuel_period.split('-'))
        fuels[fuel_period] = parse_fuel(read('fuel', fuel_period, '讀取 ' + fuel_period + ' 油料里程'), account['account'], fy, fm)
    offsets = parse_offsets(read('offsets', period, '讀取定位偏移報表'), year, month)
    progress('驗證資料與準備回存')
    documents = prepare_documents(anchor_day(period), account['account'], customers, visits, work, fuels, offsets)
    progress('回存網站並核對雲端紀錄')
    # Retry only this idempotent, lease-fenced publication after an ambiguous network response.
    result = None
    for attempt in range(2):
        try:
            result = cloud.rpc('publish', id=job['id'], lease=job['lease'], documents=documents)
            break
        except (OSError, TimeoutError):
            if attempt:
                raise
    expected = next(item['data'] for item in documents if item['bucket'] == 'settings' and item['id'] == 'syncReceipt')
    if not result or result.get('saved') is not True or result.get('id') != job['id'] or result.get('receipt') != expected:
        raise ValueError('雲端回存尚未核對完成，請查看網站更新狀況')
    manifest = {'account': account['account'], 'period': period, 'job': job['id'], 'complete': True,
                'savedToCloud': True, 'detailUnknownCount': work.get('detailUnknownCount', 0), 'results': files}
    (folder / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    app.note(account, '已完成', '已回存並核對網站資料' + ('；部分打卡明細無法判定' if manifest['detailUnknownCount'] else ''),
             files=files, step=6, total=6, lastSuccess=datetime.now().isoformat())
    cloud.status['message'] = account['name'] + '：已回存並核對網站資料'
