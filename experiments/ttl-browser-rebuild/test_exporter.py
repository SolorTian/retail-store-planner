import io
import json
import unittest
from ttl_browser_export import company_url,identities,validate_export_link,parse_workbook,StageFailure

def workbook(months=True):
    import openpyxl
    book=openpyxl.Workbook();sheet=book.active
    sheet.append(['拜訪次數統計表'])
    sheet.append(['店家代碼','店家名稱']+[str(m)+'月' for m in range(1,13) if months])
    sheet.append(['DEMO-001','示範店家']+list(range(1,13)))
    data=io.BytesIO();book.save(data);book.close();return data.getvalue()

class ExporterTests(unittest.TestCase):
    def test_credentials_from_secret_only(self):
        self.assertEqual(identities({'TTL_ACCOUNT':'5555555@ttl.com','TTL_PASSWORD':'fixture'})[0]['account'],'5555555@ttl.com')
        self.assertEqual(len(identities({'TTL_ACCOUNTS_JSON':json.dumps([{'account':'5555555@ttl.com','password':'fixture'},{'account':'6666666@ttl.com','password':'fixture'}])})),2)
        for env in ({},{'TTL_ACCOUNT':'wrong','TTL_PASSWORD':'fixture'},{'TTL_ACCOUNTS_JSON':'not-json'},{'TTL_ACCOUNT':'5555555@ttl.com','TTL_PASSWORD':'line\nbreak'}):
            with self.assertRaises(StageFailure):identities(env)
    def test_origin_and_filters(self):
        self.assertEqual(company_url('/report'),'https://ttl.unidyna.com/report')
        for u in ('https://example.invalid/report','http://ttl.unidyna.com/report','https://ttl.unidyna.com.evil.invalid/','https://user:pass@ttl.unidyna.com/report'):
            with self.assertRaises(StageFailure):company_url(u)
        good='/report?user_id=9&str_date=2026'
        self.assertIn('user_id=9',validate_export_link(good,'9',2026,'https://ttl.unidyna.com/'))
        for link in ('/report?user_id=8&str_date=2026','/report?user_id=9&str_date=2025','/report?user_id=9&user_id=8&str_date=2026'):
            with self.assertRaises(StageFailure):validate_export_link(link,'9',2026,'https://ttl.unidyna.com/')
    def test_report_is_excel_with_real_columns(self):
        value=parse_workbook(workbook(),2026)
        self.assertTrue(value['storeRecordsParsed']);self.assertEqual(value['monthColumns'],12)
        self.assertNotIn('示範',json.dumps(value));self.assertNotIn('DEMO',json.dumps(value))
        with self.assertRaises(StageFailure):parse_workbook(b'<html>login</html>',2026)
        with self.assertRaises(StageFailure):parse_workbook(workbook(False),2026)

if __name__=='__main__':unittest.main()
