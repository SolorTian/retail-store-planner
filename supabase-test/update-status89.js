(function(root){
 const zone='Asia/Taipei';
 function clock(value){const d=new Date(value);if(!Number.isFinite(d.getTime()))return null;const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value]));return {day:p.year+'-'+p.month+'-'+p.day,hour:+p.hour,label:p.month+'/'+p.day+' '+p.hour+':'+p.minute};}
 function notice(state,receipt,now=Date.now()){
  const current=clock(now);if(!current)return null;
  const entries=[['customers','客戶與座標'],['visits','拜訪次數與缺訪狀況'],['work','近兩個月打卡與工作自檢']].map(([id,label])=>{const value=receipt?.[id]?.sourceAt||receipt?.[id]?.fetchedAt;return {id,label,value,time:clock(value)};});
  const today=entries.filter(x=>x.time?.day===current.day&&x.time.hour>=8);if(!today.length)return null;
  const newestSlot=today.some(x=>x.time.hour>=15)?2:1,valid=today.filter(x=>(x.time.hour>=15?2:1)===newestSlot);
  // A partial receipt is never presented as a full personal update.
  const earliest=Math.min(...valid.map(x=>new Date(x.value).getTime())),latest=Math.max(...valid.map(x=>new Date(x.value).getTime()));
  const slot=clock(earliest).hour>=15?2:1,full=valid.length===entries.length;
  const same=state?.day===current.day&&Number(state.slot)===slot;
  const pending=same&&state.status==='pending',partial=same&&state.status==='partial_failure';
  const next=current.hour<8?'今天 08:00 起':current.hour<15?'今天 15:00 起':'明天 08:00 起';
  return {day:current.day,slot,full,partial,pending,stamp:new Date(latest).toISOString(),time:clock(latest).label,items:valid.map(x=>x.label),extras:same&&state.status==='done',key:current.day+':'+slot+':'+new Date(latest).toISOString()+':'+(partial?'partial':pending?'pending':'complete'),next:next+'，由第一位已登入成員開啟網站後觸發。'};
 }
 root.PlannerStatus89={clock,notice};if(typeof module!=='undefined')module.exports=root.PlannerStatus89;
})(typeof window!=='undefined'?window:globalThis);

