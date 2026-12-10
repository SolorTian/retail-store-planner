// Website submits owner-bound commands; the administrator's Chrome executes them.
function routeSchedulePlan193(rows,date,{office=false,presetFor,kindFor}={}){
 if(!/^20\d{2}-(0[1-9]|1[0-2])-\d{2}$/.test(date))throw Error('請先選擇路線日期');
 const unique=new Map();for(const source of rows){const kind=kindFor?kindFor(source):source.kind;if(kind==='personal')continue;
  const isOffice=kind==='office'||String(source.name||'').trim()==='龍潭營業所';
  const row={code:isOffice?'__office193':String(source.code||''),name:String(source.name||'').trim(),channel:String(source.channel||'').trim(),kind:isOffice?'office':'customer',count:isOffice?2:1,preset:isOffice?{type:'0',package:'',custom:['到站打卡']}:presetFor(source)};
  if(!row.code||!row.name)throw Error('部分地點缺少店家資料');unique.set(row.code,row);
 }
 if(office&&!Array.from(unique.values()).some(r=>r.kind==='office'))unique.set('__office193',{code:'__office193',name:'龍潭營業所',channel:'其他類別',kind:'office',count:2,preset:{type:'0',package:'',custom:['到站打卡']}});
 const result=[...unique.values()];if(!result.length)throw Error('請先把店家加入路線');if(result.reduce((n,r)=>n+r.count,0)>300)throw Error('每次最多上傳 300 筆任務');return {version:1,date,rows:result};
}
let routeSchedule193={busy:false,id:null,uid:null,next:0,state:null};
async function extensionRpc193(action,payload={}){return plannerResult(await supabasePlannerClient.rpc('planner_extension193',{action,payload}));}
const uploadRoute193=document.createElement('button');uploadRoute193.id='uploadRoute193';uploadRoute193.type='button';uploadRoute193.className='primary';uploadRoute193.textContent='一鍵上傳排班';
const routeUploadStatus193=document.createElement('p');routeUploadStatus193.id='routeUploadStatus193';routeUploadStatus193.className='notice';routeUploadStatus193.setAttribute('role','status');
document.querySelector('#panel-map .route-controls').append(uploadRoute193);document.querySelector('#panel-map .route-controls').after(routeUploadStatus193);
const scheduleSettings193=document.createElement('details');scheduleSettings193.className='card';scheduleSettings193.innerHTML='<summary>排班問卷範本</summary><p>一般店家沿用已設定的通路範本；營業所為到站打卡兩筆。只需設定一次，日後按一鍵上傳即可。</p><button id="routePreset193" type="button">設定各通路問卷</button>';
document.getElementById('panel-data').append(scheduleSettings193);document.getElementById('routePreset193').onclick=()=>openPreset52();
function drawRouteSchedule193(){
 const ready=plannerAccessReady(),same=routeSchedule193.uid===cloudUser?.uid;
 uploadRoute193.disabled=!ready||routeSchedule193.busy;uploadRoute193.textContent=routeSchedule193.busy?'正在建立排班要求…':same&&routeSchedule193.state?.status==='running'?'排班處理中':'一鍵上傳排班';
 const job=same?routeSchedule193.state:null;if(job){const result=job.result;routeUploadStatus193.textContent=({queued:'等待背景外掛',running:'正在排班',done:'排班已完成',review:'排班需核對',failed:'排班未完成'}[job.status]||job.status)+' · '+(job.progress||'')+(result?.verified?' · '+result.items.length+' 筆已回讀確認':'');}
}
async function refreshRouteSchedule193(force=false){if(!plannerAccessReady()||!routeSchedule193.id||routeSchedule193.uid!==cloudUser.uid||(!force&&Date.now()<routeSchedule193.next))return;
 routeSchedule193.next=Date.now()+10000;const uid=cloudUser.uid,id=routeSchedule193.id;
 try{const state=await extensionRpc193('status');if(cloudUser?.uid!==uid||routeSchedule193.id!==id)return;routeSchedule193.state=state.jobs.find(j=>j.id===id)||null;drawRouteSchedule193();}catch(e){routeUploadStatus193.textContent='排班狀態尚未確認：'+e.message;}
}
uploadRoute193.onclick=async()=>{
 if(!plannerAccessReady()||routeSchedule193.busy)return;const uid=cloudUser.uid;
 try{
  if(routeDate<todayRouteDate())throw Error('請選今天或未來的路線日期');
  const office=!!document.getElementById('depotStartChoice')?.checked&&String(DEPOT?.name||'').includes('龍潭');
  const plan=routeSchedulePlan193(selectedRecords(),routeDate,{office,kindFor:stopKind28,presetFor:row=>structuredClone(preset52(channelKey52(row)))});
  routeSchedule193.busy=true;drawRouteSchedule193();
  const result=await extensionRpc193('enqueue',{requestId:crypto.randomUUID(),plan});if(cloudUser?.uid!==uid)return;
  routeSchedule193={busy:false,uid,id:result.id,next:0,state:{status:result.status,result:result.result}};deviceWrite37('planner-route-upload193:'+uid,{id:result.id});
  routeUploadStatus193.textContent=result.status==='done'?'這份路線已完成排班，不會重複送出。':'已送出 '+plan.rows.reduce((n,r)=>n+r.count,0)+' 筆排班要求，等待你的背景外掛處理。';toast('排班要求已送出');await refreshRouteSchedule193(true);
 }catch(e){routeUploadStatus193.textContent='尚未送出排班：'+e.message;toast(e.message);}finally{routeSchedule193.busy=false;drawRouteSchedule193();}
};
const renderBefore193=render;render=function(){renderBefore193();scheduleSettings193.hidden=!isPlannerAdmin();if(plannerAccessReady()&&routeSchedule193.uid!==cloudUser.uid){const saved=deviceRead37('planner-route-upload193:'+cloudUser.uid);routeSchedule193={busy:false,uid:cloudUser.uid,id:saved?.id||null,next:0,state:null};}drawRouteSchedule193();};
setInterval(()=>{if(!document.hidden)refreshRouteSchedule193();},10000);
document.getElementById('desktopPair189').hidden=true;
document.getElementById('desktopSync189').querySelector('h3').textContent='Chrome 背景同步';
document.getElementById('desktopSync189').querySelector('p.muted').textContent='在管理者電腦啟用 Chrome 背景接單外掛。任何訪員在網站按更新，即可由該電腦處理；不需本機同步程式。';
releaseButton.textContent='v1.93';releaseButton.setAttribute('aria-label','版本 v1.93，查看更新紀錄');
const release193=document.createElement('article');release193.className='release-entry';release193.innerHTML='<b>v1.93</b><time>2026-12-10</time><p>支援 Chrome 外掛背景接單，網站更新要求由同步電腦執行。「選店與路線」新增一鍵上傳排班，沿用日期、路線與通路問卷範本；營業所建立出發及返回兩筆，已送出但未確認的任務只回查、不自動重送。</p>';releaseHistory.querySelector('h2').after(release193);
const style193=document.createElement('style');style193.textContent='#routeUploadStatus193:empty{display:none}#uploadRoute193{white-space:nowrap}@media(max-width:700px){#uploadRoute193{display:inline-flex!important;min-height:42px}#planning51 .planning-head51>.route-controls:has(#uploadRoute193){display:flex!important;flex-wrap:wrap}#planning51 .planning-head51>.route-controls:has(#uploadRoute193)>:not(#uploadRoute193){display:none!important}#routeUploadStatus193{font-size:13px;margin:4px 0}}';document.head.append(style193);
render();

