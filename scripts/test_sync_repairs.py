import base64
import io
import json
import os
import unittest
import urllib.error
import urllib.parse
from unittest.mock import patch

import openpyxl
import test_ttl_export as login
import sync_ttl_visits as sync
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

class Response:
    def __init__(self, body):
        self.url = login.BASE + '/ubmsys/login'
        self.body = body
    def __enter__(self): return self
    def __exit__(self, *args): pass
    def read(self): return self.body

class Session:
    def __init__(self, context=None, reject=False):
        self.calls = []
        self.context = context if context is not None else {'success': True, 'data': {'com_ename': 'resolved-company'}}
        self.reject = reject
    def open(self, req, timeout):
        self.calls.append(req)
        if len(self.calls) == 1:
            return Response(b"<input value='token&amp;value' name='ci_csrf_token'>")
        if len(self.calls) == 2:
            return Response(json.dumps(self.context).encode())
        if self.reject:
            raise urllib.error.HTTPError(req.full_url, 403, 'denied', {}, io.BytesIO())
        return Response(b'<div>logged in</div>')

class LoginTests(unittest.TestCase):
    def test_company_context_and_attribute_order(self):
        session = Session()
        with patch.object(login.urllib.request, 'build_opener', return_value=session):
            login.company_session('fake-account', 'fake-password')
        self.assertTrue(session.calls[1].full_url.endswith('/ubmsys_ajax/chkCompany'))
        data = urllib.parse.parse_qs(session.calls[2].data.decode())
        self.assertEqual(data['com_name'], ['resolved-company'])
        self.assertEqual(data['ci_csrf_token'], ['token&value'])

    def test_invalid_context_never_submits_credentials(self):
        session = Session(context={'success': False})
        with patch.object(login.urllib.request, 'build_opener', return_value=session):
            with self.assertRaisesRegex(ValueError, 'company_context_invalid'):
                login.company_session('fake-account', 'fake-password')
        self.assertEqual(len(session.calls), 2)
        self.assertTrue(all(b'fake-password' not in (req.data or b'') for req in session.calls))

    def test_credential_post_is_not_retried(self):
        session = Session(reject=True)
        with patch.object(login.urllib.request, 'build_opener', return_value=session):
            with self.assertRaises(login.CompanyStageError) as error:
                login.company_session('fake-account', 'fake-password')
        self.assertEqual(error.exception.stage, 'login_submit')
        self.assertEqual(len(session.calls), 3)

    def test_cross_origin_and_plain_http_are_rejected(self):
        handler = login.CompanyRedirect()
        request = urllib.request.Request(login.BASE + '/ubmsys/login')
        for url in ['http://ttl.unidyna.com/login', 'https://example.invalid/login']:
            with self.assertRaisesRegex(ValueError, 'unexpected_redirect'):
                handler.redirect_request(request, None, 302, '', {}, url)

class ResultTests(unittest.TestCase):
    def test_new_errors_are_classified(self):
        for reason, code in [('stage:login_rejected', 'company_login'), ('stage:export_link_not_found', 'company_export'), ('stage:not_xlsx_workbook', 'company_format')]:
            with self.subTest(reason=reason):
                self.assertEqual(sync.safe_sync_failure(ValueError(reason))['code'], code)

    def test_public_diagnostic_does_not_log_arbitrary_text(self):
        self.assertNotIn('PRIVATE_SAMPLE_123', sync.safe_reason_tag(ValueError('PRIVATE_SAMPLE_123')))

    def workbook(self, second_name='Store', second_visits=1):
        book = openpyxl.Workbook()
        sheet = book.active
        sheet.append(['店家代碼', '店家名稱'] + ['月份'] * 12)
        sheet.append(['', ''] + ['實訪'] * 12)
        sheet.append(['CODE-1', 'Store'] + [1] * 12)
        sheet.append(['CODE-1', second_name] + [second_visits] * 12)
        out = io.BytesIO()
        book.save(out)
        book.close()
        return out.getvalue()

    def test_identical_duplicates_can_be_deduplicated(self):
        self.assertEqual(len(sync.parse_items(self.workbook())), 1)

    def test_conflicting_duplicate_name_or_visits_is_rejected(self):
        for name, visits in [('Different Store', 1), ('Store', 2)]:
            with self.assertRaisesRegex(ValueError, 'Conflicting duplicate customer code'):
                sync.parse_items(self.workbook(name, visits))

    def test_supplemental_failure_never_publishes_success(self):
        env = {'REPORT_YEAR': '2026', 'SYNC_PUBLIC_KEY': 'test', 'SYNC_REQUEST_ID': 'a' * 32,
               'GITHUB_RUN_ID': '1', 'SYNC_DATASET': 'work', 'SYNC_MONTH': '12'}
        for section in ('fuel', 'offsets'):
            with self.subTest(section=section), patch.dict(os.environ, env), \
                 patch.object(sync, 'encrypt_result'), patch.object(sync, 'publish_result') as publish, \
                 patch.object(sync, 'decrypt_credential', return_value=('fake-account', 'fake-password')), \
                 patch.object(sync, 'download_work', return_value=b'work'), \
                 patch.object(sync, 'parse_work', return_value={'items': [], 'columns': []}), \
                 patch.object(sync, 'download_fuel', return_value=b'fuel'), \
                 patch.object(sync, 'parse_fuel', return_value={}), \
                 patch.object(sync, 'download_offsets', return_value=b'offsets'), \
                 patch.object(sync, 'parse_offsets', return_value={}):
                with patch.object(sync, 'download_' + section, side_effect=login.CompanyStageError('report_open', 403)):
                    with self.assertRaises(sync.SupplementalExportError) as error:
                        sync.main()
                failure = sync.safe_sync_failure(error.exception)
                self.assertEqual(failure['code'], 'work_incomplete')
                self.assertEqual(failure['httpStatus'], 403)
                publish.assert_not_called()

    def test_encrypted_failure_is_browser_compatible(self):
        private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        public = base64.b64encode(private.public_key().public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)).decode()
        request_id = 'a' * 32
        failure = sync.safe_sync_failure(login.CompanyStageError('company_context', 403))
        envelope = sync.encrypt_result([], 2026, request_id, public, '1', error=failure)
        decode = base64.b64decode
        secret = private.decrypt(decode(envelope['wrappedKey']), padding.OAEP(mgf=padding.MGF1(hashes.SHA256()), algorithm=hashes.SHA256(), label=None))
        data = json.loads(AESGCM(secret).decrypt(decode(envelope['iv']), decode(envelope['ciphertext']), ('visit-sync:' + request_id + ':2026').encode()))
        self.assertEqual(data['error'], failure)
        self.assertEqual(data['items'], [])
        self.assertNotIn('公司', json.dumps(envelope, ensure_ascii=False))

if __name__ == '__main__':
    unittest.main()
