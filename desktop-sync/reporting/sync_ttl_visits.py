"""Export visits in memory; publish only browser-key-encrypted results."""
import base64
import gzip
import io
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
import openpyxl
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from test_ttl_export import download_report, CompanyStageError
from sync_ttl_customers import download_customers, parse_customers
from sync_ttl_work import download_work, parse_work, work_range
from sync_ttl_fuel import download_fuel, parse_fuel
from sync_ttl_offsets import download_offsets, parse_offsets

REPO = 'SolorTian/retail-store-planner'
RESULT_BRANCH = 'visit-sync-results'

class SupplementalExportError(ValueError):
    def __init__(self, dataset, cause):
        self.dataset = dataset
        self.cause = cause
        super().__init__('Supplemental export failed')


def parse_items(data):
    workbook = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    try:
        rows = list(workbook.active.iter_rows(values_only=True))
        h = next(i for i, row in enumerate(rows[:10]) if '店家代碼' in row)
        header, sub = rows[h], rows[h + 1]
        actual = [i for i, x in enumerate(sub) if str(x or '').strip() == '實訪'][:12]
        if len(actual) != 12:
            raise ValueError('Invalid monthly columns')
        fields = {
            'code': ['店家代碼'],
            'name': ['店家名稱'],
            'type': ['店家型態名稱', '店家型態'],
            'channel': ['通路別'],
            'status': ['營業狀態', '狀態'],
            'grade': ['店家階級', '階級'],
        }
        indices = {
            k: next((header.index(n) for n in names if n in header), None)
            for k, names in fields.items()
        }
        if indices['code'] is None or indices['name'] is None:
            raise ValueError('Invalid store columns')
        by_code = {}
        for row in rows[h + 2:]:
            item = {k: str(row[i] or '').strip() if i is not None else '' for k, i in indices.items()}
            if len(row) > 4 and '結束營業' in re.sub(r'\s+', '', str(row[4] or '')):
                item['status'] = '結束營業'
            if not item['code']:
                continue
            item['visits'] = [int(row[i] or 0) for i in actual]
            if any(v < 0 or v > 100000 for v in item['visits']):
                raise ValueError('Invalid visit count')
            previous = by_code.get(item['code'])
            if previous is not None and previous != item:
                raise ValueError('Conflicting duplicate customer code')
            by_code[item['code']] = item
        if not by_code:
            raise ValueError('Empty report')
        return list(by_code.values())
    finally:
        workbook.close()


def encrypt_result(
    items,
    year,
    request_id,
    public_key,
    run_id,
    dataset='visits',
    customers=None,
    account=None,
    work=None,
    month=None,
    error=None,
):
    if not re.fullmatch(r'[a-f0-9]{32}', request_id):
        raise ValueError('Invalid request ID')
    key = serialization.load_der_public_key(base64.b64decode(public_key, validate=True))
    if not isinstance(key, rsa.RSAPublicKey) or key.key_size < 2048 or key.key_size > 4096:
        raise ValueError('Invalid public key')
    aad = f'visit-sync:{request_id}:{year}'.encode()
    payload = {
        'version': 1,
        'year': year,
        'requestId': request_id,
        'dataset': dataset,
        'updatedAt': datetime.now(timezone.utc).isoformat(),
        'items': items,
    }
    if error is not None:
        payload['error'] = error
    if customers is not None:
        payload['customers'] = customers
        payload['customerSnapshot'] = True
    if work is not None:
        payload['work'] = work
        payload['workSnapshot'] = True
        payload['workMonth'] = month
        start, end = work_range(year, month)
        payload['workRangeStart'] = start.strftime('%Y-%m-%d')
        payload['workRangeEnd'] = end.strftime('%Y-%m-%d')
    if account is not None:
        payload['accountLabel'] = account
    data = json.dumps(payload, ensure_ascii=False).encode()
    secret = AESGCM.generate_key(bit_length=256)
    iv = os.urandom(12)
    cipher = AESGCM(secret).encrypt(iv, data, aad)
    wrapped = key.encrypt(
        secret,
        padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None),
    )
    b64 = lambda x: base64.b64encode(x).decode()
    return {
        'version': 1,
        'requestId': request_id,
        'year': year,
        'runId': str(run_id),
        'iv': b64(iv),
        'wrappedKey': b64(wrapped),
        'ciphertext': b64(cipher),
    }


