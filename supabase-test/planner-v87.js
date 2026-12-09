// Explicitly selecting an office again reverses only that office's draft suppression.
function restoreOfficeDates87(keys,dates){const next=new Set(keys);for(const d of dates)next.delete(d+':7117');return next;}
function readdOffice87(){if(!allowedSchedule45()||busy47())return;context56();suppressed56=restoreOfficeDates87(suppressed56,pickedDates48());saveSuppressed56();queueRouteSync56();}
officeCheck86.onchange=()=>{if(!allowedSchedule45()||busy47())return;deviceWrite37('planner-office86:'+officeContext86,{enabled:officeCheck86.checked});if(officeCheck86.checked)readdOffice87();else queueRouteSync56();};
const officeDrawBefore87=drawPlanningRoute51;
drawPlanningRoute51=function(){officeDrawBefore87();const box=document.getElementById('officeRouteState86');if(!box||!allowedSchedule45()||!officeCheck86.checked)return;const c=schedule45.state?.catalog,days=pickedDates48(),confirmed=evidence56(schedule45.state);if(!days.length||!c?.customers.some(x=>x.id==='7117'))return;const missing=days.some(d=>!confirmed.has(d+':7117')&&!schedule45.cells.has(d+':7117'));if(missing){const b=makeAction('加入草稿',readdOffice87);b.type='button';b.disabled=busy47();box.append(b);}};
releaseButton.textContent='v1.87';releaseButton.setAttribute('aria-label','版本 v1.87，查看更新紀錄');const release87=el58('article','','release-entry');release87.innerHTML='<b>v1.87</b><time>2026-12-05</time><p>修正清空或移除草稿後，重新勾選營業所卻仍被略過的問題；重新勾選會解除該營業所所選日期的略過記錄，也可在營業所列按加入草稿，不影響其他已移除店家。</p>';releaseHistory.querySelector('h2').after(release87);if(activeView==='schedule')drawPlanningRoute51();

// Backend repair release; do not imply company connectivity is restored.
releaseButton.textContent='v1.88';releaseButton.setAttribute('aria-label','版本 v1.88，查看更新紀錄');const repairRelease188=el58('article','','release-entry');repairRelease188.innerHTML='<b>v1.88</b><time>2026-12-08</time><p>修正後端登入的公司確認步驟與錯誤分類；工作報表任一必要資料失敗時不再回報全部成功，客戶代碼重複且資料衝突時停止覆蓋。更新失敗保留原資料；此修正不代表公司連線已恢復。</p>';releaseHistory.querySelector('h2').after(repairRelease188);

