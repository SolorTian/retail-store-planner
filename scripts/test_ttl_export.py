"""Read-only connectivity test. Never persist credentials, cookies or report data."""
import argparse
import http.client
import http.cookiejar
import io
import json
import os
import re
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from html import unescape
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

import openpyxl

BASE = 'https://ttl.unidyna.com'

class CompanyStageError(ValueError):
    def __init__(self, stage, status=None):
        self.stage = stage
        self.http_status = status
        super().__init__('Company request failed')

class LoginFields(HTMLParser):
    def __init__(self):
        super().__init__()
        self.fields = {}
    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == 'input' and fields.get('name') in ('ci_csrf_token', 'com_name'):
            self.fields[fields['name']] = fields.get('value', '')

def company_destination(url):
    parts = urllib.parse.urlsplit(url)
    return parts.scheme == 'https' and parts.netloc == 'ttl.unidyna.com'

class CompanyRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not company_destination(urllib.parse.urljoin(req.full_url, newurl)):
            raise ValueError('stage:unexpected_redirect')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def company_session(account, password):
    session = urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()), CompanyRedirect()
    )

    def request(path, data=None):
        target = urllib.parse.urljoin(BASE, path)
        route = urllib.parse.urlsplit(target).path
        stage = ('login_submit' if data is not None else 'login_open') if route == '/ubmsys/login' else ('company_context' if route == '/ubmsys_ajax/chkCompany' else ('export_download' if '/lists/channel_store/' in route else 'report_open'))
        if not company_destination(target):
            raise ValueError('stage:destination_mismatch')
        req = urllib.request.Request(
            target,
            data=urllib.parse.urlencode(data).encode() if data is not None else None,
            headers={
                'User-Agent': 'Mozilla/5.0',
                'Referer': BASE + '/ubmsys/login',
            },
        )
        # Only retry reads. Never replay the credential-submit POST automatically.
        attempts = 3 if data is None else 1
        for attempt in range(attempts):
            try:
                with session.open(req, timeout=60) as response:
                    if not company_destination(response.url):
                        raise ValueError('stage:unexpected_redirect')
                    return response.url, response.read()
            except urllib.error.HTTPError as exc:
                if exc.code not in (429, 500, 502, 503, 504):
                    raise CompanyStageError(stage, exc.code) from None
                if attempt + 1 == attempts:
                    raise CompanyStageError(stage, exc.code) from None
            except (
                http.client.IncompleteRead,
                http.client.RemoteDisconnected,
                urllib.error.URLError,
                TimeoutError,
                socket.timeout,
                ConnectionError,
            ):
                if attempt + 1 == attempts:
                    raise CompanyStageError(stage) from None
            time.sleep(attempt + 1)

    _, login_body = request('/ubmsys/login')
    fields = LoginFields()
    fields.feed(login_body.decode('utf-8', errors='replace'))
    _, context_body = request('/ubmsys_ajax/chkCompany', {'com_ename': 'ttl'})
    try:
        context = json.loads(context_body)
        company = context['data']['com_ename']
        if context.get('success') is not True or not isinstance(company, str) or not 1 <= len(company) <= 200 or any(c in company for c in '\r\n'):
            raise ValueError()
    except (ValueError, TypeError, KeyError):
        raise ValueError('stage:company_context_invalid') from None

    _, post_body = request(
        '/ubmsys/login',
        {
            'com_name': company,
            'user_account': account,
            'user_pwd': password,
            'ci_csrf_token': fields.fields.get('ci_csrf_token', ''),
        },
    )
    post_html = post_body.decode('utf-8', errors='replace')
    if re.search(r'(?:id|name)\s*=\s*["\']user_pwd["\']', post_html):
        raise ValueError('stage:login_rejected')
    return request


def download_report(account, password, year):
    request = company_session(account, password)
    url, body = request('/ubmsys_report_location/lists?str_date=' + str(year))
    page = body.decode('utf-8', errors='replace')
    if '/login' in url or re.search(r'(?:id|name)\s*=\s*["\']user_pwd["\']', page):
        raise ValueError('stage:report_page_redirected_to_login')
    links = re.findall(r'href=["\']([^"\']+)["\']', page)
    path = next((unescape(x) for x in links if '/lists/channel_store/1?' in x), None)
    if not path:
        raise ValueError('stage:export_link_not_found')
    split = urllib.parse.urlsplit(path)
    query = urllib.parse.parse_qs(split.query, keep_blank_values=True)
    query['str_date'] = [str(year)]
    path = urllib.parse.urlunsplit(
        (split.scheme, split.netloc, split.path, urllib.parse.urlencode(query, doseq=True), '')
    )
    _, data = request(path)
    if not data.startswith(b'PK'):
        raise ValueError('stage:not_xlsx_workbook')
    return data


def validate_report(data):
    workbook = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    try:
        rows = list(workbook.active.iter_rows(values_only=True))
        header_index = next((i for i, r in enumerate(rows[:10]) if '店家代碼' in r), None)
        if header_index is None:
            raise ValueError('stage:report_column_mismatch')
        header = rows[header_index]
        code_index = header.index('店家代碼')
        subheader = rows[header_index + 1]
        actual_columns = [i for i, v in enumerate(subheader) if str(v or '').strip() == '實訪']
        if len(actual_columns) < 12:
            raise ValueError('stage:report_missing_visit_columns')
        records = {}
        for row in rows[header_index + 2:]:
            code = str(row[code_index] or '').strip()
            if not code:
                continue
            visits = [int(row[i] or 0) for i in actual_columns[:12]]
            if any(v < 0 for v in visits):
                raise ValueError('stage:invalid_visit_count')
            records[code] = visits
        if not records:
            raise ValueError('stage:report_zero_valid_stores')
        return len(records)
    finally:
        workbook.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--year', type=int, default=datetime.now(ZoneInfo('Asia/Taipei')).year)
    args = parser.parse_args()
    account, password = os.environ.get('TTL_ACCOUNT'), os.environ.get('TTL_PASSWORD')
    if not account or not password:
        print('Test not started: company test credentials are not configured.', file=sys.stderr)
        return 1
    if not 2020 <= args.year <= 2100:
        raise ValueError('Invalid year')
    count = validate_report(download_report(account, password, args.year))
    print(f'PASS: independent login, XLSX export and 12 monthly actual-visit columns verified; {count} valid stores.')
    return 0

if __name__ == '__main__':
    try:
        sys.exit(main())
    except CompanyStageError as exc:
        print(f'Company diagnostic: stage={exc.stage}; HTTP={exc.http_status or "none"}', file=sys.stderr)
        sys.exit(1)
    except Exception:
        print('Test failed: company login/export or workbook validation did not complete.', file=sys.stderr)
        sys.exit(1)
