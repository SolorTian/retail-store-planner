import unittest
from unittest.mock import patch
from datetime import date
import schedule_office86 as office
from test_office86 import USER,PLAN,source,validate

class PairTests(unittest.TestCase):
 def run_pair(self,reads,fail_post=False):
  posts=[]
  def request(path,fields=None):
   posts.append(fields)
   if fail_post:raise TimeoutError()
   return path,b''
  plan={**PLAN,'cells':[{**PLAN['cells'][0],'requiredTasks88':2}]}
  with patch.object(office,'office_source',return_value=source()),patch.object(office,'read_personal_office',side_effect=reads):
   r=office.execute_office(request,'2026-12',USER,plan,date(2026,12,5),None,validate)
  for f in posts:self.assertIn(('user_ids[]','228'),f);self.assertNotIn(('user_ids[]','98'),f)
  return r,posts
 def test_zero_creates_two_verified_distinct_tasks(self):
  r,p=self.run_pair([{}, {'2026-12-07':{'a'}},{'2026-12-07':{'a','b'}}]);self.assertTrue(r['verified']);self.assertEqual(r['created'],2);self.assertEqual(len(p),2);self.assertEqual(r['officeConfirmedDates88'],['2026-12-07'])
 def test_one_existing_adds_only_one(self):
  r,p=self.run_pair([{'2026-12-07':{'a'}},{'2026-12-07':{'a','b'}}]);self.assertTrue(r['verified']);self.assertEqual(len(p),1);self.assertEqual(r['created'],1);self.assertEqual(r['skipped'],1)
 def test_two_existing_never_posts(self):
  r,p=self.run_pair([{'2026-12-07':{'a','b'}}]);self.assertTrue(r['verified']);self.assertEqual(r['created'],0);self.assertEqual(r['skipped'],2);self.assertFalse(p)
 def test_unconfirmed_first_task_stops_before_second(self):
  r,p=self.run_pair([{},{}]);self.assertFalse(r['verified']);self.assertEqual(len(p),1)
 def test_unconfirmed_return_task_is_not_retried(self):
  r,p=self.run_pair([{}, {'2026-12-07':{'a'}},{'2026-12-07':{'a'}}]);self.assertFalse(r['verified']);self.assertEqual(len(p),2);self.assertEqual(r['created'],1)
 def test_lost_response_confirmed_once_each_not_replayed(self):
  r,p=self.run_pair([{}, {'2026-12-07':{'a'}},{'2026-12-07':{'a','b'}}],True);self.assertTrue(r['verified']);self.assertEqual(len(p),2)
 def test_invalid_counts_rejected(self):
  for n in [0,3,True,'2',1.5]:
   with self.assertRaises(ValueError):office.office_targets88({'cells':[{'store':'7117','date':'2026-12-07','requiredTasks88':n}]})
if __name__=='__main__':unittest.main()