// Existing member permissions apply to every queue operation. No GitHub dispatch in desktop mode.
let desktop189={state:null,busy:false,next:0,uid:null,request:null};
async function desktopRpc189(action,payload={}){
 if(!plannerAccessReady())throw Error('請先登入網站');
 return plannerResult(await supabasePlannerClient.rpc('planner_desktop189',{action,payload}));
}
const desktopCard189=document.createElement('article');desktopCard189.className='card';desktopCard189.id='desktopSync189';desktopCard189.hidden=true;
desktopCard189.innerHTML='<h3>同步電腦</h3><p id="desktopState189" role="status">正在確認連線…</p><div class="manager-actions23"><button id="desktopPair189">連接這台電腦</button><button id="desktopEnable189">啟用電腦同步</button><button id="desktopDetails189">查看更新狀況</button></div><p class="muted">在常開電腦啟動同步工具後，按「連接這台電腦」。啟用後，手機與電腦的資料更新交由這台電腦處理。</p>';
document.getElementById('panel-data').prepend(desktopCard189);
const desktopModal189=document.createElement('div');desktopModal189.id='desktopModal189';desktopModal189.className='modal';desktopModal189.innerHTML='<section class="preview-dialog23" style="max-width:760px;height:auto;max-height:90dvh;padding:24px;overflow:auto"><div class="preview-toolbar23"><h2>電腦同步更新狀況</h2><button id="desktopClose189">關閉</button></div><p id="desktopSummary189"></p><div id="desktopJobs189"></div></section>';document.body.append(desktopModal189);
document.getElementById('desktopClose189').onclick=()=>closeModal('desktopModal189');
function drawDesktop189(){
 const admin=isPlannerAdmin()&&plannerAccessReady();desktopCard189.hidden=!admin;if(!admin)return;
 const state=desktop189.state;
 document.getElementById('desktopState189').textContent=desktop189.error||(!state?'正在確認後台設定…':!state.enabled?'尚未啟用電腦同步':state.online?'同步電腦已連線，等待或處理網站工作':'等待同步電腦；工作會保留在佇列中');
 const enable=document.getElementById('desktopEnable189');enable.disabled=!state||desktop189.busy;enable.textContent=state?.enabled?'暫停電腦同步':'啟用電腦同步';
 const summary=document.getElementById('desktopSummary189');summary.textContent=state?(state.online?'電腦在線':'電腦離線')+' · 完成 '+state.jobs.filter(j=>j.status==='done').length+' 筆 · 等待／處理 '+state.jobs.filter(j=>['queued','running'].includes(j.status)).length+' 筆':'尚未取得更新狀況';
 const root=document.getElementById('desktopJobs189');root.replaceChildren();
 for(const job of state?.jobs||[]){const box=document.createElement('article');box.className='card';box.style.margin='12px 0';const title=document.createElement('b');title.textContent=job.account+' · '+job.period;const text=document.createElement('p');text.textContent=({queued:'等待同步電腦',running:'同步中',done:'已回存並核對',failed:'更新未完成'}[job.status]||job.status)+' · '+(job.error||job.progress||'');const stamp=document.createElement('small');stamp.textContent=job.finishedAt?'完成處理：'+displayAccessTime(job.finishedAt):'建立：'+displayAccessTime(job.requestedAt);box.append(title,text,stamp);root.append(box);}
}
async function refreshDesktop189(force=false){
 if(!plannerAccessReady())return null;if(!force&&Date.now()<desktop189.next)return desktop189.state;
 const uid=cloudUser.uid;if(desktop189.uid!==uid)desktop189={state:null,busy:false,next:0,uid};
 if(desktop189.busy)return desktop189.state;desktop189.busy=true;
 try{const state=await desktopRpc189('status');if(cloudUser?.uid!==uid)return null;desktop189.state=state;desktop189.error='';desktop189.next=Date.now()+15000;return state;}
 catch(e){desktop189.error='電腦同步尚未確認：'+(e.message||'請檢查連線');desktop189.next=Date.now()+30000;return desktop189.state;}
 finally{desktop189.busy=false;drawDesktop189();}
}
document.getElementById('desktopDetails189').onclick=async()=>{openModal('desktopModal189');await refreshDesktop189(true);drawDesktop189();};
document.getElementById('desktopEnable189').onclick=async()=>{if(!isPlannerAdmin())return;try{await desktopRpc189('enable',{enabled:!desktop189.state?.enabled});await refreshDesktop189(true);toast(desktop189.state?.enabled?'已啟用電腦同步':'已暫停電腦同步');}catch(e){showUpdateIssue(e.message);}};
document.getElementById('desktopPair189').onclick=()=>{
 if(!isPlannerAdmin()||!plannerAccessReady())return;
 const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
 const popup=window.open('http://127.0.0.1:8767/#pair='+nonce,'plannerDesktop189_'+nonce,'width=1000,height=780');
 if(!popup){toast('請允許開啟同步工具視窗');return;}
 const uid=cloudUser.uid;const receive=async event=>{
  if(event.source!==popup||event.origin!=='http://127.0.0.1:8767'||event.data?.nonce!==nonce)return;
  if(event.data.kind==='planner-desktop-ready'){
   if(!isPlannerAdmin()||cloudUser?.uid!==uid)return;
   const data=plannerResult(await supabasePlannerClient.auth.getSession()),s=data.session;
   if(s?.user?.id!==uid)return;
   popup.postMessage({kind:'planner-desktop-session',nonce,session:{access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at}},'http://127.0.0.1:8767');
  }else if(event.data.kind==='planner-desktop-paired'){window.removeEventListener('message',receive);toast('同步電腦已連接');await refreshDesktop189(true);}
 };
 window.addEventListener('message',receive);setTimeout(()=>window.removeEventListener('message',receive),120000);
};
async function queueDesktop189({all=false,period=currentWorkPeriod()}={}){
 const requestId=crypto.randomUUID();const response=await desktopRpc189('enqueue',{requestId,period,all});await refreshDesktop189(true);return response;
}
updateCompanyVisits=async function(dataset='visits'){
 const state=await refreshDesktop189();if(!state?.enabled){const message=state?'電腦同步尚未啟用，請由管理者連接同步電腦':'電腦同步後台尚未確認，未送出更新工作';showUpdateIssue(message);return {success:false,error:message};}
 if(visitSyncBusy||cloudBusy)return {success:false,error:'已有更新或雲端操作進行中'};
 const uid=cloudUser.uid;visitSyncBusy=true;const period=dataset==='work'?currentWorkPeriod():reportYear+'-'+new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',month:'2-digit'}).format(new Date());
 try{
  const queued=await queueDesktop189({period});const job=queued.jobs.find(x=>x.owner===uid);if(!job)throw Error('尚無已驗證的業務王帳號綁定');
  const end=Date.now()+20*60*1000;
  while(Date.now()<end&&cloudUser?.uid===uid){
   const current=await refreshDesktop189(true);const result=current?.jobs.find(x=>x.id===job.id);
   setSyncStatus(result?.status==='running'?'同步電腦：'+(result.progress||'正在處理'):'等待同步電腦，原資料仍可使用');
   if(result?.status==='failed')throw Error(result.error||'電腦更新未完成，原資料保留');
   if(result?.status==='done'){
    globalDaily36.loadedReceipt='';await refreshCompanyCache36();receiptData23=result.receipt;drawReceipt23(result.receipt);setSyncStatus('資料已由同步電腦回存並核對');toast('資料已更新');return {success:true,sourceAt:result.receipt?.visits?.sourceAt};
   }
   await new Promise(resolve=>setTimeout(resolve,5000));
  }
  setSyncStatus('工作仍保留於同步佇列，可在更新狀況查看');return {success:false,queued:true,error:'同步工作仍在等待或處理，請查看更新狀況'};
 }catch(e){setSyncStatus(e.message);showUpdateIssue(e.message);return {success:false,error:e.message};}
 finally{visitSyncBusy=false;}
};
runDailyRefresh=async function(manual=false){
 const state=await refreshDesktop189();if(!state?.enabled)return;
 if(!plannerAccessReady()||document.hidden||globalDaily36.busy)return;if(manual&&!isPlannerAdmin())return;
 globalDaily36.busy=true;
 try{if(manual)await queueDesktop189({all:true});else await desktopRpc189('daily');await refreshDesktop189(true);const current=desktop189.state;
  const latest=new Map();for(const job of current.jobs)if(!latest.has(job.owner)&&new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(job.requestedAt))===todayRouteDate())latest.set(job.owner,job);
  const jobs=[...latest.values()],done=jobs.filter(j=>j.status==='done').length,failed=jobs.filter(j=>j.status==='failed').length;
  globalDaily36.state={day:todayRouteDate(),total:jobs.length,done,failed,status:!jobs.length?'not_started':done===jobs.length?'done':done+failed===jobs.length?'partial_failure':'pending'};
  globalDaily36.error='';globalDaily36.next=Date.now()+15000;
  if(done){globalDaily36.loadedReceipt='';await refreshCompanyCache36();}
  drawGlobalDaily36();drawGlobalControls40();
 }catch(e){globalDaily36.error='電腦同步尚未確認：'+e.message;drawGlobalDaily36();}
 finally{globalDaily36.busy=false;drawGlobalControls40();}
};
const renderBefore189=render;render=function(){renderBefore189();drawDesktop189();};
const switchBefore189=switchView;switchView=function(view){switchBefore189(view);if(view==='data')refreshDesktop189(true);};
setInterval(()=>{if(plannerAccessReady()&&!document.hidden)refreshDesktop189();},15000);
refreshDesktop189();
if(typeof readDaily66==='function'){
 const legacyDetails189=readDaily66;
 readDaily66=async function(){const state=await refreshDesktop189(true);if(!state?.enabled)return legacyDetails189();closeModal(dailyDrawer66.id);openModal('desktopModal189');drawDesktop189();};
}
const desktopStyle189=document.createElement('style');desktopStyle189.textContent='#desktopSync189 .manager-actions23{justify-content:flex-start;flex-wrap:wrap}#desktopSync189 .muted{font-size:13px;color:var(--muted);line-height:1.7}#desktopModal189 .card p{white-space:pre-wrap}';document.head.append(desktopStyle189);
releaseButton.textContent='v1.89';releaseButton.setAttribute('aria-label','版本 v1.89，查看更新紀錄');const release189=document.createElement('article');release189.className='release-entry';release189.innerHTML='<b>v1.89</b><time>2026-12-08</time><p>新增網站派工與電腦同步：更新工作由常開電腦讀取客戶、訪況、工作與油料報表，回存並核對後顯示完成；離線工作保留等待。專案報表與排班仍維持原有處理方式。</p>';releaseHistory.querySelector('h2').after(release189);

