// Persistent successful road results, scoped to the device's authenticated account.
(function(root){
 function valid(data){const r=data?.routes?.[0];return data?.code==='Ok'&&r&&Number.isFinite(r.distance)&&r.distance>=0&&Number.isFinite(r.duration)&&r.duration>=0&&r.geometry?.type==='LineString'&&Array.isArray(r.geometry.coordinates)&&r.geometry.coordinates.length>=2&&r.geometry.coordinates.length<=100000&&r.geometry.coordinates.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90);}
 function routeUrl(value){try{const u=new URL(value);return u.origin==='https://router.project-osrm.org'&&u.pathname.startsWith('/route/v1/driving/')&&u.searchParams.get('geometries')==='geojson'?u.href:null;}catch{return null;}}
 function key(uid,url){return uid&&routeUrl(url)?JSON.stringify([uid,routeUrl(url)]):null;}
 const core={valid,routeUrl,key};if(typeof module!=='undefined')module.exports=core;
 if(!root.document)return;
 const memory=new Map(),pending=new Map();let opening=null;
 function owner(){try{return JSON.parse(localStorage.getItem('route-map-supabase-test-auth')||'null')?.user?.id||null;}catch{return null;}}
 function bounded(p){let timer;return Promise.race([p,new Promise(resolve=>timer=setTimeout(()=>resolve(null),2000))]).finally(()=>clearTimeout(timer));}
 function database(){if(!opening)opening=new Promise(resolve=>{try{const r=indexedDB.open('planner-road91',1);r.onupgradeneeded=()=>r.result.createObjectStore('roads',{keyPath:'key'});r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};r.onerror=r.onblocked=()=>resolve(null);}catch{resolve(null);}});return bounded(opening);}
 async function read(k){if(memory.has(k))return memory.get(k);const db=await database();if(!db)return null;return bounded(new Promise(resolve=>{try{const r=db.transaction('roads').objectStore('roads').get(k);r.onsuccess=()=>{const v=r.result;if(v&&valid(v.data)){remember(k,v.data);resolve(v.data);}else resolve(null);};r.onerror=()=>resolve(null);}catch{resolve(null);}}));}
 function remember(k,data){memory.set(k,data);if(memory.size>40)memory.delete(memory.keys().next().value);}
 async function write(k,uid,data){if(!valid(data))return;remember(k,data);const db=await database();if(!db)return;await bounded(new Promise(resolve=>{try{const tx=db.transaction('roads','readwrite');tx.objectStore('roads').put({key:k,uid,data,savedAt:Date.now()});tx.oncomplete=tx.onerror=tx.onabort=()=>resolve();}catch{resolve();}}));}
 // Keep three months and at most 500 successful routes per account; never discard today's route on ordinary resume.
 async function prune(uid){const db=await database();if(!db)return;try{const tx=db.transaction('roads','readwrite'),store=tx.objectStore('roads'),rows=[];const req=store.openCursor();req.onsuccess=()=>{const c=req.result;if(c){if(c.value.uid===uid)rows.push(c.value);c.continue();return;}rows.sort((a,b)=>b.savedAt-a.savedAt);for(const [i,row]of rows.entries())if(i>=500||row.savedAt<Date.now()-93*86400000)store.delete(row.key);};}catch{}}
 function abortError(){return new DOMException('Aborted','AbortError');}
 function wait(p,signal){if(!signal)return p;if(signal.aborted)return Promise.reject(abortError());return new Promise((resolve,reject)=>{const abort=()=>{cleanup();reject(abortError());},cleanup=()=>signal.removeEventListener('abort',abort);signal.addEventListener('abort',abort,{once:true});p.then(x=>{cleanup();resolve(x);},e=>{cleanup();reject(e);});});}
 const original=root.fetch.bind(root);let writes=0;
 root.fetch=async function(input,init){const url=typeof input==='string'?input:input instanceof URL?input.href:null,uid=owner(),k=key(uid,url);if(!k||(init?.method&&init.method.toUpperCase()!=='GET'))return original(input,init);
  const signal=init?.signal;if(signal?.aborted)throw abortError();const saved=await wait(read(k),signal);if(owner()!==uid)throw abortError();
  if(saved){document.documentElement.dataset.roadCache91='device';return new Response(JSON.stringify(saved),{status:200,headers:{'Content-Type':'application/json','X-Planner-Route-Cache':'device'}});}
  if(!pending.has(k)){const task=(async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);try{const response=await original(input,{...init,signal:controller.signal});if(!response.ok)throw Error('道路服務暫時無法回應（'+response.status+'）');const data=await response.json();if(!valid(data))throw Error('這組店點無法取得行車路線');await write(k,uid,data);if(++writes%10===1)prune(uid);return data;}finally{clearTimeout(timer);}})().finally(()=>pending.delete(k));pending.set(k,task);}
  const data=await wait(pending.get(k),signal);if(owner()!==uid)throw abortError();document.documentElement.dataset.roadCache91='network';return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
 };
 root.PlannerRoadCache91={...core,owner,read:async url=>{const uid=owner(),k=key(uid,url);if(!k)return null;const data=await read(k);return owner()===uid?data:null;},store:async(url,data)=>{const uid=owner(),k=key(uid,url);if(k)await write(k,uid,data);}};
})(typeof window!=='undefined'?window:globalThis);


