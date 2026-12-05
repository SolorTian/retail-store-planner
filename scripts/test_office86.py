import unittest,json,types
from unittest.mock import patch
from datetime import date
import schedule_office86 as office
USER={'user_id':'228','user_name':'訪員-1111247','dept_id':'5'}
SHARED={'user_id':'98','user_name':'1502','dept_id':'5'}
PLAN={'type':'0','custom':['1'],'package':'','time':'08:00','title':'常態工作','cells':[{'store':'7117','date':'2026-12-07'}]}
class States(dict):pass
def source():
 states=States({('7117','2026-12-07'):True});states.tokens={('7117','2026-12-07'):'7117-7'}
 return {'path':'/ubmsys_task/batch/98/2026-12','states':states,'catalog':{'flowValues':{'0':'1','1':'2'}},'hidden':[('op','add'),('user_ids[]','98')],'office':{'id':'7117','name':'龍潭營業所','channel':'其他類別'}}
def validate(plan,catalog,states,today):
 if any(c['store']!='7117' for c in plan['cells']):raise ValueError()
 return ([k for k,v in states.items() if not v],[k for k,v in states.items() if v])
class OfficeTests(unittest.TestCase):
 def run_job(self,readbacks,fail=False):
  calls=[]
  def request(path,fields=None):
   calls.append((path,fields))
   if fail:raise TimeoutError()
   return path,b''
  with patch.object(office,'office_source',return_value=source()),patch.object(office,'read_personal_office',side_effect=readbacks):
   result=office.execute_office(request,'2026-12',USER,PLAN,date(2026,12,5),None,validate)
  return result,calls
 def test_shared_matrix_is_location_only(self):
  r,calls=self.run_job([{}, {'2026-12-07':{'new'}}]);self.assertTrue(r['verified']);self.assertEqual(len(calls),1)
  fields=calls[0][1];self.assertIn(('user_ids[]','228'),fields);self.assertNotIn(('user_ids[]','98'),fields);self.assertIn(('data','7117-7,'),fields)
 def test_shared_existing_does_not_suppress_own_assignment(self):
  r,calls=self.run_job([{}, {'2026-12-07':{'own'}}]);self.assertEqual(r['created'],1)
 def test_own_existing_skips_without_post(self):
  r,calls=self.run_job([{'2026-12-07':{'own'}}]);self.assertTrue(r['verified']);self.assertEqual(r['skipped'],1);self.assertFalse(calls)
 def test_uncertain_response_never_reposts(self):
  r,calls=self.run_job([{},{}],True);self.assertFalse(r['verified']);self.assertEqual(len(calls),1)
 def test_lost_response_can_be_confirmed_by_own_export(self):
  r,calls=self.run_job([{}, {'2026-12-07':{'own'}}],True);self.assertTrue(r['verified']);self.assertEqual(len(calls),1)
 def test_other_store_rejected_before_post(self):
  with patch.object(office,'office_source',return_value=source()),patch.object(office,'read_personal_office',return_value={}):
   with self.assertRaises(ValueError):office.prepare_office(lambda *a:None,'2026-12',USER,{**PLAN,'cells':[{'store':'98122','date':'2026-12-07'}]},date(2026,12,5),None,validate)
 def test_different_department_cannot_supply_office(self):
  other={**SHARED,'dept_id':'other'}
  result=office.office_source(lambda p:(p,('var user_group = '+json.dumps({'g':[other]})).encode()),'2026-12',USER,None)
  self.assertIsNone(result)
if __name__=='__main__':unittest.main()
