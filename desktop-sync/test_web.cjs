const fs=require('fs'),vm=require('vm'),assert=require('assert');
const source=fs.readFileSync(__dirname+'/planner-desktop189.js','utf8');
function environment(enabled=true){
 const nodes=new Map();const node=()=>({hidden:false,style:{},append(){},prepend(){},replaceChildren(){},setAttribute(){},after(){},querySelector(){return node();},textContent:'',className:'',innerHTML:''});
 let ready=false,legacyCalls=0;const calls=[];
 const ctx={console,Intl,Date,Uint8Array,Map,Promise,crypto:require('crypto').webcrypto,
  document:{hidden:false,head:node(),body:node(),createElement:node,getElementById(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);}},
  window:{addEventListener(){},removeEventListener(){}},setInterval(){},setTimeout(fn){fn();},
  plannerAccessReady:()=>ready,isPlannerAdmin:()=>true,cloudUser:{uid:'user'},cloudBusy:false,visitSyncBusy:false,reportYear:2026,
  currentWorkPeriod:()=> '2026-12',todayRouteDate:()=> '2026-12-08',plannerResult:r=>r.data,
  supabasePlannerClient:{rpc:async(name,{action,payload})=>{calls.push(action);if(action==='status')return {data:{enabled,online:false,jobs:calls.includes('enqueue')?[{id:'job',owner:'user',status:'done',receipt:{visits:{sourceAt:'stamp'}}}]:[]}};if(action==='enqueue')return {data:{jobs:[{id:'job',owner:'user'}]}};throw Error(action);}},
  updateCompanyVisits:async()=>{legacyCalls++;throw Error('GitHub must not be dispatched');},runDailyRefresh:async()=>{legacyCalls++;},
  render(){},switchView(){},releaseButton:node(),releaseHistory:node(),displayAccessTime:x=>x,openModal(){},closeModal(){},toast(){},showUpdateIssue(){},setSyncStatus(){},
  globalDaily36:{},drawReceipt23(){},refreshCompanyCache36:async()=>true,drawGlobalDaily36(){},drawGlobalControls40(){}
 };
 vm.createContext(ctx);vm.runInContext(source,ctx);ready=true;
 return {ctx,calls,legacy:()=>legacyCalls};
}
(async()=>{
 let env=environment();let result=await vm.runInContext('updateCompanyVisits("visits")',env.ctx);assert.equal(result.success,true);assert(env.calls.includes('enqueue'));assert.equal(env.legacy(),0);
 env=environment(false);result=await vm.runInContext('updateCompanyVisits("visits")',env.ctx);assert.equal(result.success,false);assert(!env.calls.includes('enqueue'));assert.equal(env.legacy(),0);
 console.log('PASS: queue completion loads cloud receipt; disabled mode never dispatches GitHub.');
})().catch(e=>{console.error(e);process.exitCode=1;});