// Reuse the saved route, original map and trip editor in the selection workspace.
// No company scheduling catalogue or upload is required to plan a route.
const routePanel190=document.getElementById('panel-map');
clearTimeout(schedule45.timer);
scheduleCall45=async()=>null;
pollSchedule45=async()=>{};
refreshMonth68=async()=>false;
queueRouteSync56=()=>{};
syncRouteDraft56=()=>{};
paintPlanningMap51=()=>{};
planDates51=()=>'';
drawScheduleState45=()=>{scheduleCard45.hidden=true;};
planningRequest51?.abort();
if(planningMap51){planningMap51.remove();planningMap51=null;}

const mapSlot190=document.createElement('div');
mapSlot190.id='planningMap51';mapSlot190.setAttribute('aria-label','當日路線地圖');
document.getElementById('planningMap51').replaceWith(mapSlot190);
mapSlot190.append(document.getElementById('map'));
const tripSlot190=document.getElementById('planningRoute51');
tripSlot190.replaceChildren(document.getElementById('tripList'));
const controls190=routePanel190.querySelector('.route-controls');
for(const button of controls190.querySelectorAll('button'))if(button.getAttribute('onclick')?.includes("switchView('list')")){
 button.onclick=()=>document.getElementById('planningSearch51').focus();
}
const head190=planning51.querySelector('.planning-head51');
head190.querySelector('h2').textContent='選店與路線';
head190.after(controls190);
planning51.querySelector('.planning-grid51>.card:last-child').classList.add('route-card190');
const tools190=document.createElement('div');tools190.className='route-tools190';
tools190.append(makeAction('常用路線',()=>document.getElementById('favoriteRoutesButton').click()),makeAction('其他地點',openExtra28),makeAction('匯出路線',exportCsv),makeAction('我的位置',locateMe));
head190.append(tools190);
const mapTools190=document.createElement('div');mapTools190.className='map-tools190';
const mapScope190=document.getElementById('mapScope');mapScope190.setAttribute('aria-label','地圖顯示範圍');
mapTools190.append(mapScope190,makeAction('顯示全部店點',fitMap));
mapSlot190.before(mapTools190);
for(const id of ['presetButton52','planningImport51','draftDown55','routeSync56'])document.getElementById(id).hidden=true;
officeWrap86.hidden=true;
const leftNote190=planning51.querySelector('.planning-grid51>.card:first-child>p:last-child');
if(leftNote190)leftNote190.textContent='勾選店家即移至右側路線；加入路線不會折抵實際缺訪次數。';
for(const node of [...routePanel190.children])node.classList.add('route-legacy190');
routePanel190.prepend(planning51);
document.documentElement.classList.add('route-workspace190');
document.getElementById('planningRoad51').hidden=true;
mapSlot190.after(document.getElementById('routeHint'));
document.getElementById('routeHint').classList.remove('route-legacy190');
const legend190=routePanel190.querySelector('.legend');if(legend190)document.getElementById('routeHint').after(legend190);

