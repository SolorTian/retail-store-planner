import unittest,importlib.util,io,zipfile,tempfile
from pathlib import Path
spec=importlib.util.spec_from_file_location('syncapp',Path(__file__).with_name('app.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class Checks(unittest.TestCase):
 def test_destination(self):
  for p in ['https://evil.example/x','//evil.example/x','https://ttl.unidyna.com@evil.example/x','/foo\r\nbar','http://ttl.unidyna.com/x']:
   with self.assertRaises(ValueError):m.origin_url(p)
  self.assertEqual(m.origin_url('/ubmsys/system'),'https://ttl.unidyna.com/ubmsys/system')
 def test_dates(self):
  self.assertEqual(m.period_range('2026-01'),'2025-12-01 ~ 2026-01-31')
  self.assertEqual(m.period_range('2024-02'),'2024-01-01 ~ 2024-02-29')
 def test_identity(self):
  class L:
   def filter(self,**kw):return self
   def all_text_contents(self):return ['您好 田琰澤-1111247']
  class P:
   url='https://ttl.unidyna.com/ubmsys/system'
   def locator(self,*args):return L()
  self.assertTrue(m.normal_identity(P(),'1111247'));self.assertFalse(m.normal_identity(P(),'1071053'))
 def test_download_validation(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d)/'file.xlsx';p.write_text('<html>login</html>')
   with self.assertRaises(zipfile.BadZipFile):m.validate_xlsx(p)
   with zipfile.ZipFile(p,'w') as z:z.writestr('xl/workbook.xml','');z.writestr('xl/worksheets/sheet1.xml','')
   m.validate_xlsx(p)
 def test_account(self):
  self.assertEqual(m.account_id('1071053@ttl.com'),'1071053')
  with self.assertRaises(ValueError):m.account_id('../../file')
 def test_manual_login_updates_cached_url_before_identity_check(self):
  class P:
   url='https://ttl.unidyna.com/ubmsys/login'
   def locator(self,*args):return self
   def filter(self,**kw):return self
   def all_text_contents(self):self.url='https://ttl.unidyna.com/ubmsys/system';return ['您好 田琰澤-1111247']
  self.assertTrue(m.normal_identity(P(),'1111247'))
if __name__=='__main__':unittest.main()
