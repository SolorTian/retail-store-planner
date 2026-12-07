// One daily office selection represents a two-task target, not duplicate store/date cells.
function officeExisting88(state,date){const c=state?.catalog?.customers?.find(x=>x.id==='7117'),n=c?.existingCounts88?.[date];return Math.max(Number.isInteger(n)?n:0,state?.result?.verified&&state.result.officeConfirmedDates88?.includes(date)?2:0);}
function officePending88(cells,state){return [...cells].reduce((n,c)=>n+(c.store==='7117'?Math.max(0,2-officeExisting88(state,c.date)):1),0);}
const evidenceBefore88=evidence56;
evidence56=function(state){const keys=evidenceBefore88(state);for(const key of [...keys])if(key.endsWith(':7117')&&officeExisting88(state,key.slice(0,10))<2)keys.delete(key);return keys;};
const groupsBefore88=groupPlans47;
groupPlans47=function(cells){return groupsBefore88(cells).map(g=>({...g,cells:g.cells.map(c=>c.store==='7117'?{...c,requiredTasks88:2}:c)}));};
const countBefore88=updateCount46;
updateCount46=function(){countBefore88();document.getElementById('scheduleDraftCount46').textContent=officePending88(schedule45.cells.values(),schedule45.state)+' 筆任務待上傳';};
const stateBefore88=drawScheduleState45;
drawScheduleState45=function(){stateBefore88();const b=document.getElementById('schedulePreview45');if(!busy47())b.textContent='上傳 '+officePending88(schedule45.cells.values(),schedule45.state)+' 筆排班';};
const draftBefore88=drawScheduleDraft45;
drawScheduleDraft45=function(){draftBefore88();const cells=[...schedule45.cells].sort(([a],[b])=>a.localeCompare(b));[...document.querySelectorAll('#scheduleDraft45 .assignment48')].forEach((row,i)=>{const c=cells[i]?.[1];if(c?.store!=='7117')return;const done=Math.min(2,officeExisting88(schedule45.state,c.date)),pair=el58('div','','office-pair88');for(const [i,label]of ['出發打卡','返所打卡'].entries()){const item=el58('div','','office-task88');item.append(el58('b',label),el58('span',i<done?'已預排':'待上傳'));pair.append(item);}row.querySelector('b').textContent='龍潭營業所 · 出發＋返所';row.querySelector('p')?.after(pair);});updateCount46();};
officeText86.textContent='營業所出發＋返所（2 筆）';
const officeRefresh88=new Set(),syncBefore88=syncRouteDraft56;
syncRouteDraft56=function(force=false){syncBefore88(force);if(!allowedSchedule45()||activeView!=='schedule'||!officeCheck86.checked||busy47()||refreshing68||pollDepth56)return;const c=schedule45.state?.catalog;if(c&&c.officePolicy88!==2){const key=cloudUser.uid+':'+todayRouteDate()+':'+period68();if(!officeRefresh88.has(key)){officeRefresh88.add(key);queueMicrotask(()=>refreshMonth68(true));}}};
const routeBefore88=drawPlanningRoute51;
drawPlanningRoute51=function(){routeBefore88();const box=document.getElementById('officeRouteState86');if(!box)return;box.querySelector('b').textContent='龍潭營業所 · 出發＋返所';const days=pickedDates48(),n=days.reduce((s,d)=>s+Math.max(0,2-officeExisting88(schedule45.state,d)),0);box.querySelector('small').textContent=n?'待安排 '+n+' 筆任務 · 指派本人':'出發、返所皆已預排 · 指派本人';};
const css88=el58('style');css88.textContent='.office-pair88{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}.office-task88{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;border:1px solid #c9ddd7;border-radius:10px;background:#f3faf7}.office-task88 span{font-size:12px;color:var(--muted)}@media(max-width:520px){.office-pair88{grid-template-columns:1fr}}';document.head.append(css88);
releaseButton.textContent='v1.88';releaseButton.setAttribute('aria-label','版本 v1.88，查看更新紀錄');const release88=el58('article','','release-entry');release88.innerHTML='<b>v1.88</b><time>2026-12-07</time><p>營業所勾選一次即安排本人當天出發、返所兩筆任務；已有一筆只補一筆，已有兩筆不重複建立。草稿顯示兩筆用途與待上傳數，逐次回讀本人工作確認後才繼續，不重送不明結果。</p>';releaseHistory.querySelector('h2').after(release88);if(activeView==='schedule'){drawScheduleDraft45();queueRouteSync56();}
