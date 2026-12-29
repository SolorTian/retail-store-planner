(()=>{
// Keep the two fuel actions together, including on a narrow screen.
const fuelForm=document.getElementById('fuelForm30'),fetchButton=document.getElementById('fuelFetch30'),fuelActions=document.createElement('div');fuelActions.id='fuelActions206';fuelActions.className='fuel-actions206';fetchButton.before(fuelActions);fuelActions.append(fetchButton,fetcButton66);fetcButton66.type='button';
const style=document.createElement('style');style.textContent='.fuel-actions206{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0}.fuel-actions206>button{width:auto;flex:none;white-space:nowrap}@media(max-width:600px){.fuel-actions206{gap:6px}.fuel-actions206>button{font-size:12px;padding:9px 10px;min-height:42px}}';document.head.append(style);
const updateLabel=text=>/^(更新|重新更新|重新載入|重新比對|取得.*資料|讀取已存資料)/.test(String(text||'').trim());
function statusNode(button){return button?.closest('.picture-inbox201')?.querySelector('.picture-range201 + p')||(button?.closest('#fuelTargetForm73')?document.getElementById('fuelTargetStatus73'):button?.closest('#panel-projects')?document.getElementById('surveyStatus69'):button?.closest('#panel-fuel')?document.getElementById('fuelStatus30'):null);}
async function finishSurvey(progress,uid){
 if(!job69?.id||!['pending','reading'].includes(job69.status))return;
 const id=job69.id;for(;;){
  if(cloudUser?.uid!==uid)throw Error('登入成員已變更');
  const state=plannerResult(await supabasePlannerClient.rpc('planner_survey_status',{request_id:id}));
  if(state.status==='error')throw Error(state.error||'專案報表更新未完成，原報表仍保留');
  if(state.status==='done')return;
  progress(state.status==='pending'?'專案問卷報表正在排隊讀取；此工作使用報表服務':'正在讀取專案問卷與照片連結…');
  await new Promise(r=>setTimeout(r,5000));
 }
}
async function runUpdate(label,fn,button){
 const uid=cloudUser?.uid,status=statusNode(button),before=status?.textContent||'',project=!!button?.closest('#panel-projects'),surveyRequest=project&&!button?.closest('.picture-inbox201')&&/更新資料|更新圖片|報表|問卷/.test(label);
 try{return await PlannerProgress206.run(label,async progress=>{
  const timer=setInterval(()=>{if(cloudUser?.uid===uid&&status?.textContent&&status.textContent!==before)progress(status.textContent);},350);
  try{const result=await fn();if(surveyRequest)await finishSurvey(progress,uid);const text=status?.textContent||'';if(/失敗|未完成|未啟動|尚未確認|無法/.test(text))throw Error(text);return result;}finally{clearInterval(timer);}
 });}catch(err){toast(err.message);}
}
const guarded=new WeakMap();
function guard(button){if(!button||!updateLabel(button.textContent)||typeof button.onclick!=='function'||guarded.get(button)===button.onclick)return button;const fn=button.onclick;button.dataset.progress206='true';button.onclick=function(event){return runUpdate(button.textContent,()=>fn.call(button,event),button);};guarded.set(button,button.onclick);return button;}
const makeBefore=makeAction;makeAction=function(...args){return guard(makeBefore(...args));};
for(const button of document.querySelectorAll('button'))guard(button);
// The month-data button submits a form instead of using an onclick handler.
const submitBefore=fuelForm.onsubmit;fuelForm.onsubmit=function(event){event.preventDefault();return runUpdate('取得月份資料',async()=>{
 const period=document.getElementById('fuelMonth30').value;
 if(!workWindow(currentWorkPeriod()).periods.includes(period))return submitBefore.call(fuelForm,event);
 if(fuelBusy30)throw Error('月份資料仍在處理，請稍候');fuelBusy30=true;fetchButton.disabled=true;
 try{await fuelSave34;await fuelStore34(await fetchFuel30(period));}finally{fuelBusy30=false;fetchButton.disabled=false;}
},fetchButton);};
const targetForm=document.getElementById('fuelTargetForm73');if(targetForm)targetForm.onsubmit=function(event){event.preventDefault();return runUpdate('取得訪員月份資料',()=>fetchTarget73(),document.getElementById('fuelTargetFetch73'));};
const renderBefore=render;render=function(){renderBefore();for(const button of document.querySelectorAll('button'))guard(button);};
releaseButton.textContent='v2.06';releaseButton.setAttribute('aria-label','版本 v2.06，查看更新紀錄');
})();
