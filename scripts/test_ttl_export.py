"""Read-only connectivity test. Never persist credentials, cookies or report data."""
import argparse
import http.client
import http.cookiejar
import io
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
from zoneinfo import ZoneInfo

import openpyxl

BASE = 'https://ttl.unidyna.com'


def company_session(account, password):
    session = urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
    )

    def request(path, data=None):
        target = urllib.parse.urljoin(BASE, path)
        if urllib.parse.urlsplit(target).netloc != urllib.parse.urlsplit(BASE).netloc:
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
                    if urllib.parse.urlsplit(response.url).netloc != 'ttl.unidyna.com':
                        raise ValueError('stage:unexpected_redirect')
                    return response.url, response.read()
            except urllib.error.HTTPError as exc:
                if exc.code not in (429, 500, 502, 503, 504):
                    raise ValueError(f'stage:http_{exc.code}') from None
                if attempt + 1 == attempts:
                    raise ValueError(f'stage:http_{exc.code}_retry_exhausted') from None
            except (
                http.client.IncompleteRead,
                http.client.RemoteDisconnected,
                urllib.error.URLError,
                TimeoutError,
                socket.timeout,
                ConnectionError,
            ):
                if attempt + 1 == attempts:
                    raise ValueError('stage:network_interrupted') from None
            time.sleep(attempt + 1)

    _, login_body = request('/ubmsys/login')
    login_html = login_body.decode('utf-8', errors='replace')
    csrf_match = re.search(
        r'name=["\']ci_csrf_token["\'][^>]*value=["\']([^"\']*)["\']',
        login_html,
    )
    csrf_token = unescape(csrf_match.group(1)) if csrf_match else ''

    _, post_body = request(
        '/ubmsys/login',
        {
            'com_name': 'ttl',
            'user_account': account,
            'user_pwd': password,
            'ci_csrf_token': csrf_token,
        },
    )
    post_html = post_body.decode('utf-8', errors='replace')
    if 'id="user_pwd"' in post_html:
        raise ValueError('stage:login_rejected')
    return request


def download_report(account, password, year):
    request = company_session(account, password)
    url, body = request('/ubmsys_report_location/lists?str_date=' + str(year))
    page = body.decode('utf-8', errors='replace')
    if '/login' in url or 'id="user_pwd"' in page:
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
    account,