def publish_result(result):
    token = os.environ['GITHUB_TOKEN']
    if os.environ.get('GITHUB_REPOSITORY') != REPO:
        raise ValueError('Unexpected repository')

    def api(path, data=None, method='GET'):
        req = urllib.request.Request(
            'https://api.github.com/repos/' + REPO + path,
            data=json.dumps(data).encode() if data is not None else None,
            method=method,
            headers={
                'Authorization': 'Bearer ' + token,
                'Accept': 'application/vnd.github+json',
                'X-GitHub-Api-Version': '2022-11-28',
                'User-Agent': 'RetailStorePlannerSync/1.0',
            },
        )
        with urllib.request.urlopen(req, timeout=45) as r:
            return json.load(r)

    try:
        api('/git/ref/heads/' + RESULT_BRANCH)
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
        sha = api('/git/ref/heads/main')['object']['sha']
        try:
            api('/git/refs', {'ref': 'refs/heads/' + RESULT_BRANCH, 'sha': sha}, 'POST')
        except urllib.error.HTTPError as creation_error:
            if creation_error.code != 422:
                raise
            api('/git/ref/heads/' + RESULT_BRANCH)
    content = base64.b64encode(json.dumps(result, separators=(',', ':')).encode()).decode()
    api(
        '/contents/visit-sync-results/' + result['requestId'] + '.json',
        {'message': 'Store encrypted visit sync result', 'content': content, 'branch': RESULT_BRANCH},
        'PUT',
    )


def decrypt_credential():
    try:
        blob = json.loads(os.environ['SYNC_CREDENTIAL_BLOB'])
    except Exception as exc:
        raise ValueError('Invalid credential blob JSON') from exc
    uid = os.environ['SYNC_USER_ID']
    try:
        private_key = serialization.load_pem_private_key(
            os.environ['TTL_CREDENTIAL_PRIVATE_KEY'].encode(),
            password=None,
        )
    except Exception as exc:
        raise ValueError('Invalid credential private key') from exc
    try:
        decode = lambda x: base64.b64decode(x, validate=True)
        secret = private_key.decrypt(
            decode(blob['wrappedKey']),
            padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None),
        )
        credential = json.loads(
            AESGCM(secret)
            .decrypt(decode(blob['iv']), decode(blob['ciphertext']), ('ttl-credential:' + uid).encode())
            .decode('utf-8')
        )
    except Exception as exc:
        raise ValueError('Credential decrypt failed') from exc
    if credential.get('version') != 1 or credential.get('uid') != uid:
        raise ValueError('Invalid credential owner')
    account, password = credential['account'], credential['password']
    if not account or not password or any(c in account + password for c in '\r\n'):
        raise ValueError('Invalid credential')
    return account, password


def main():
    year = int(os.environ['REPORT_YEAR'])
    if not 2020 <= year <= 2100:
        raise ValueError('Invalid report year')
    public = os.environ['SYNC_PUBLIC_KEY']
    request_id = os.environ['SYNC_REQUEST_ID']
    dataset = os.environ.get('SYNC_DATASET', 'visits')
    if dataset not in ('visits', 'customers', 'all', 'work', 'fuel'):
        raise ValueError('Invalid dataset')
    # Validate the supplied key before logging into the company service.
    encrypt_result([], year, request_id, public, os.environ['GITHUB_RUN_ID'])
    account, password = decrypt_credential()
    print('::add-mask::' + account.replace('%', '%25'))
    print('::add-mask::' + password.replace('%', '%25'))
    items = parse_items(download_report(account, password, year)) if dataset in ('visits', 'all') else []
    customers = (
        parse_customers(download_customers(account, password))
        if dataset in ('customers', 'all')
        else None
    )
    month = int(os.environ.get('SYNC_MONTH') or datetime.now(timezone.utc).month)
    if not 1 <= month <= 12:
        raise ValueError('Invalid month')
    work = (
        parse_work(download_work(account, password, year, month, owner_staff=account.split('@')[0]))
        if dataset == 'work'
        else None
    )
    if dataset == 'fuel':
        work = {
            'items': [],
            'columns': [],
            'fuel': parse_fuel(download_fuel(account, password, year, month), account, year, month),
        }
    if dataset == 'work' and work is not None:
        for name, download, parse in [('fuel', download_fuel, parse_fuel), ('offsets', download_offsets, parse_offsets)]:
            try:
                source = download(account, password, year, month)
                parsed = parse(source, account, year, month) if name == 'fuel' else parse(source, year, month)
                if name == 'offsets':
                    work['offsetsGzip'] = base64.b64encode(
                        gzip.compress(
                            json.dumps(parsed, ensure_ascii=False, separators=(',', ':')).encode(),
                            mtime=0,
                        )
                    ).decode()
                else:
                    work[name] = parsed
            except Exception as extra_error:
                # Do not publish a successful snapshot with missing required sections.
                raise SupplementalExportError(name, extra_error) from None
    result = encrypt_result(
        items, year, request_id, public, os.environ['GITHUB_RUN_ID'], dataset, customers, account, work, month
    )
    publish_result(result)
    print(
        f'Encrypted planner update delivered: {len(items)} visit records, {len(customers or [])} customer records, {year}.'
    )
    return 0


