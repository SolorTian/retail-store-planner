const assert=require('node:assert/strict');
const {notice,clock}=require('../supabase-test/update-status89.js');
const now='2026-12-07T08:10:00Z';
const receipt=(at)=>Object.fromEntries(['customers','visits','work'].map(id=>[id,{sourceAt:at}]));
assert.equal(notice({},receipt('2026-12-06T08:00:00Z'),now),null);
assert.equal(notice({},receipt('2026-12-07T00:10:00Z'),now).slot,1);
assert.equal(notice({},receipt('2026-12-07T07:10:00Z'),now).slot,2);
assert.equal(notice({}, {visits:{sourceAt:now}},now).full,false);
assert.equal(notice({day:'2026-12-07',slot:2,status:'partial_failure'},receipt(now),now).partial,true);
assert.equal(notice({day:'2026-12-07',slot:2,status:'pending'},receipt(now),now).extras,false);
assert.equal(notice({day:'2026-12-07',slot:2,status:'done'},receipt(now),now).extras,true);
assert.equal(notice({day:'2026-12-07',slot:2,status:'done'},receipt('2026-12-07T00:10:00Z'),now).extras,false);
assert.match(notice({},receipt(now),now).next,/明天 08:00/);
assert.match(notice({},receipt('2026-12-07T00:10:00Z'),'2026-12-07T06:59:00Z').next,/今天 15:00/);
assert.equal(clock('2026-12-07T00:00:00Z').hour,8);
assert.equal(clock('2026-12-07T07:00:00Z').hour,15);
console.log('PASS: Taiwan 08/15 boundaries, stale receipts, partial own data, incomplete and failed global updates, next trigger window.');