function routeCandidates190(rows,{term='',status='missing',channel=''}={},codes=chosen){
 const query=term.trim().toLowerCase();
 return rows.filter(r=>!codes.has(r.code)&&(!channel||String(r.channel||'').trim()===channel)&&(status!=='missing'||visitGap51(r).gap>0)&&(!query||[r.name,r.code,r.channel,r.grade].join(' ').toLowerCase().includes(query)))
  .sort((a,b)=>visitGap51(b).gap-visitGap51(a).gap||a.name.localeCompare(b.name,'zh-TW'));
}
function moveRouteCustomer190(row,source){
 if(!plannerAccessReady()||chosen.has(row.code))return;
 if(chosen.size>=300){toast('路線最多 300 個地點。');return;}
 const target=document.getElementById('planningRoute51');
 if(source&&source.animate&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
  const from=source.getBoundingClientRect(),to=target.getBoundingClientRect(),ghost=source.cloneNode(true);
  ghost.classList.add('moving-customer56');ghost.setAttribute('aria-hidden','true');
  Object.assign(ghost.style,{left:from.left+'px',top:from.top+'px',width:from.width+'px'});document.body.append(ghost);
  ghost.animate([{transform:'translate(0,0) scale(1)',opacity:.9},{transform:'translate('+(to.left-from.left)+'px,'+(to.top-from.top)+'px) scale(.5)',opacity:0}],{duration:430,easing:'ease-out'}).finished.then(()=>ghost.remove(),()=>ghost.remove());
 }
 choose(row.code,true);
}
drawPlanningStores51=function(){
 const root=document.getElementById('planningStores51');root.replaceChildren();if(!plannerAccessReady())return;
 const all=scopeRecords(),channels=planningChannels55(all),previous=channelOwner55===cloudUser.uid?channelSelect55.value:'';
 channelOwner55=cloudUser.uid;channelSelect55.replaceChildren(new Option('全部通路',''));
 for(const channel of channels)channelSelect55.append(new Option(channel,channel));channelSelect55.value=channels.includes(previous)?previous:'';
 const filter={term:document.getElementById('planningSearch51').value,status:document.getElementById('planningFilter51').value,channel:channelSelect55.value};
 const rows=routeCandidates190(all,filter),inRoute=all.filter(r=>chosen.has(r.code)).length;
 document.getElementById('planningCount51').textContent=rows.length+' 家待選 · '+inRoute+' 家已在路線';
 for(const r of rows.slice(0,planningLimit51)){
  const row=document.createElement('article');row.className='planning-store51';
  const info=document.createElement('div'),name=document.createElement('b'),meta=document.createElement('small'),numbers=document.createElement('p');
  name.textContent=r.name;meta.textContent=[r.code,r.channel||r.group,r.grade].filter(Boolean).join(' · ');
  const g=visitGap51(r);numbers.textContent=g.required>0?g.period+' 應訪 '+g.required+' ／ 已訪 '+g.actual+' ／ 尚缺 '+g.gap:'無必訪要求 · 已訪 '+g.actual;
  numbers.className=g.gap?'missing51':'';info.append(name,meta,numbers);
  const label=document.createElement('label');label.className='pick-route56';
  const input=document.createElement('input');input.type='checkbox';input.setAttribute('aria-label','將 '+r.name+' 加入路線');input.onchange=()=>{if(input.checked){moveRouteCustomer190(r,row);input.checked=chosen.has(r.code);}};
  label.append(input,document.createTextNode('加入路線'));row.append(info,label);root.append(row);
 }
 if(!rows.length)root.textContent=inRoute?'符合條件的店家已移至右側路線，或請調整篩選。':'沒有符合條件的店家。';
 document.getElementById('planningMore51').hidden=rows.length<=planningLimit51;
};
drawPlanningRoute51=function(){
 if(!plannerAccessReady())return;
 document.getElementById('planningDay51').textContent=fuelDateLabel44(routeDate)+' · '+selectedRecords().length+' 站';
 renderTrip();
 if(!selectedRecords().length){const empty=document.createElement('p');empty.className='notice';empty.textContent='從左側勾選店家，便會加入這裡。';document.getElementById('tripList').replaceChildren(empty);}
};
drawPlanning51=function(){
 const ready=plannerAccessReady();planning51.hidden=!ready;if(!ready)return;
 if(planningUser51!==cloudUser.uid){planningUser51=cloudUser.uid;document.getElementById('planningSearch51').value='';channelOwner55='';}
 if(activeView!=='map')return;
 const rows=scopeRecords(),missing=rows.filter(r=>visitGap51(r).gap>0);
 document.getElementById('planningSummary51').textContent=missing.length+' 家缺訪 · 尚缺 '+missing.reduce((n,r)=>n+visitGap51(r).gap,0)+' 次 · 路線 '+selectedRecords().length+' 站';
 document.getElementById('planningPeriod51').textContent=reportYear+' 年 '+month+' 月';
 document.getElementById('planningMessage51').textContent='';
 drawPlanningStores51();drawPlanningRoute51();
};
for(const button of document.querySelectorAll('[data-view="map"]'))button.innerHTML=icon49('map')+'<span>選店與路線</span>';
for(const button of document.querySelectorAll('[data-planning51]'))button.textContent='在同頁選店與安排路線';
const switchBefore190=switchView;
switchView=function(view){return switchBefore190(view==='schedule'?'map':view);};
const css190=document.createElement('style');css190.textContent=`
.route-workspace190 [data-view="schedule"],.route-workspace190 #panel-schedule,.route-workspace190 .route-legacy190,
.route-workspace190 #presetButton52,.route-workspace190 .office-schedule86,.route-workspace190 #planningImport51,
.route-workspace190 #draftDown55,.route-workspace190 #routeSync56,.route-workspace190 #scheduleCard45{display:none!important}
#panel-map>#planning51{display:block}#panel-map>#planning51[hidden]{display:none!important}
#planning51 .planning-head51{gap:14px;margin-bottom:14px}#planning51 .route-controls{margin:0 0 14px;gap:8px;flex-wrap:wrap}
.route-tools190,.map-tools190{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.route-tools190 button,.map-tools190 button{font-size:13px;min-height:40px;padding:8px 12px}
.map-tools190{margin:12px 0 0}.map-tools190 select{flex:1;min-width:140px;width:auto}
#planning51 .planning-grid51{align-items:stretch;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr)}
#planning51 .planning-grid51>.card{display:flex;flex-direction:column;min-width:0;min-height:680px}
#planningStores51{flex:1;max-height:720px;overflow:auto;overscroll-behavior:contain}
#planning51 #planningMap51{height:340px;min-height:300px;flex:none;margin-top:10px;overflow:hidden}
#planningMap51>#map{width:100%;height:100%!important;min-height:0!important;border-radius:12px}
#planning51 #planningRoute51{max-height:420px;min-height:160px;overflow:auto;flex:1;overscroll-behavior:contain}
#planningRoute51 .triprow{display:grid!important;grid-template-columns:28px 26px minmax(0,1fr) auto!important;padding:12px 2px;gap:7px;align-items:center}
#planningRoute51 .triptext{width:auto!important;min-width:0;grid-column:auto!important}
#planningRoute51 .triprow .tripactions{width:auto!important;grid-column:auto!important;flex-direction:column;flex-wrap:nowrap!important;gap:6px;padding:0;align-items:stretch}
#planningRoute51 .triptext>b{font-size:15px;overflow-wrap:anywhere}#planningRoute51 .triprow button,#planningRoute51 .triprow .navlink{font-size:12px;padding:7px 10px}
#planningRoute51 .route-note28{font-size:13px}#planning51 .planning-store51{align-items:center}
@media(max-width:800px){#planning51 .planning-grid51{grid-template-columns:1fr}#planning51 .planning-grid51>.card{min-height:0}
#planning51 .route-tools190{width:100%}#planning51 .route-tools190 button{flex:1;min-width:90px}
#planningStores51{max-height:390px}#planning51 #planningMap51{height:330px;min-height:280px}#planning51 #planningRoute51{max-height:500px}
#planning51 .planning-title51 h3{font-size:16px}#planning51 .route-controls button{flex:1;min-width:70px}}
`;document.head.append(css190);
releaseButton.textContent='v1.90';releaseButton.setAttribute('aria-label','版本 v1.90，查看更新紀錄');
const release190=document.createElement('article');release190.className='release-entry';release190.innerHTML='<b>v1.90</b><time>2026-12-09</time><p>以原批次排班的缺訪選店版面整合為「選店與路線」：勾選店家即加入當日路線，保留通路篩選、路線備註、順序調整、導航及常用路線。移除重複入口與排班上傳介面，選店不再依賴排班服務或公司排班名單。</p>';releaseHistory.querySelector('h2').after(release190);
if(activeView==='schedule'||activeView==='map')switchView('map');else render();

