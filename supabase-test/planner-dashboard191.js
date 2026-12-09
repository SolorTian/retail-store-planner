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
