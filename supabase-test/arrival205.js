(function(root){
const clock=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function time(value){
 const text=String(value||'').trim(),m=text.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/i);
 if(!m)return '';const [year,month,day,hour,minute,second]=m.slice(1,7).map(v=>Number(v||0));
 const check=new Date(Date.UTC(year,month-1,day));if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day||hour>23||minute>59||second>59)return '';
 if(m[7]){const d=new Date(text.replace(' ','T'));return Number.isFinite(d.getTime())?clock.format(d):'';}
 return m[4]+':'+m[5];
}
function arrival(row){return time(row.gpsCheckInAt)||time(row.checkInAt);}
function stay(row,formatSeconds){const at=arrival(row);return (at?at+' 到店':'到店時間未提供')+' · 停留 '+formatSeconds(row.seconds);}
root.Arrival205={time,arrival,stay};if(typeof module!=='undefined')module.exports=root.Arrival205;
})(typeof window!=='undefined'?window:globalThis);