// Stable dashboard nodes and geometry: background data must not move the reader.
function text191(node,value){const text=String(value);if(node.textContent!==text)node.textContent=text;}
function reconcilePeople191(root,models){
 const old=new Map(Array.from(root.children).map(n=>[n.dataset.person191,n]));
 models.forEach((model,index)=>{
  let button=old.get(model.uid);old.delete(model.uid);
  if(!button){button=makeAction('',()=>selectPerson58(model.uid));button.dataset.person191=model.uid;button.append(el58('b'),el58('span'),el58('small'));}
  const classes='person-card58'+(model.selected?' selected58':'')+(model.bad?' has-issue58':'');
  if(button.className!==classes)button.className=classes;
  button.setAttribute('aria-pressed',String(model.selected));
  text191(button.children[0],model.name);text191(button.children[1],model.detail);text191(button.children[2],model.note);
  if(root.children[index]!==button)root.insertBefore(button,root.children[index]||null);
 });
 for(const button of old.values())button.remove();
}
function drawPeople191(all){
 const models=[{uid:'',name:'全所總覽',detail:'',note:'',selected:!managerUid,bad:false}];
 for(const e of all){
  const rows=dayRows58(e),bad=rows.filter(r=>flags58(r).length).length;
  models.push({uid:e.person.uid,name:name58(e),detail:rows.length+' 筆打卡 · '+bad+' 筆異常',
   note:e.ready&&e.data.hasVisits?(channel58?'此通路缺訪 ':'本月缺訪 ')+adminVisitSummary(e.data.scoped.filter(r=>!channel58||r.channel===channel58)).missing+' 家':'本月訪況尚未同步',selected:managerUid===e.person.uid,bad:!!bad});
 }
 reconcilePeople191(q58('people58'),models);
}
function renderDashboard191(){
 if(!managerAllowed()||activeView!=='admin'||renderBusy58)return;
 clearTimeout(renderTimer58);renderBusy58=true;
 try{
  selectLatestDay61();injectPendingManager42();const all=entries58();
  if(managerUid&&!all.some(e=>e.person.uid===managerUid))managerUid='';
  fillControls58(all);connectManagerWork24();loadPendingManager42();
  const entries=scoped58(),known=knownRows58(),loaded=entries.filter(e=>e.ready&&e.data.hasVisits&&e.data.owner),sum=adminVisitSummary(known.filter(r=>r.known)),daily=entries.flatMap(e=>dayRows58(e)),bad=daily.filter(r=>flags58(r).length).length,readyWork=entries.filter(e=>allWorkStates24.get(e.person.uid)?.status==='ready').length;
  text191(q58('load58'),managerPeriod+' · '+loaded.length+'/'+entries.length+' 位訪況已同步 · '+readyWork+'/'+entries.length+' 位工作資料已同步'+(loaded.length<entries.length?'；尚未同步者不計入完成率':''));
  const values=[daily.length,bad,sum.needed,sum.missing,known.filter(r=>r.known).reduce((n,r)=>n+r.gap,0),sum.rate===null?'—':sum.rate+'%'],key=JSON.stringify(values),totals=q58('totals58');
  if(totals.dataset.key191!==key){totals.dataset.key191=key;totals.replaceChildren(...['當日打卡工作','當日異常工作','應訪店家','缺訪店家','尚缺訪次','達標率'].map((name,i)=>metric58(name,values[i],i===1?!!bad:i===3?!!sum.missing:false)));wireMetrics61();}
  drawPeople191(all);drawManagerWork24();
  if(managerCustomerDrawer58.classList.contains('show'))renderCustomers58();
  if(customerDirectory61.classList.contains('show'))drawCustomerDirectory61();
  renderMetric61();
 }finally{renderBusy58=false;}
}
renderDashboard58=renderDashboard191;
const overviewBefore191=renderManagerOverview;
renderManagerOverview=function(){if(activeView==='admin')return renderDashboard191();return overviewBefore191();};
selectPerson58=function(uid){if(!managerAllowed())return;managerUid=uid;q58('person58').value=uid;renderManagerOverview();};

let routeView191='',fitPending191=true;
function routeScope191(uid,day,person,channel,out){return JSON.stringify([uid,day,person,channel,!!out]);}
function managerWorkReady191(groups){return groups.every(g=>{const s=allWorkStates24.get(g.e.person.uid);return !!s&&s.status!=='loading';});}
drawRouteMap58=function(groups){
 if(!window.L||!managerAllowed()||activeView!=='admin')return;
 const models=routeModels58(groups),out=q58('out58').checked,scope=routeScope191(cloudUser.uid,managerDate,managerUid,channel58,out);
 if(scope!==routeView191){routeView191=scope;fitPending191=true;map58?.stop();}
 if(!map58){map58=L.map('routeMap58',{scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false}).setView([24.9,121.2],10);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'© OpenStreetMap contributors'}).addTo(map58);layer58=L.layerGroup().addTo(map58);}
 const key=JSON.stringify([scope,models.map(g=>[g.e.person.uid,g.models.map(m=>[m.row.id,m.gps,m.row.checkOutLat,m.row.checkOutLng,m.row.flags,m.row.workflow,m.row.seconds])])]);
 const bounds=models.flatMap(g=>g.models.flatMap(m=>m.gps?[m.gps,...(out&&workGpsValid([m.row.checkOutLat,m.row.checkOutLng])?[[m.row.checkOutLat,m.row.checkOutLng]]:[])]:[]));
 if(key!==mapKey58){
  mapKey58=key;const generation=++mapGeneration58,uid=cloudUser.uid,current=()=>managerAllowed()&&activeView==='admin'&&cloudUser?.uid===uid&&generation===mapGeneration58;
  layer58.clearLayers();const legend=q58('legend58');legend.replaceChildren();q58('routePeople58').replaceChildren();
  let pending=0,failures=0,references=0;const total=groups.reduce((n,g)=>n+g.rows.length,0);
  const status=()=>{if(current())text191(q58('routeStatus58'),managerDate+' · '+total+' 筆打卡'+(references?' · '+references+' 個名冊位置參考':'')+(pending?' · 載入 '+pending+' 條行車路線…':failures?' · '+failures+' 條道路暫無法取得，保留打卡點':''));};
  for(const g of models){
   const label=el58('span',name58(g.e));label.style.setProperty('--person-color',g.color);legend.append(label);const points=[];
   g.models.forEach((m,i)=>{
    if(!m.gps)return;points.push(m.gps);references+=m.source==='store'?1:0;
    const bad=flags58(m.row),popup=el58('div');popup.append(el58('b',(i+1)+'. '+m.row.name),el58('p','停留 '+formatWorkSeconds(m.row.seconds)),el58('p',workflowText58(m.row)));
    if(bad.length)popup.append(el58('p',bad.map(t=>t.name).join('、'),'alert58'));
    const add=(gps,color,isOut=false)=>L.circleMarker(gps,{radius:isOut?6:9,color:bad.length?'#b64235':color,weight:bad.length?3:2,fillColor:color,fillOpacity:.85}).bindTooltip((i+1)+(isOut?' 離':''),{permanent:true,direction:isOut?'bottom':'top'}).bindPopup(popup.cloneNode(true)).addTo(layer58);
    add(m.gps,m.source==='store'?'#78858b':g.color);if(out&&workGpsValid([m.row.checkOutLat,m.row.checkOutLng]))add([m.row.checkOutLat,m.row.checkOutLng],'#d16c18',true);
   });
   if(points.length<2)continue;if(points.length>100){failures++;continue;}
   const roadKey=JSON.stringify(points),paint=route=>{if(current())L.geoJSON(route.geometry,{style:{color:g.color,weight:5,opacity:.8}}).addTo(layer58);};
   if(roadCache58.has(roadKey)){paint(roadCache58.get(roadKey));continue;}
   pending++;
   if(!roadPending58.has(roadKey)){
    const request=fetch(ROAD_ROUTE_SERVICE21+'/route/v1/driving/'+points.map(([lat,lng])=>lng+','+lat).join(';')+'?overview=full&geometries=geojson&steps=false',{signal:AbortSignal.timeout(20000),referrerPolicy:'no-referrer'}).then(async response=>{
     if(!response.ok)throw Error('route');const data=await response.json(),route=data.routes?.[0];if(data.code!=='Ok'||!validRoad37(route))throw Error('route');
     if(admin58()&&cloudUser?.uid===uid){roadCache58.set(roadKey,route);if(roadCache58.size>30)roadCache58.delete(roadCache58.keys().next().value);}return route;
    }).finally(()=>roadPending58.delete(roadKey));roadPending58.set(roadKey,request);
   }
   roadPending58.get(roadKey).then(paint).catch(()=>{failures++;}).finally(()=>{pending--;status();});
  }
  status();
 }
 // Fit only after the chosen scope is loaded; later callbacks preserve user zoom.
 if(fitPending191&&bounds.length&&managerWorkReady191(groups)){
  fitPending191=false;const expected=routeView191;
  requestAnimationFrame(()=>{if(!managerAllowed()||activeView!=='admin'||routeView191!==expected)return;map58.stop();map58.invalidateSize({pan:false});map58.fitBounds(bounds,{padding:[35,35],maxZoom:15,animate:false});});
 }
};

