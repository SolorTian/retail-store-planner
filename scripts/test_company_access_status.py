"""Offline tests for report-sync failure classification."""
import unittest
from urllib.error import HTTPError

from sync_global_daily import ExportStageFailure, export_stage
from sync_ttl_visits import safe_sync_failure


def access_error(url, status):
    return HTTPError(url, status, 'sensitive upstream text', None, None)


def raise_error(error):
    raise error


class CompanyAccessStatusTests(unittest.TestCase):
    def test_company_401_and_403_are_reported_without_upstream_details(self):
        for status in (401, 403):
            with self.subTest(status=status):
                error = access_error('https://ttl.unidyna.com/ubmsys/login?private=example', status)
                failure = safe_sync_failure(error)
                self.assertEqual(failure['code'], 'company_http_' + str(status))
                self.assertIn('未更新報表', failure['message'])
                self.assertNotIn('private', str(failure))
                self.assertNotIn('sensitive', str(failure))
                with self.assertRaises(ExportStageFailure) as ctx:
                    export_stage('customers', lambda: raise_error(error))
                self.assertEqual(ctx.exception.stage, 'customers')
                self.assertEqual(ctx.exception.kind, failure['code'])

    def test_other_hosts_and_statuses_are_not_company_access_denials(self):
        for url, status in (
            ('https://example.test/ubmsys/login', 403),
            ('https://ttl.unidyna.com.example.test/', 403),
            ('https://ttl.unidyna.com/ubmsys/login', 503),
        ):
            with self.subTest(url=url, status=status):
                self.assertEqual(safe_sync_failure(access_error(url, status))['code'], 'sync_failed')

    def test_success_and_existing_classification_remain_unchanged(self):
        self.assertEqual(export_stage('customers', lambda: ['sample']), ['sample'])
        self.assertEqual(safe_sync_failure(ValueError('Company login failed'))['code'], 'company_login')


if __name__ == '__main__':
    unittest.main()
