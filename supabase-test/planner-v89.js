const statusButton89=makeAction('資料更新狀況',()=>showStatus89(false));statusButton89.id='updateStatusButton89';document.querySelector('header').append(statusButton89);
const statusModal89=document.createElement('div');statusModal89.className='modal';statusModal89.id='updateNotice89';statusModal89.innerHTML='<section class="dialog update-dialog89" role="dialog" aria-modal="true" aria-labelledby="updateNoticeTitle89"><h2 id="updateNoticeTitle89">資料更新狀況</h2><div id="updateNoticeBody89"></div><button class="primary" id="updateNoticeClose89">知道了</button></section>';document.body.append(statusModal89);document.getElementById('updateNoticeClose89').onclick=()=>closeModal('updateNotice89');
const css89=document.createElement('style');css89.textContent='#updateStatusButton89{margin-left:auto;min-height:36px;padding:6px 10px;font-size:12px;white-space:normal;max-width:210px}.update-dialog89{width:min(520px,94vw);max-height:85dvh;overflow:auto}.update-dialog89 li{margin:9px 0}.update-dialog89 .update-next89{background:#eaf6f2;padding:14px;border-radius:10px;line-height:1.7}@media(max-width:600px){#updateStatusButton89{font-size:11px;max-width:150px}.update-dialog89{padding:22px}}';document.head.append(css89);
let noticeUid89='',noticeTimer89=null,noticeBusy89=false;
function statusModel89(){return PlannerStatus89.notice(globalDaily36.state,receiptData23);}
function showStatus89(automatic=false){
 if(!plannerAccessReady()||document.hidden)return false;
 if(automatic&&[...document.querySelectorAll('.modal')].some(x=>x.classList.contains('show')||x.classList.contains('open')||getComputedStyle(x).display!=='none'&&x!==statusModal89))return false;
 const n=statusModel89(),box=document.getElementById('updateNoticeBody89');box.replaceChildren();
 const title=document.getElementById('updateNoticeTitle89');title.textContent=n?(n.full?'今天的資料已更新':'部分資料已更新'):'資料更新狀況';
 const add=(text,cls='')=>{const p=document.createElement('p');p.textContent=text;p.className=cls;box.append(p);};
 if(n){add('你的資料更新至 '+n.time+'（台灣時間）');const list=document.createElement('ul');for(const text of n.items){const li=document.createElement('li');li.textContent=text;list.append(li);}box.append(list);
  if(n.extras)add(isPlannerAdmin()?'本次全員資料、問卷選單及專案報表皆已完成。':'本次全員資料與問卷選單皆已完成。');
  else if(n.partial)add('全員更新有部分項目未完成；你的已更新項目如上，其他資料保留上次版本。');
  else if(globalDaily36.state?.status==='pending')add('其他訪員資料或問卷仍在背景更新，你可以繼續使用。');
  else add('以上為你的實際更新紀錄；未列出的資料尚未確認更新。');
 }else add(globalDaily36.state?.status==='pending'?'本時段正在背景更新，完成後會提示；目前可使用上次資料。':'目前尚未確認今天的更新完成紀錄，保留上次資料。');
 const hour=PlannerStatus89.clock(Date.now()).hour,next=n?.next||((hour<8?'今天 08:00 起':hour<15?'今天 15:00 起':'明天 08:00 起')+'，由第一位已登入成員開啟網站後觸發。');add('下一次更新：'+next,'update-next89');
 add('每天上午 08:00、下午 15:00 各觸發一次；完成時間依實際讀取進度。');openModal('updateNotice89');if(n?.full&&!automatic){try{localStorage.setItem('planner-update-seen89:'+cloudUser.uid+':'+n.day+':'+n.slot,n.stamp);}catch{}}return true;
}
async function updateNotice89(){
 if(!plannerAccessReady()){statusButton89.hidden=true;return;}
 statusButton89.hidden=false;const n=statusModel89();statusButton89.textContent=n?'資料 '+n.time+' · 更新狀況':globalDaily36.state?.status==='pending'?'資料更新中…':'資料更新狀況';
 const uid=cloudUser.uid;if(uid!==noticeUid89){noticeUid89=uid;}
 if(!n?.full||cloudBusy||document.hidden)return;
 const key='planner-update-seen89:'+uid+':'+n.day+':'+n.slot,stamp=n.stamp;
 try{if(localStorage.getItem(key)===stamp)return;}catch{}
 if(noticeBusy89)return;noticeBusy89=true;
 try{if(!await refreshCompanyCache36()||cloudUser?.uid!==uid)return;}catch{return;}finally{noticeBusy89=false;}
 if(showStatus89(true)){try{localStorage.setItem(key,stamp);}catch{}}
}
const dailyBefore89=runDailyRefresh;runDailyRefresh=async function(...args){const uid=cloudUser?.uid;try{return await dailyBefore89(...args);}finally{if(cloudUser?.uid===uid)updateNotice89();}};
const receiptBefore89=drawReceipt23;drawReceipt23=function(data){receiptBefore89(data);clearTimeout(noticeTimer89);noticeTimer89=setTimeout(updateNotice89,1200);};
// Remember only a local, inert visual preview. Auth and all cloud permissions remain authoritative.
let previewTimer89;
function savePage89(){
 if(!plannerAccessReady()||document.hidden||document.querySelector('.modal.show,.modal.open'))return;
 const panel=document.querySelector('.panel.active');if(!panel||['data','admin'].includes(activeView))return;
 const clone=panel.cloneNode(true);clone.querySelectorAll('script,iframe,object,embed,style,link,form,input[type=password],input[type=hidden]').forEach(x=>x.remove());
 clone.querySelectorAll('input,textarea,select').forEach((x,i)=>{const original=panel.querySelectorAll('input,textarea,select')[i];if(original&&x.tagName==='INPUT')x.setAttribute('value',original.value);});
 const label=document.createElement('h2');label.textContent=cloudUser.displayName||'上次頁面';const html=label.outerHTML+clone.outerHTML;if(html.length>1000000)return;
 try{const text=JSON.stringify({uid:cloudUser.uid,view:activeView,html});if(localStorage.getItem(PlannerStart89.key)!==text)localStorage.setItem(PlannerStart89.key,text);}catch{}
}
function schedulePage89(){if(!previewTimer89)previewTimer89=setTimeout(()=>{previewTimer89=null;savePage89();},800);}
const gateBefore89=refreshAccountGate;refreshAccountGate=function(){gateBefore89();if(plannerAccessReady()){PlannerStart89.remove();schedulePage89();}else if(cloudUser&&PlannerStart89.sessionUid()!==cloudUser.uid)PlannerStart89.remove();};
const switchBefore89=switchView;switchView=function(...args){const result=switchBefore89(...args);schedulePage89();return result;};
window.addEventListener('pagehide',savePage89);document.addEventListener('visibilitychange',()=>{if(!document.hidden){updateNotice89();runDailyRefresh();}});
// Explicit sign out clears the last-page preview; a new account cannot inherit it.
initCloud().then(()=>{const before=authApi.signOut;authApi.signOut=async function(...args){try{localStorage.removeItem(PlannerStart89.key);}catch{}PlannerStart89.remove();return before.apply(this,args);};refreshAccountGate();}).catch(()=>{});
setInterval(()=>{updateNotice89();},15000);
releaseButton.textContent='v1.89';releaseButton.setAttribute('aria-label','版本 v1.89，查看更新紀錄');const release89=el58('article','','release-entry');release89.innerHTML='<b>v1.89</b><time>2026-12-07</time><p>同裝置開站先顯示上次頁面，背景接續登入。上午、下午資料更新完成後提示實際更新時間、項目及下一次觸發時段；依帳號記住已讀通知，右上角可隨時查看。</p>';releaseHistory.querySelector('h2').after(release89);updateNotice89();refreshAccountGate();