// One compact toolbar; the selected navigation tab already names this page.
const planningHead191=planning51.querySelector('.planning-head51');
planningHead191.querySelector('h2')?.remove();
const summary191=q58('planningSummary51');planningHead191.prepend(summary191);
const emptyTitle191=planningHead191.querySelector('div:first-of-type');if(emptyTitle191&&!emptyTitle191.children.length)emptyTitle191.remove();
planningHead191.append(planning51.querySelector('.route-controls'),planning51.querySelector('.route-tools190'));
planning51.setAttribute('aria-label','選店與路線');
const style191=el58('style');style191.textContent=`
#planning51 .planning-head51{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 10px}
#planning51 .planning-head51>#planningSummary51{flex:1;min-width:210px;margin:0;font-size:13px;line-height:1.5}
#planning51 .planning-head51 .route-controls{display:flex;flex-wrap:wrap;align-items:center;margin:0;gap:7px}
#planning51 .planning-head51 .route-tools190{display:flex;gap:7px;align-items:center}
#planning51 .planning-head51 button{min-height:38px;padding:7px 11px;font-size:13px}
#planning51 .planning-grid51{margin-top:0}
#dashboard58,#panel-admin{overflow-anchor:none}
#dashboard58 .manager-body58{--manager-height191:clamp(560px,calc(100dvh - 180px),760px);align-items:stretch}
#dashboard58 .manager-body58>.card{height:var(--manager-height191);min-height:0;overflow:hidden;box-sizing:border-box}
#dashboard58 .route-card58 #routeMap58{height:0;min-height:0;flex:1 1 0}
#dashboard58 .timeline-card58 .timeline58{height:0;min-height:0;max-height:none;flex:1 1 0;overflow:auto;scrollbar-gutter:stable}
#dashboard58 #routeStatus58{min-height:20px;line-height:20px;margin:0 0 10px}
#dashboard58 .person-card58{border:2px solid transparent;min-height:98px}
#dashboard58 .person-card58.selected58{border-color:var(--green)}
#dashboard58 .legend58{max-height:44px;overflow:auto;flex:none;min-height:18px}
#dashboard58 .manager-filters58>label{min-width:0}
#dashboard58 .manager-filters58 input,#dashboard58 .manager-filters58 select{width:100%;min-width:0;max-width:100%;box-sizing:border-box}
@media(max-width:900px){#dashboard58 .manager-filters58{grid-template-columns:repeat(2,minmax(0,1fr))}#dashboard58 .manager-body58>.route-card58{height:500px}#dashboard58 .manager-body58>.timeline-card58{height:620px}}
@media(max-width:600px){#planning51 .planning-head51>#planningSummary51{flex-basis:100%;min-width:0}
#planning51 .planning-head51>.route-controls{width:100%}#planning51 .planning-head51>.route-tools190{width:100%;display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
#planning51 .planning-head51>.route-tools190 button{min-width:0;padding:7px 2px;font-size:11px}
#dashboard58 .manager-body58>.route-card58{height:460px}#dashboard58 .manager-body58>.timeline-card58{height:560px}}
`;document.head.append(style191);
releaseButton.textContent='v1.91';releaseButton.setAttribute('aria-label','版本 v1.91，查看更新紀錄');
const release191=el58('article','','release-entry');release191.innerHTML='<b>v1.91</b><time>2026-12-09</time><p>修正管理總覽切換訪員與背景載入時的頁面跳動：保留訪員按鈕與焦點、固定地圖與工作明細框架，地圖只在查看範圍切換後定位一次。選店頁移除重複標題，將摘要與操作合併為緊湊工具列。</p>';releaseHistory.querySelector('h2').after(release191);
if(activeView==='admin')renderManagerOverview();


// Status polling must never invalidate an unchanged published receipt.
let completedSeen192={uid:'',signature:''};
function completedSignature192(jobs){
 const newest=new Map();for(const job of jobs||[])if(job.status==='done'&&!newest.has(job.owner))newest.set(job.owner,job);
 return JSON.stringify([...newest].map(([owner,j])=>[owner,j.id,j.finishedAt||'']).sort((a,b)=>a[0].localeCompare(b[0])));
}
runDailyRefresh=async function(manual=false){
 if(!plannerAccessReady()||document.hidden||globalDaily36.busy||manual&&!isPlannerAdmin())return;
 if(!manual&&Date.now()<globalDaily36.next)return;
 const state=await refreshDesktop189();if(!state?.enabled)return;
 const uid=cloudUser.uid;if(completedSeen192.uid!==uid)completedSeen192={uid,signature:''};
 if(!manual&&dailySlot79()===0){globalDaily36.state={day:todayRouteDate(),status:'waiting_8'};globalDaily36.next=Date.now()+30000;drawGlobalDaily36();return;}
 globalDaily36.busy=true;
 try{
  if(manual)await queueDesktop189({all:true});else await desktopRpc189('daily');
  const current=await refreshDesktop189(true);if(!current||cloudUser?.uid!==uid)return;
  const latest=new Map();for(const job of current.jobs)if(!latest.has(job.owner)&&new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(job.requestedAt))===todayRouteDate())latest.set(job.owner,job);
  const jobs=[...latest.values()],done=jobs.filter(j=>j.status==='done').length,failed=jobs.filter(j=>j.status==='failed').length;
  globalDaily36.state={day:todayRouteDate(),total:jobs.length,done,failed,status:!jobs.length?'not_started':done===jobs.length?'done':done+failed===jobs.length?'partial_failure':'pending'};
  globalDaily36.error='';globalDaily36.next=Date.now()+15000;
  // refreshCompanyCache36 already compares source receipts. Do not clear that guard.
  if(done)await refreshCompanyCache36();
  const signature=completedSignature192(current.jobs);
  if(cloudUser?.uid===uid&&signature!==completedSeen192.signature&&managerAllowed()){
   await connectManagerWork24(true);if(cloudUser?.uid===uid)completedSeen192.signature=signature;
  }
  drawGlobalDaily36();drawGlobalControls40();
 }catch(e){globalDaily36.error='電腦同步尚未確認：'+e.message;drawGlobalDaily36();}
 finally{globalDaily36.busy=false;drawGlobalControls40();}
};

