function roadUrl91(points){return ROAD_ROUTE_SERVICE21+'/route/v1/driving/'+points.map(([lat,lng])=>lng+','+lat).join(';')+'?overview=full&geometries=geojson&steps=false';}
function routeInput91(){return JSON.stringify([DEPOT.gps,autoDepotStart,selectedRecords().map(x=>[String(x.code),validGps(x.gps)?x.gps.map(Number):null]).sort((a,b)=>a[0].localeCompare(b[0]))]);}
const orderKey91=()=>cloudUser?'planner-route-order91:'+cloudUser.uid+':'+routeDate:null;
function rememberOrder91(){if(!cloudUser||!plannerAccessReady()||!autoPreferenceReady||routeBusy||autoRouteDone!==autoRouteSignature())return;deviceWrite37(orderKey91(),{uid:cloudUser.uid,day:routeDate,input:routeInput91(),codes:[...chosen]});}
const autoBefore91=scheduleAutomaticRoute;
scheduleAutomaticRoute=function(){
 if(cloudUser&&plannerAccessReady()&&autoPreferenceReady){const saved=deviceRead37(orderKey91());if(saved?.uid===cloudUser.uid&&saved.day===routeDate&&saved.input===routeInput91()&&JSON.stringify(saved.codes)===JSON.stringify([...chosen])){autoRouteDone=autoRouteSignature();}}
 const result=autoBefore91();rememberOrder91();return result;
};
const persistBefore91=persistTrip;persistTrip=function(){const input=plannerAccessReady()&&autoPreferenceReady?routeInput91():null,saved=input?deviceRead37(orderKey91()):null;persistBefore91();if(saved?.uid===cloudUser?.uid&&saved.input===input&&!routeBusy){autoRouteDone=autoRouteSignature();rememberOrder91();}};
const hydratePending91=new Set(),hydrated91=new Set(),seeded91=new Set();
const roadBefore91=scheduleRoad21;scheduleRoad21=function(){
 if(plannerAccessReady()&&autoPreferenceReady&&activeView==='map'&&!routeBusy){const uid=cloudUser.uid,key=roadKey21(),points=roadPoints21();
  if(roadState21.key===key&&roadState21.status==='done'&&validRoad37(roadState21.route)){if(!seeded91.has(key)){seeded91.add(key);PlannerRoadCache91.store(roadUrl91(points),{code:'Ok',routes:[roadState21.route]});}return roadBefore91();}
  if(points.length>=2&&!hydrated91.has(key)){
   if(!hydratePending91.has(key)){hydratePending91.add(key);PlannerRoadCache91.read(roadUrl91(points)).then(data=>{if(cloudUser?.uid!==uid||roadKey21()!==key)return;const r=data?.routes?.[0];if(validRoad37(r)){clearTimeout(roadTimer21);roadController21?.abort();roadCache21.set(key,r);roadState21={key,status:'done',route:r,error:''};roadRetry21=0;document.documentElement.dataset.roadCache91='device';}}).finally(()=>{hydratePending91.delete(key);hydrated91.add(key);if(cloudUser?.uid===uid&&roadKey21()===key)render();});}return;
  }
 }
 return roadBefore91();
};
// Existing map/manager/scheduling requests also use the persistent fetch cache.
// Save completed results immediately; iOS need not run an unload callback.
const renderBefore91=render;render=function(){renderBefore91();rememberOrder91();};
releaseButton.textContent='v1.91';releaseButton.setAttribute('aria-label','版本 v1.91，查看更新紀錄');const release91=el58('article','','release-entry');release91.innerHTML='<b>v1.91</b><time>2026-12-07</time><p>行車路線完成即保存至裝置資料庫，iPhone 主畫面 App 重開可沿用；同帳號的路線、排班及歷史跑點共用已計算結果。依帳號、店點座標及順序辨識，新增、減少、改序或出發位置變更才重算。保留各日已安排順序，不因背景資料更新重排。</p>';releaseHistory.querySelector('h2').after(release91);render();

