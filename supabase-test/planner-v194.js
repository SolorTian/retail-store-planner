// Route selection is always automatic; keep the map toolbar compact.
const initializeBefore194=initializeAutoPreference;
initializeAutoPreference=function(){initializeBefore194();autoRouteEnabled=true;};
const renderBefore194=render;
render=function(){autoRouteEnabled=true;renderBefore194();};
toggleAutoRoute=function(){autoRouteEnabled=true;scheduleAutomaticRoute();};
document.querySelectorAll('.suggestBtn').forEach(button=>{button.hidden=true;button.tabIndex=-1;});
const leftCard194=planning51.querySelector('.planning-grid51>.card:first-child');
const uploadBox194=document.createElement('div');uploadBox194.className='route-upload194';
uploadBox194.append(uploadRoute193,routeUploadStatus193);leftCard194.querySelector('.planning-title51').after(uploadBox194);
for(const button of planning51.querySelectorAll('.route-tools190 button'))if(['其他地點','匯出路線'].includes(button.textContent.trim()))button.remove();
for(const button of planning51.querySelectorAll('.planning-head51 .route-controls button'))if(button.textContent.includes('選店'))button.remove();

let timelineDay194='',timelineContext194='';
const time194=stamp=>new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(stamp));
const duration194=(a,b)=>{const minutes=Math.round((b-a)/60000);return minutes>=60?Math.floor(minutes/60)+' 小時'+(minutes%60?' '+minutes%60+' 分鐘':''):minutes+' 分鐘';};
function timelineNode194(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
function drawTimeline194(){
 const temporary=document.getElementById('temporaryUsage50');if(!temporary||!plannerAccessReady()||!workSnapshot)return;
 document.getElementById('workTimeline194')?.remove();
 const owner=document.getElementById('ownerFilter').value,context=cloudUser.uid+':'+workPeriod+':'+owner;
 const localToday=todayRouteDate(),items=workSnapshot.items;
 if(timelineContext194!==context){timelineContext194=context;timelineDay194=workPeriod===localToday.slice(0,7)?localToday:items.filter(r=>!owner||r.owner===owner).map(r=>String(r.checkInAt||'').slice(0,10)).filter(d=>d.startsWith(workPeriod)).sort().at(-1)||workPeriod+'-01';}
 const card=timelineNode194('article',undefined,'card work-timeline194');card.id='workTimeline194';
 const heading=timelineNode194('div',undefined,'timeline-heading194');heading.append(timelineNode194('h3','每日工作時間軸'));
 const dates=timelineNode194('div',undefined,'timeline-dates194'),input=document.createElement('input');input.type='date';input.value=timelineDay194;input.min=workPeriod+'-01';
 const parts=workPeriod.split('-').map(Number);input.max=workPeriod+'-'+new Date(parts[0],parts[1],0).getDate();input.setAttribute('aria-label','工作時間軸日期');
 input.onchange=()=>{if(input.value>=input.min&&input.value<=input.max){timelineDay194=input.value;drawTimeline194();}};
 for(const [label,delta]of [['前一天',-1],['後一天',1]]){const button=timelineNode194('button',delta<0?'‹':'›');button.type='button';button.setAttribute('aria-label',label);const stamp=timelineTimestamp194(timelineDay194+' 12:00')+delta*86400000,day=new Date(stamp+28800000).toISOString().slice(0,10);button.disabled=day<input.min||day>input.max;button.onclick=()=>{timelineDay194=day;drawTimeline194();};dates.append(button);if(delta<0)dates.append(input);}
 heading.append(dates);card.append(heading);
 const model=buildWorkTimeline194(items,timelineDay194,{owner});
 const info=timelineNode194('p',timelineDay194+' · 08:00 上班 · 12:00–13:00 午休 · 17:00 下班','notice');card.append(info);
 const strip=timelineNode194('div',undefined,'timeline-strip194');strip.setAttribute('aria-hidden','true');
 for(const s of model.segments){const part=timelineNode194('span',undefined,'timeline-'+s.kind);part.style.flex=String(s.end-s.start);part.title=time194(s.start)+'–'+time194(s.end)+' '+(s.visits.map(v=>v.name).join('、')||({lunch:'固定午休',gap:'無打卡紀錄',future:'尚未到此時段'}[s.kind]));strip.append(part);}
 const hours=timelineNode194('div',undefined,'timeline-hours194');for(const h of ['08:00','10:00','12:00','13:00','15:00','17:00']){const tick=timelineNode194('span',h);tick.style.left=((Number(h.slice(0,2))-8)/9*100)+'%';hours.append(tick);}card.append(strip,hours);
 const list=timelineNode194('ol',undefined,'timeline-list194');
 const appendRow=(range,title,note,kind)=>{const li=timelineNode194('li',undefined,'timeline-row194 timeline-'+kind),clock=timelineNode194('div',range,'timeline-clock194'),body=timelineNode194('div');body.append(timelineNode194('strong',title));if(note)body.append(timelineNode194('p',note));li.append(clock,body);list.append(li);};
 for(const s of model.segments){
  const range=time194(s.start)+'–'+time194(s.end),duration=duration194(s.start,s.end);
  if(s.visits.length){appendRow(range,s.visits.map(v=>v.name||v.code).join(' ／ '),duration+(s.visits.length>1?' · 多筆時間重疊':'')+(s.lunch?' · 固定午休期間仍有打卡':'')+'\n'+s.visits.map(v=>'到站 '+time194(v.start)+' · '+v.endSource+' '+time194(v.end)+(v.note?' · '+v.note:'')).join('\n'),'visit');}
  else if(s.lunch)appendRow(range,'午休',duration+' · 固定休息時段','lunch');
  else if(s.future)appendRow(range,'尚未到此時段',duration,'future');
  else appendRow(range,s.previous&&s.next?'兩站間隔':'無打卡紀錄',duration+(s.previous?' · 上一站 '+s.previous.name:' · 08:00 起')+(s.next?' → 下一站 '+s.next.name+' '+time194(s.next.start):' · 至 17:00 下班')+'\n此時段沒有完整停留紀錄，無法判定實際活動。','gap');
 }
 for(const v of model.visits.filter(v=>v.end===null))appendRow(time194(v.start),v.name||v.code,v.invalidEnd?'離站時間早於到站，需核對':'僅有到站，缺少離站／完成時間','gap');
 card.append(list);
 if(model.outside.length){const details=document.createElement('details');details.className='timeline-outside194';details.append(timelineNode194('summary','上班時段外紀錄 · '+model.outside.length+' 筆'));for(const v of model.outside)details.append(timelineNode194('p',v.name+' · 到站 '+workTimeLabel(v.checkInAt)+' · '+v.endSource+' '+(v.end===null?'未提供':workTimeLabel(v.endSource==='離站'?v.checkOutAt:v.completedAt))));card.append(details);}
 if(model.missing.length)card.append(timelineNode194('p',model.missing.length+' 筆當日預排工作沒有到站時間，未列為實際停留。','notice'));
 temporary.before(card);
}
const workBefore194=renderWorkPanel;renderWorkPanel=function(){workBefore194();drawTimeline194();};
const style194=document.createElement('style');style194.textContent=`
#planning51 .suggestBtn{display:none!important}#planning51 .planning-head51{gap:10px;margin-bottom:10px;min-height:40px}#planning51 .planning-head51>.route-controls{width:auto!important;flex:none!important;margin:0;flex-wrap:nowrap}#planning51 .planning-head51>.route-tools190{width:auto!important;flex:none!important;margin:0;gap:7px}#planning51 .planning-head51 .route-tools190 button{flex:none;min-width:0}#planning51 .route-controls .depot-choice{white-space:nowrap;margin:0}.route-upload194{padding:0 0 12px;border-bottom:1px solid var(--line);margin:0 0 12px}.route-upload194 #uploadRoute193{width:100%;min-height:42px;font-size:14px}.route-upload194 #routeUploadStatus193{margin:7px 0 0;font-size:12px;line-height:1.6}
#workTimeline194{grid-column:1/-1}.timeline-heading194{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.timeline-heading194 h3{margin:0}.timeline-dates194{display:flex;gap:6px;align-items:center}.timeline-dates194 input{width:155px;min-height:38px;padding:6px 9px}.timeline-dates194 button{padding:4px 12px;min-height:38px;font-size:22px}.timeline-strip194{display:flex;height:22px;border-radius:6px;overflow:hidden;margin-top:18px;background:#eef2f5}.timeline-strip194 span{min-width:1px}.timeline-visit{background:#e2f4ef}.timeline-strip194 .timeline-visit{background:#218978}.timeline-lunch{background:#fff3cc}.timeline-strip194 .timeline-lunch{background:#e7bc50}.timeline-gap{background:#f4f6f8}.timeline-future{background:#fafbfc;color:var(--muted)}.timeline-hours194{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin:5px 0 18px}.timeline-list194{list-style:none;padding:0;margin:0;display:grid;gap:5px}.timeline-row194{display:grid;grid-template-columns:115px 1fr;gap:12px;padding:12px 14px;border-radius:9px;border-left:3px solid transparent}.timeline-row194.timeline-visit{border-left-color:#218978}.timeline-row194.timeline-lunch{border-left-color:#d5a72f}.timeline-clock194{font-size:13px;font-variant-numeric:tabular-nums;padding-top:2px}.timeline-row194 strong{font-size:14px}.timeline-row194 p{margin:5px 0 0;font-size:12px;line-height:1.7;white-space:pre-line;overflow-wrap:anywhere;color:var(--muted)}.timeline-outside194{margin-top:12px;font-size:13px}.timeline-outside194 p{font-size:12px;line-height:1.7}
.timeline-hours194{position:relative;height:16px;display:block}.timeline-hours194 span{position:absolute;transform:translateX(-50%)}.timeline-hours194 span:first-child{transform:none}.timeline-hours194 span:last-child{transform:translateX(-100%)}
@media(max-width:800px){#planning51 .planning-head51>.route-controls,#planning51 .planning-head51>.route-tools190{display:none!important}.timeline-row194{grid-template-columns:88px 1fr;gap:8px;padding:10px 9px}.timeline-clock194{font-size:11px}.timeline-heading194{gap:8px}.timeline-heading194 h3{font-size:16px}.timeline-dates194 input{width:145px}.timeline-hours194{font-size:10px}}
`;document.head.append(style194);
releaseButton.textContent='v1.94';releaseButton.setAttribute('aria-label','版本 v1.94，查看更新紀錄');
const release194=document.createElement('article');release194.className='release-entry';release194.innerHTML='<b>v1.94</b><time>2026-12-10</time><p>選店與路線固定自動安排，簡化工具列；一鍵上傳排班移至缺訪與選店框內。工作自檢新增每日 08:00–17:00 時間軸，呈現各店打卡、兩站間隔及固定午休，缺少紀錄時明確標示。</p>';releaseHistory.querySelector('h2').after(release194);
render();