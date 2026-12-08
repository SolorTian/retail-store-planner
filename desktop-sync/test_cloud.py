import json
import tempfile
import threading
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch
import cloud_bridge
import cloud_report

class CloudTests(unittest.TestCase):
    def test_windows_token_roundtrip_and_plaintext_not_saved(self):
        value = b'test-session-not-a-real-credential'
        encrypted = cloud_bridge.protect(value)
        self.assertNotIn(value, encrypted)
        self.assertEqual(cloud_bridge.protect(encrypted, decrypt=True), value)

    def test_pairing_rejection_does_not_replace_existing_session(self):
        bridge = object.__new__(cloud_bridge.CloudBridge)
        bridge.lock = threading.RLock()
        bridge.session = {'old': 'session'}
        bridge.rpc = Mock(side_effect=PermissionError('not administrator'))
        bridge.persist = Mock()
        with self.assertRaises(PermissionError):
            bridge.pair({'access_token': 'x' * 40, 'refresh_token': 'y' * 40, 'expires_at': 9999999999})
        self.assertEqual(bridge.session, {'old': 'session'})
        bridge.persist.assert_not_called()

    def test_refresh_token_is_rotated_and_persisted(self):
        bridge = object.__new__(cloud_bridge.CloudBridge)
        bridge.lock = threading.RLock()
        bridge.session = {'access_token': 'old', 'refresh_token': 'old-refresh', 'expires_at': 0}
        bridge.request = Mock(return_value={'access_token': 'new', 'refresh_token': 'new-refresh', 'expires_at': 9999999999})
        bridge.persist = Mock()
        self.assertEqual(bridge.token(), 'new')
        self.assertEqual(bridge.session['refresh_token'], 'new-refresh')
        bridge.persist.assert_called_once()

    def test_short_opaque_refresh_token_is_verified_by_server(self):
        bridge = object.__new__(cloud_bridge.CloudBridge)
        bridge.lock = threading.RLock()
        bridge.session = None
        bridge.rpc = Mock(return_value={'enabled': False})
        bridge.persist = Mock()
        bridge.status = {}
        bridge.pair({'access_token': 'x'*100, 'refresh_token': 'short-token1', 'expires_at': 9999999999})
        bridge.rpc.assert_called_once_with('heartbeat')
        bridge.persist.assert_called_once()

    def test_cloud_success_requires_matching_database_receipt(self):
        for saved_receipt, should_succeed in [({'wrong': True}, False), ({'visits': {'sourceAt': 'test'}}, True)]:
            with self.subTest(success=should_succeed), tempfile.TemporaryDirectory() as folder:
                path = Path(folder)
                expected = {'visits': {'sourceAt': 'test'}}
                docs = [{'bucket': 'settings', 'id': 'syncReceipt', 'data': expected}]
                bridge = SimpleNamespace(progress=Mock(), status={}, rpc=Mock(return_value={'saved': True, 'id': 'job-1', 'receipt': saved_receipt}))
                def export(page, account, period, kind, file): file.write_bytes(b'fixture')
                app = SimpleNamespace(CLOUD=bridge, STOP=threading.Event(), DOWNLOADS=path,
                                      account_id=lambda a:'1111247', export_one=export, note=Mock())
                account = {'account': '1111247@ttl.com', 'name': 'test'}
                job = {'id': 'job-1', 'lease': 'lease', 'period': '2026-12'}
                with patch.object(cloud_report, 'parse_customers', return_value=[{'code': 'A'}]), \
                     patch.object(cloud_report, 'parse_items', return_value=[{'code': 'A'}]), \
                     patch.object(cloud_report, 'collect_work_details', return_value={'items': []}), \
                     patch.object(cloud_report, 'parse_fuel', return_value={}), \
                     patch.object(cloud_report, 'parse_offsets', return_value={}), \
                     patch.object(cloud_report, 'prepare_documents', return_value=docs):
                    if should_succeed:
                        cloud_report.run_cloud_job(app, None, account, job, path)
                        self.assertTrue(json.loads((path/'manifest.json').read_text('utf8'))['savedToCloud'])
                    else:
                        with self.assertRaisesRegex(ValueError, '雲端回存'):
                            cloud_report.run_cloud_job(app, None, account, job, path)
                        self.assertFalse((path/'manifest.json').exists())
                    successful = [args for args in app.note.call_args_list if args.args[1] == '已完成']
                    self.assertEqual(bool(successful), should_succeed)

    def test_failed_export_never_uploads_a_partial_snapshot(self):
        with tempfile.TemporaryDirectory() as folder:
            bridge=SimpleNamespace(progress=Mock(),rpc=Mock())
            app=SimpleNamespace(CLOUD=bridge,STOP=threading.Event(),DOWNLOADS=Path(folder),account_id=lambda a:'1111247',export_one=Mock(side_effect=ValueError('failed download')),note=Mock())
            with self.assertRaisesRegex(ValueError,'failed download'):
                cloud_report.run_cloud_job(app,None,{'account':'1111247@ttl.com'}, {'period':'2026-12'},Path(folder))
            bridge.rpc.assert_not_called()

if __name__ == '__main__': unittest.main()
