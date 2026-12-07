const mileageFailures90=new Map(),mileageWatch90=new Map();
function mileageModel90(models,ready=true){
 const points=models.filter(m=>workGpsValid(m.gps)).map(m=>m.gps),references=models.filter(m=>m.source==='store'&&workGpsValid(m.gps)).length;
 if(!ready)return {label:'當日里程：工作資料尚未同步'};
 if(!models.length)return {label:'當日里程：無打卡紀錄'};
 if(points.length<2)return {label:'當日里程：至少需要兩個打卡位置'};
 if(points.length>100)return {label:'當日里程：打卡位置過多，尚未計算'};
 return {points,key:JSON.stringify(points),references,incomplete:points.length<models.length};
}
function mileageText90(model,route){
 if(model.label)return model.label;
 if(!route||!Number.isFinite(route.distance)||route.distance<0)return '當日行車里程：暫時無法取得';
 return '當日行車約 '+(route.distance/1000).toFixed(1)+' 公里'+(model.incomplete?'（部分位置不足）':model.references?'（含名冊位置參考）':'');
}
function drawPersonMileage90(){
 if(!managerAllowed())return;
 const uid=cloudUser.uid,date=managerDate,channel=channel58,entries=entries58(),cards=[...q58('people58').querySelectorAll('.person-card58')].slice(1);
 const current=()=>managerAllowed()&&cloudUser?.uid===uid&&managerDate===date&&channel58===channel;
 for(const [i,e]of entries.entries()){
  const card=cards[i];if(!card)continue;let label=card.querySelector('.mileage90');if(!label){label=el58('strong','','mileage90');card.append(label);}
  const rows=dayRows58(e),group=routeModels58([{e,rows}])[0],model=mileageModel90(group.models,allWorkStates24.get(e.person.uid)?.status==='ready');
  label.title='依當天打卡點順序計算點與點之間的道路里程，非車輛里程表；不額外補入未打卡的出發與返所路段。'+(channel?'目前僅計算所選通路。':'');
  if(model.label){label.textContent=model.label;continue;}
  if(roadCache58.has(model.key)){label.textContent=mileageText90(model,roadCache58.get(model.key));continue;}
  if(Date.now()<(mileageFailures90.get(model.key)||0)){label.textContent=mileageText90(model,null);continue;}
  label.textContent='當日行車里程：計算中…';
  if(!roadPending58.has(model.key)){
   const request=fetch(ROAD_ROUTE_SERVICE21+'/route/v1/driving/'+model.points.map(([lat,lng])=>lng+','+lat).join(';')+'?overview=full&geometries=geojson&steps=false',{signal:AbortSignal.timeout(20000),referrerPolicy:'no-referrer'}).then(async response=>{if(!response.ok)throw Error('route');const data=await response.json(),route=data.routes?.[0];if(data.code!=='Ok'||!validRoad37(route)||route.distance<0)throw Error('route');if(admin58()&&cloudUser?.uid===uid){roadCache58.set(model.key,route);if(roadCache58.size>30)roadCache58.delete(roadCache58.keys().next().value);}return route;}).finally(()=>roadPending58.delete(model.key));roadPending58.set(model.key,request);
  }
  const watch=uid+':'+date+':'+channel+':'+model.key;if(mileageWatch90.has(watch))continue;
  mileageWatch90.set(watch,true);roadPending58.get(model.key).catch(()=>{mileageFailures90.set(model.key,Date.now()+60000);if(mileageFailures90.size>40)mileageFailures90.delete(mileageFailures90.keys().next().value);}).finally(()=>{mileageWatch90.delete(watch);if(current())drawPersonMileage90();});
 }
}
const dashboardBefore90=renderDashboard58;renderDashboard58=function(){dashboardBefore90();drawPersonMileage90();};
const overviewBefore90=renderManagerOverview;renderManagerOverview=function(){overviewBefore90();drawPersonMileage90();};
const style90=el58('style');style90.textContent='.person-card58 .mileage90{font-size:13px;line-height:1.5;color:var(--ink);display:block}.person-card58{min-width:185px}';document.head.append(style90);
releaseButton.textContent='v1.90';releaseButton.setAttribute('aria-label','版本 v1.90，查看更新紀錄');const release90=el58('article','','release-entry');release90.innerHTML='<b>v1.90</b><time>2026-12-07</time><p>修正手機快速開站預覽與正式選店按鈕互相干擾的載入失敗。管理總覽各訪員卡片新增當天打卡點間行車約公里數，與地圖共用道路結果；座標不足或服務失敗時不冒稱零公里。</p>';releaseHistory.querySelector('h2').after(release90);drawPersonMileage90();

