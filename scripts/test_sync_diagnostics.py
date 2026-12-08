import io
import os
import subprocess
import sys
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch
import test_ttl_export as export

class DiagnosticsTests(unittest.TestCase):
    def test_entrypoint_cannot_pass_without_credentials(self):
        env = dict(os.environ)
        env.pop('TTL_ACCOUNT', None)
        env.pop('TTL_PASSWORD', None)
        result = subprocess.run([sys.executable, str(Path(export.__file__))], env=env, capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn(b'PASS:', result.stdout)

    def test_denied_login_page_stops_before_credentials(self):
        class Session:
            calls = []
            def open(self, request, timeout):
                self.calls.append(request)
                raise urllib.error.HTTPError(request.full_url, 403, 'denied', {}, io.BytesIO())
        session = Session()
        with patch.object(export.urllib.request, 'build_opener', return_value=session):
            with self.assertRaises(export.CompanyStageError) as caught:
                export.company_session('test-account', 'test-password')
        self.assertEqual(caught.exception.stage, 'login_open')
        self.assertEqual(caught.exception.http_status, 403)
        self.assertEqual(len(session.calls), 1)
        self.assertIsNone(session.calls[0].data)
        self.assertNotIn('test-password', str(caught.exception))

if __name__ == '__main__':
    unittest.main()
