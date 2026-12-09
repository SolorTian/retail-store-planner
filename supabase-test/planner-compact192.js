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