// Read into a separate batch; publish only once all people have finished reading.
let workBatch192=null,publishedWork192=null;
async function fetchWork192(person,period,current){
 if(person.pendingCompany)return pendingWork42(person,period);
 const collection=name=>firebaseApi.collection(firestore,'route_map_test_users',person.uid,name),ref=firebaseApi.doc(collection('workSnapshots'),period),snap=await firebaseApi.getDoc(ref);
 if(!current())return null;if(!snap.exists())return {person,status:'missing',source:[],meta:null};
 const meta=snap.data();if(!validWorkMeta24(meta))throw Error('工作報表格式不符');const items=[];
 for(let offset=0;offset<meta.chunks;offset+=8){
  const parts=await Promise.all(Array.from({length:Math.min(8,meta.chunks-offset)},(_,i)=>firebaseApi.getDoc(firebaseApi.doc(collection('workRecords'),period+'_'+meta.requestId+'_'+(offset+i)))));
  if(!current())return null;for(const part of parts){if(!part.exists()||!Array.isArray(part.data().items))throw Error('工作資料尚未載入完整');items.push(...part.data().items);}
 }
 if(items.length!==meta.count)throw Error('工作資料筆數不符');const ids=new Set();
 for(const item of items){if(!item||typeof item.id!=='string'||ids.has(item.id)||['code','name','owner','checkInAt','completedAt'].some(k=>typeof item[k]!=='string'))throw Error('工作紀錄格式不符');ids.add(item.id);}
 const latest=await firebaseApi.getDoc(ref);if(!current())return null;
 if(!latest.exists()||latest.data().requestId!==meta.requestId)throw Error('工作資料更新中，保留上次資料');
 return {person,status:'ready',source:items,meta};
}
function workKey192(uid,period,people){return JSON.stringify([uid,period,people.map(p=>[p.uid,p.pendingCompany?pendingManagerCache42.get(p.profileId)?.updatedAt||'':'']).sort((a,b)=>a[0].localeCompare(b[0]))]);}
connectManagerWork24=function(force=false){
 if(plannerAccessReady()&&isPlannerAdmin()&&!['admin','progress'].includes(activeView))return;
 if(!managerAllowed()){allWorkGeneration24++;allWorkKey24='';allWorkQueue24=[];allWorkStates24.clear();workBatch192=null;publishedWork192=null;return;}
 const uid=cloudUser.uid,period=managerPeriod,people=[...managerPeople.values()],key=workKey192(uid,period,people);
 allWorkKey24=key;
 if(workBatch192?.key===key&&(workBatch192.pending||!force&&workBatch192.committed))return workBatch192.promise;
 const keep=publishedWork192?.uid===uid&&publishedWork192.period===period,previous=keep?new Map(allWorkStates24):new Map();
 const batch={uid,period,key,pending:true,committed:false,canKeep:keep,errors:0,promise:null};workBatch192=batch;
 allWorkGeneration24++;allWorkQueue24=[];
 if(!keep){allWorkStates24=new Map(people.map(person=>[person.uid,{person,status:'loading',source:[],meta:null}]));mapGeneration58++;mapKey58='';layer58?.clearLayers();}
 const current=()=>workBatch192===batch&&cloudUser?.uid===uid&&plannerAccessReady()&&isPlannerAdmin()&&managerPeriod===period;
 const staged=new Map();let cursor=0;
 const worker=async()=>{while(cursor<people.length){const person=people[cursor++];try{const value=await fetchWork192(person,period,current);if(value)staged.set(person.uid,value);}catch(e){const old=previous.get(person.uid);batch.errors++;staged.set(person.uid,old?.status==='ready'?{...old,refreshError192:e.message}:{person,status:'error',source:[],meta:null,error:e.message});}if(!current())return;}};
 batch.promise=Promise.all(Array.from({length:Math.min(3,people.length)},worker)).then(()=>{
  if(!current())return false;
  allWorkStates24=staged;publishedWork192={uid,period};batch.committed=true;batch.pending=false;
  if(managerAllowed()){drawManagerWork24();renderManagerOverview();}return true;
 }).finally(()=>{batch.pending=false;});
 if(managerAllowed())drawManagerWork24();return batch.promise;
};
const dailyBefore192=drawDaily58;
drawDaily58=function(){
 if(workBatch192?.pending&&!workBatch192.canKeep&&activeView==='admin'){
  text191(q58('dayCount58'),'載入中');text191(q58('routeStatus58'),'正在讀取全員工作資料…');
  const root=q58('timeline58'),key='loading192:'+workBatch192.key;
  if(root.dataset.key!==key){root.dataset.key=key;root.replaceChildren(el58('p','全員資料讀取完成後會一次顯示。','notice'));}return;
 }
 return dailyBefore192();
};
drawManagerGps38=drawDaily58;
const dashboardBefore192=renderDashboard191;
renderDashboard191=function(){dashboardBefore192();if(activeView!=='admin'||!managerAllowed())return;
 if(workBatch192?.pending){
  if(!workBatch192.canKeep)for(const card of [...q58('totals58').children].slice(0,2))text191(card.querySelector('strong'),'—');
  const load=q58('load58');text191(load,load.textContent.replace(/ · 正在讀取全員工作資料…$/,'')+' · 正在讀取全員工作資料…');
 }else if(workBatch192?.errors){const load=q58('load58');text191(load,load.textContent+' · '+workBatch192.errors+' 位讀取未完成，已有資料仍保留');}
};
renderDashboard58=renderDashboard191;

