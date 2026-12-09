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