def safe_sync_failure(exc):
    if isinstance(exc, SupplementalExportError):
        failure = safe_sync_failure(exc.cause)
        section = {'fuel': '油料', 'offsets': '定位偏移'}.get(exc.dataset, '附屬')
        return {**failure, 'code': 'work_incomplete',
                'message': '工作資料更新未完成：' + section + '資料失敗；' + failure['message']}
    if isinstance(exc, CompanyStageError):
        labels = {'login_open': '開啟業務王登入頁', 'company_context': '確認公司登入環境', 'login_submit': '送出業務王登入', 'report_open': '開啟公司報表', 'export_download': '下載公司報表'}
        stage = exc.stage if exc.stage in labels else 'report_open'
        status = exc.http_status
        suffix = f'（HTTP {status}）' if status else '（連線中斷）'
        return {'code': 'company_request', 'stage': stage, 'httpStatus': status,
                'message': labels[stage] + '未完成' + suffix + '；原資料保留，尚未更新成功'}
    messages = {
        'stage:destination_mismatch': ('company_destination', '報表連結目的地不符，已停止更新，原資料保留'),
        'stage:unexpected_redirect': ('company_redirect', '公司網站重新導向目的地不符，已停止更新，原資料保留'),
        'stage:company_context_invalid': ('company_context', '無法確認公司登入環境，未送出帳號密碼'),
        'stage:login_rejected': ('company_login', '業務王未接受登入，原資料保留'),
        'stage:report_page_redirected_to_login': ('company_login', '報表頁面返回登入畫面，尚未取得報表'),
        'stage:export_link_not_found': ('company_export', '找不到拜訪報表匯出連結，原資料保留'),
        'stage:not_xlsx_workbook': ('company_format', '公司未傳回有效的拜訪 Excel，原資料保留'),
        'stage:report_column_mismatch': ('company_columns', '公司報表欄位不符，原資料保留'),
        'stage:report_missing_visit_columns': ('company_columns', '公司報表缺少月份訪次欄位，原資料保留'),
        'stage:invalid_visit_count': ('company_format', '公司報表訪次無效，原資料保留'),
        'stage:report_zero_valid_stores': ('company_empty', '公司傳回空白拜訪報表，原資料保留'),
        'Company response interrupted': ('company_connection', '公司回應中斷，唯讀下載重試後仍未完成，請稍後重試'),
        'Company login response interrupted': ('company_login_connection', '業務王登入連線中斷，請稍後重試'),
        'Company temporarily unavailable': ('company_unavailable', '公司服務暫時無法回應，請稍後重試'),
        'Company login failed': ('company_login', '業務王登入失敗，請確認帳號密碼與公司網站狀態'),
        'Company export link unavailable': ('company_export', '無法找到拜訪報表匯出功能，請確認帳號權限或公司頁面是否異動'),
        'Customer export link unavailable': ('company_export', '無法找到客戶匯出功能，請確認帳號權限或公司頁面是否異動'),
        'Work export unavailable': ('company_export', '無法找到工作匯出功能，請確認帳號權限或公司頁面是否異動'),
        'Export did not return an XLSX workbook': ('company_format', '公司未傳回有效的拜訪 Excel，請稍後重試'),
        'Customer export is not an XLSX workbook': ('company_format', '公司未傳回有效的客戶 Excel，請稍後重試'),
        'Work export not XLSX': ('company_format', '公司未傳回有效的工作 Excel，請稍後重試'),
        'Personal mileage row unavailable': ('fuel_personal', '找不到此帳號的個人里程合計，未使用營業所合計'),
        'Personal mileage owner mismatch': ('fuel_owner', '油資總表人員與登入帳號不符'),
        'Empty personal mileage report': ('fuel_empty', '所選月份沒有個人里程紀錄'),
        'Invalid request ID': ('request_invalid', '同步請求編號無效，請重新發起更新'),
        'Invalid public key': ('sync_key_invalid', '瀏覽器加密金鑰無效，請重新整理網頁後再試'),
        'Invalid report year': ('report_year_invalid', '報表年度設定無效，請重新整理網頁後再試'),
        'Invalid dataset': ('dataset_invalid', '同步資料類型無效，請重新發起更新'),
        'Invalid month': ('month_invalid', '同步月份設定無效，請重新整理網頁後再試'),
        'Credential decrypt failed': ('credential_decrypt', '業務王憑證解密失敗，請重新綁定業務王帳號'),
        'Invalid credential owner': ('credential_owner', '業務王帳號綁定不符，請重新設定帳號'),
        'Invalid credential': ('credential_invalid', '業務王登入憑證無效，請重新綁定帳號'),
        'Invalid credential blob JSON': ('credential_blob', '業務王憑證資料格式錯誤，請重新綁定帳號'),
        'Invalid credential private key': ('credential_key', '系統憑證私鑰設定異常，請聯絡管理者'),
        'Conflicting duplicate customer code': ('customer_duplicate', '公司客戶名冊有同代碼但不同資料的客戶，請先確認名冊'),
        'Empty customer roster': ('company_empty', '公司傳回空白客戶名冊，未覆蓋原資料'),
        'Empty report': ('company_empty', '公司傳回空白拜訪報表，未覆蓋原資料'),
    }
    text = str(exc) if isinstance(exc, ValueError) else ''
    if text in messages:
        code, message = messages[text]
    elif text in ('Invalid monthly columns', 'Invalid store columns', 'Invalid work header', 'Missing work columns'):
        code, message = 'company_columns', '公司報表欄位不符，未覆蓋原資料，請聯絡管理者'
    else:
        kind = type(exc).__name__
        if not re.fullmatch(r'[A-Za-z0-9_]{1,60}', kind):
            kind = 'Error'
        code, message = 'sync_failed', '公司報表處理未完成，請重試或聯絡管理者（' + kind + '）'
    return {'code': code, 'message': message}


def safe_reason_tag(exc):
    failure = safe_sync_failure(exc)
    # Never log arbitrary exception text, even after removing punctuation.
    return failure['code'] + ('_HTTP_' + str(failure['httpStatus']) if failure.get('httpStatus') else '')


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as exc:
        failure = safe_sync_failure(exc)
        print('Sync error category: ' + failure['code'], file=sys.stderr)
        print('Diagnostic detail: ' + safe_reason_tag(exc), file=sys.stderr)
        try:
            # The requesting browser alone can decrypt this explanation.
            envelope = encrypt_result(
                [],
                int(os.environ['REPORT_YEAR']),
                os.environ['SYNC_REQUEST_ID'],
                os.environ['SYNC_PUBLIC_KEY'],
                os.environ['GITHUB_RUN_ID'],
                os.environ.get('SYNC_DATASET', 'visits'),
                error=failure,
            )
            publish_result(envelope)
            print('Encrypted failure explanation delivered.', file=sys.stderr)
        except Exception as delivery_error:
            print('Failure explanation delivery did not complete: ' + type(delivery_error).__name__, file=sys.stderr)
        print('Visit sync failed. No unencrypted report was published.', file=sys.stderr)
        sys.exit(1)