// A route stop occupies one line; typing notes does not recreate the editor.
function tripKey192(rows){return JSON.stringify([cloudUser?.uid,routeDate,rows.map(r=>[r.code,r.name,r.gps,stopKind28(r),routeNotes28[r.code]||''])]);}
renderTrip=function(){
 if(drag28?.active)return;const root=document.getElementById('tripList'),rows=selectedRecords(),key=tripKey192(rows);
 text191(document.getElementById('routeStopCount'),rows.length+' 個地點');if(root.dataset.key192===key)return;
 root.dataset.key192=key;root.replaceChildren();
 for(const [i,r]of rows.entries()){
  const kind=stopKind28(r),row=el58('article','','triprow route-row192 route-'+kind+'28');row.dataset.code=r.code;
  const drag=makeAction('⠿',()=>{});drag.className='drag-handle28';drag.setAttribute('aria-label','長按拖曳 '+r.name+'；鍵盤上下鍵調整');
  const number=el58('div',i+1,'tripnum'),text=el58('div','','triptext'),name=el58('b',r.name);name.title=r.name;text.append(name);
  if(kind!=='own')text.append(el58('small',kind==='personal'?'私人':'支援','route-kind192'));
  const note=el58('input','','route-note28');note.type='text';note.maxLength=1000;note.placeholder='備註';note.value=routeNotes28[r.code]||'';note.setAttribute('aria-label',r.name+' 路線備註');
  note.oninput=()=>{if(note.value)routeNotes28[r.code]=note.value;else delete routeNotes28[r.code];root.dataset.key192=tripKey192(selectedRecords());dirty();};
  const actions=el58('div','','tripactions');
  if(validGps(r.gps)){const nav=el58('a','導航','navlink primary popup-nav22');nav.href=navigateUrl(r);nav.target='_blank';nav.rel='noopener noreferrer';actions.append(nav);}
  const remove=makeAction('移除',()=>choose(r.code,false));remove.className='route-remove192';remove.setAttribute('aria-label','將 '+r.name+' 移出路線');actions.append(remove);
  row.append(drag,number,text,note,actions);bindDrag28(drag,row,r.code);root.append(row);
 }
};
const style192=el58('style');style192.textContent=`
#planningRoute51 #tripList .route-row192{display:grid!important;grid-template-columns:20px 24px minmax(110px,.95fr) minmax(120px,1.25fr) auto!important;align-items:center;gap:7px;padding:6px 4px!important;min-height:48px;margin:0 0 4px;border-radius:8px}
#planningRoute51 #tripList .route-row192 .triptext{display:flex;align-items:center;gap:5px;min-width:0;width:auto!important}
#planningRoute51 #tripList .route-row192 .triptext>b{font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.route-kind192{font-size:10px;color:var(--muted);flex:none}
#planningRoute51 #tripList .route-row192 .route-note28{min-width:0;width:100%;min-height:32px;height:32px;margin:0!important;padding:5px 8px;font-size:13px}
#planningRoute51 #tripList .route-row192 .tripactions{display:flex!important;flex-direction:row!important;flex-wrap:nowrap!important;width:auto!important;gap:5px;padding:0}
#planningRoute51 #tripList .route-row192 .tripactions>*{width:auto!important;min-width:0!important;min-height:32px;padding:6px 8px;font-size:12px;white-space:nowrap}
#planningRoute51 #tripList .route-row192 .tripnum{height:23px;width:23px;min-width:0;font-size:13px;display:grid;place-items:center}
#planningRoute51 #tripList .route-row192 .drag-handle28{font-size:18px;min-width:16px;min-height:32px;padding:0}
#planning51 #planningMap51{height:clamp(420px,54dvh,680px);min-height:420px}
#planning51 #planningRoute51{min-height:90px;max-height:280px}
@media(max-width:800px){
 #planning51 .planning-grid51>.card:first-child{display:none!important}
 #planning51 .planning-head51>.route-controls,#planning51 .planning-head51>.route-tools190{display:none!important}
 #planning51 .planning-head51{margin:0 0 6px;gap:0}#planning51 .planning-head51>#planningSummary51{font-size:12px;margin:0;line-height:18px}
 #planning51 .planning-grid51>.route-card190{padding:9px;min-height:0}
 #planning51 #planningMap51{height:calc(100dvh - 235px);min-height:360px}
 #planning51 #planningRoute51{max-height:210px;min-height:50px}
 #planning51 .planning-title51 h3{font-size:14px}#planning51 .map-tools190{margin-top:6px;gap:5px}
 #planning51 .map-tools190>*{font-size:12px;min-height:32px;height:32px;padding:5px 7px}
 #planningRoute51 #tripList .route-row192{grid-template-columns:16px 21px minmax(45px,.9fr) minmax(55px,1.1fr) auto!important;gap:4px;padding:5px 1px!important;min-height:42px}
 #planningRoute51 #tripList .route-row192 .triptext>b{font-size:12px}
 #planningRoute51 #tripList .route-row192 .route-note28{font-size:12px;padding:4px;min-height:30px;height:30px}
 #planningRoute51 #tripList .route-row192 .tripactions{gap:3px}
 #planningRoute51 #tripList .route-row192 .tripactions>*{min-height:30px;padding:5px;font-size:11px}
 #planningRoute51 #tripList .route-row192 .route-remove192{font-size:0;width:25px!important;padding:0}
 #planningRoute51 #tripList .route-row192 .route-remove192:after{content:'×';font-size:19px}
 #planningRoute51 #tripList .route-row192 .tripnum{width:20px;height:20px;font-size:12px}
 #dashboard58 .manager-body58>.route-card58{height:calc(100dvh - 140px);min-height:500px}
 #dashboard58 .route-card58>.notice,#dashboard58 .route-card58 .eyebrow58{display:none!important}
}
`;document.head.append(style192);
releaseButton.textContent='v1.92';releaseButton.setAttribute('aria-label','版本 v1.92，查看更新紀錄');
const release192=el58('article','','release-entry');release192.innerHTML='<b>v1.92</b><time>2026-12-09</time><p>修正每日狀態輪詢重複清除快取，避免總覽工作數字反覆歸零；全員工作讀取完成後一次顯示，重新讀取時保留上次資料。路線備註移至店名右側、每站縮為一行；手機選店與路線以大地圖與精簡行程為主，隱藏缺訪選店框及上方工具。</p>';releaseHistory.querySelector('h2').after(release192);
render();if(managerAllowed())renderManagerOverview();
