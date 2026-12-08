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
