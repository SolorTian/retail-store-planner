import unittest,importlib.util,io,zipfile,tempfile
from unittest.mock import patch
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
 def test_temporary_password_is_scoped_one_use_and_never_saved(self):
  from unittest.mock import Mock
  with patch.dict(m.STATE,{'accounts':[{'account':'1111247@ttl.com'}]}),patch.dict(m.LOGIN_PASSWORDS,{},clear=True),patch.object(m,'save') as save:
   for accounts in [[],['1071053@ttl.com']]:
    with self.assertRaises(ValueError):m.set_login_password(accounts,'test-password')
   m.set_login_password(['1111247@ttl.com'],'test-password')
   page=Mock();page.url='https://ttl.unidyna.com/ubmsys/login'
   self.assertTrue(m.password_login(page,{'account':'1111247@ttl.com'}))
   self.assertFalse(m.password_login(page,{'account':'1111247@ttl.com'}))
   page.locator.assert_any_call('#user_account');page.locator.assert_any_call('#user_pwd');save.assert_not_called()
 def test_password_never_enters_another_site_or_expired_session(self):
  from unittest.mock import Mock
  with patch.dict(m.LOGIN_PASSWORDS,{'1111247@ttl.com':('test-password',m.time.monotonic()+60)},clear=True):
   page=Mock();page.url='https://other.example/ubmsys/login'
   self.assertFalse(m.password_login(page,{'account':'1111247@ttl.com'}));page.locator.assert_not_called()
  with patch.dict(m.LOGIN_PASSWORDS,{'1111247@ttl.com':('test-password',0)},clear=True):
   page=Mock();page.url='https://ttl.unidyna.com/ubmsys/login'
   self.assertFalse(m.password_login(page,{'account':'1111247@ttl.com'}));page.locator.assert_not_called()
 def test_fuel_export_button_preserves_personal_query(self):
  class Cell:
   first=None
   def __init__(self):self.first=self
   def count(self):return 1
   def inner_text(self):return '田琰澤-1111247'
   def evaluate_all(self,*args):return ['/ubmsys_report_oil_expense/custom_form?user_id=17&task_str_date=2026-11','/unrelated']
  class Row:
   def locator(self,*args):return Cell()
  class Page:
   def locator(self,*args):return self
   def all(self):return [Row()]
   def content(self):return '<button onclick="go(\'/ubmsys_report_oil_expense/custom_form/export?user_id=17\')">下載</button>'
  with patch.object(m,'navigate'),patch.object(m,'download') as download:
   m.export_one(Page(),{'account':'1111247@ttl.com'},'2026-11','fuel',Path('unused.xlsx'))
   self.assertIn('user_id=17&task_str_date=2026-11',download.call_args.args[1])
if __name__=='__main__':unittest.main()
