(function(root){
'use strict';
function safeUrl(url){try{const u=new URL(url);return u.protocol==='https:'&&/^cdn-[0-9]+\.unidyna\.com$/.test(u.hostname)&&(!u.port||u.port==='443')&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/ttl\/public\/uploads\/pic\/survey\/ttl\/[A-Za-z0-9_/%.-]+\.(png|jpe?g|webp)$/i.test(u.pathname)&&!/%2e|%2f|%5c/i.test(String(url))&&!String(url).includes('\\');}catch{return false;}}
function manifest(project,list){
 if(!list.length||list.length>10000)throw Error('此範圍沒有照片，或超過一次一萬張上限，請分店匯出。');
 const used=new Set(),photos=list.map((item,i)=>{
  if(!safeUrl(item.url))throw Error('照片連結格式不符，請更新專案報表後重試。');
  let name=String(item.name||'照片_'+(i+1)+'.jpg').normalize('NFC').replace(/[\x00-\x1f<>:"/\\|?*]/g,'_').replace(/[. ]+$/g,'');
  if(!/\.(png|jpe?g|webp)$/i.test(name))throw Error('照片檔名格式不符');
  const ext=name.match(/\.[^.]+$/)[0];let base=name.slice(0,-ext.length).slice(0,150)||'照片';
  if(/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(base))base='_'+base;
  name=base+ext;let n=1;while(used.has(name.toLowerCase()))name=base+'_'+(++n)+ext;used.add(name.toLowerCase());
  return {url:item.url,name};
 });
 return {schema:1,project:String(project.config.name||'專案'),createdAt:new Date().toISOString(),photos};
}
root.ProjectPhoto198={safeUrl,manifest};
if(typeof module!=='undefined'){module.exports=root.ProjectPhoto198;return;}
let preparing=false;
async function exportScript(project,store=null){
 if(!admin58()||preparing)return;
 const uid=cloudUser.uid;preparing=true;
 try{
  const data=manifest(project,PhotoZip71.photos(project,store));
  toast('正在準備 '+data.photos.length+' 張照片的電腦下載包…');
  const parts=[],zip=new PhotoZip71.ZipWriter(async b=>parts.push(b));
  await zip.add('photos.json',new TextEncoder().encode(JSON.stringify(data,null,2)));
  for(const name of ['Download-Photos.ps1','Start.cmd','README.txt']){
   const r=await fetch(new URL('photo198/'+name,document.baseURI),{cache:'no-store',signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error('下載腳本尚未就緒（'+r.status+'），請稍後重試');
   const content=await r.text();if(/<!doctype|<html/i.test(content)||!content.trim())throw Error('腳本內容不正確');
   if(!admin58()||cloudUser.uid!==uid)throw Error('登入成員已變更，請重新操作');
   await zip.add(name,new TextEncoder().encode(name.endsWith('.cmd')?content.replace(/\r?\n/g,'\r\n'):content));
  }
  await zip.finish();
  if(!admin58()||cloudUser.uid!==uid)throw Error('登入成員已變更，請重新操作');
  saveZip71(new Blob(parts,{type:'application/zip'}),PhotoZip71.clean(project.config.name)+'_電腦下載包.zip');
  toast('下載包已準備：解壓縮後雙擊 Start.cmd，照片會存成 ZIP。');
 }catch(e){toast(e.message||'下載包準備失敗');}finally{preparing=false;}
}
const detailBefore=drawSurveyDetail69;
drawSurveyDetail69=function(){detailBefore();if(!admin58()||!current69)return;const p=current69,buttons=q58('surveyDetail69').querySelector('.survey-head69>div');if(buttons&&!buttons.querySelector('#surveyScript198')){const b=makeAction('用電腦腳本下載照片',()=>exportScript(p));b.id='surveyScript198';buttons.append(b);}};
const storeBefore=showSurveyStore69;
showSurveyStore69=function(row,c,result){storeBefore(row,c,result);if(!admin58()||!current69)return;const p=current69;surveyRecordBody69.prepend(makeAction('用電腦腳本下載此店照片',()=>exportScript(p,row)));};
const downloadBefore=downloadPhotos71;
downloadPhotos71=function(project,store=null,direct=false){const result=downloadBefore(project,store,direct);if(admin58()&&downloadBody71&&!downloadBody71.querySelector('[data-script198]')){const b=makeAction('改用電腦腳本下載',()=>exportScript(project,store));b.dataset.script198='true';downloadBody71.append(b);}return result;};
releaseButton.textContent='v1.98';releaseButton.setAttribute('aria-label','版本 v1.98，查看更新紀錄');
})(typeof window!=='undefined'?window:globalThis);

