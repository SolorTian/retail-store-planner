/* Project downloads use the existing Chrome worker, without a separate local script. */
(()=>{
const pending=new Map();
window.addEventListener('message',event=>{const m=event.data;if(event.source!==window||event.origin!==location.origin||m?.channel!=='planner-photo-reply221')return;const job=pending.get(m.id);if(!job)return;pending.delete(m.id);clearTimeout(job.timer);m.error?job.reject(Error(m.error)):job.resolve(m.value);});
function photoWorker(action,payload={},timeout=35000){return new Promise((resolve,reject)=>{const id=crypto.randomUUID(),timer=setTimeout(()=>{pending.delete(id);reject(Error(action==='ping'?'請先載入巡店地圖外掛 2.2.1，並重新整理此頁；照片下載已整合到原外掛。':'外掛回應逾時，請確認 Chrome 仍在執行後重試'));},timeout);pending.set(id,{resolve,reject,timer});window.postMessage({channel:'planner-photo-request221',id,action,...payload},location.origin);});}
downloadPhotos71=async function(project,store=null,direct=false){
 if(!admin58()||download71)return;
 const uid=cloudUser.uid,controller=new AbortController();download71=controller;let plan=null,writable=null;
 const options=project.photoOptions204||{},name=options.archiveName?PhotoSelect204.clean(options.archiveName)+'.zip':PhotoZip71.clean(project.config.name)+(store?'_'+PhotoZip71.clean(store.name):options.keys?'_勾選照片':'_全部照片')+'.zip';
 const status=el58('p','正在連接 Chrome 外掛…'),bar=el58('progress'),cancel=makeAction('取消下載',()=>{controller.abort();if(plan)photoWorker('cancel',{planId:plan.id},5000).catch(()=>{});});
 downloadBody71.replaceChildren(el58('p',name+' · Chrome 外掛下載'),status,bar,cancel);openModal(downloadDrawer71.id);
 const check=()=>{if(!admin58()||cloudUser.uid!==uid||controller.signal.aborted)throw new DOMException('下載已取消','AbortError');};
 try{
  if(direct&&typeof window.showSaveFilePicker==='function'){const handle=await window.showSaveFilePicker({suggestedName:name,types:[{description:'ZIP照片壓縮檔',accept:{'application/zip':['.zip']}}]});writable=await handle.createWritable();}
  const capability=await photoWorker('ping',{},2500);if((options.keys||Object.values(options.names||{}).some(x=>String(x).trim()))&&!capability.selectivePhotos)throw Error('勾選或自訂照片檔名需要外掛 2.3.2，請從右上角下載新版並重新載入');if(project.problemInbox202&&!capability.inboxPhotos)throw Error('問題圖片全部下載需要外掛 2.3.1');check();
  plan=await photoWorker(project.problemInbox202?'prepareInbox':'prepare',project.problemInbox202?{scope:project.problemInbox202}:{projectId:project.id,store:store?{code:store.code,uid:store.uid||null}:null},120000);check();const selected=PhotoSelect204.selected(plan.items,options.keys);if(!selected.length)throw Error('請先勾選照片');bar.max=selected.length;bar.value=0;
  const parts=[],failed=[],names=new Set();let bytes=0,ok=0;
  const zip=new PhotoZip71.ZipWriter(async chunk=>{check();if(writable)await writable.write(chunk);else{bytes+=chunk.length;if(bytes>200*1024*1024)throw Object.assign(Error('照片超過200MB，請改用直接儲存大型ZIP'),{fatal:true});parts.push(chunk);}});
  for(let i=0;i<selected.length;i++){
   check();const {item,index}=selected[i];status.textContent='外掛下載 '+(i+1)+' / '+selected.length+'：'+item.context.store;
   let data=null,error;
   for(let attempt=0;attempt<3;attempt++){check();try{const response=await photoWorker('read',{planId:plan.id,index});check();if(!response?.bytesBase64)throw Error('未收到完整原圖');data=Uint8Array.from(atob(response.bytesBase64),c=>c.charCodeAt(0));break;}catch(e){if(e.name==='AbortError')throw e;error=e;if(attempt<2)await new Promise(r=>setTimeout(r,500*(attempt+1)));}}
   if(!data){failed.push(item.name+'：'+(error?.message||'原圖下載未完成'));bar.value=i+1;continue;}
   let fileName=PhotoNames75.filename(plan.template,item.context,data);if(options.names?.[item.photoKey])fileName=PhotoSelect204.clean(options.names[item.photoKey])+fileName.slice(fileName.lastIndexOf('.'));let base=fileName.replace(/\.[^.]+$/,''),ext=fileName.slice(base.length),count=1;
   while(names.has(fileName.toLowerCase()))fileName=base+'_'+String(++count).padStart(2,'0')+ext;names.add(fileName.toLowerCase());
   await zip.add(fileName,data);ok++;bar.value=i+1;
  }
  check();if(!ok)throw Error('原圖皆未下載成功：'+(failed[0]||'請檢查外掛連線'));
  if(failed.length)await zip.add('未完成照片清單.txt',new TextEncoder().encode(failed.join('\r\n')));
  await zip.finish();check();if(writable)await writable.close();else saveZip71(new Blob(parts,{type:'application/zip'}),name);
  status.textContent='已下載 '+ok+' / '+selected.length+' 張原圖'+(failed.length?'；'+failed.length+' 張未完成，詳見ZIP內清單。':'，ZIP 已完成。');
 }catch(e){try{await writable?.abort();}catch{}status.textContent=e.name==='AbortError'?'下載已取消，未產生未完成ZIP。':'下載未完成：'+e.message;if(/200MB/.test(e.message)&&typeof window.showSaveFilePicker==='function')downloadBody71.append(makeAction('直接儲存大型ZIP',()=>downloadPhotos71(project,store,true)));}
 finally{if(plan)photoWorker('cancel',{planId:plan.id},5000).catch(()=>{});download71=null;cancel.textContent='關閉';cancel.onclick=()=>closeModal(downloadDrawer71.id);}
};
releaseButton.textContent='v1.99';releaseButton.setAttribute('aria-label','版本 v1.99，查看更新紀錄');
})();
