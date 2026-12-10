// Pure local-time view of recorded evidence. Gaps never imply travel or absence.
function timelineTimestamp194(value){
 const m=String(value||'').trim().match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?$/);
 if(!m)return null;const stamp=Date.parse(m[1]+'T'+m[2]+':'+(m[3]||'00')+'+08:00');
 if(!Number.isFinite(stamp)||new Date(stamp+28800000).toISOString().slice(0,16)!==m[1]+'T'+m[2])return null;
 return stamp;
}
function buildWorkTimeline194(items,day,{owner='',now=Date.now()}={}){
 const start=timelineTimestamp194(day+' 08:00'),end=timelineTimestamp194(day+' 17:00');
 if(start===null||end===null)return {visits:[],segments:[],outside:[],missing:[]};
 const lunchStart=start+4*3600000,lunchEnd=lunchStart+3600000;
 const visits=[],missing=[];
 for(const row of items){
  if(owner&&row.owner!==owner)continue;
  const a=timelineTimestamp194(row.checkInAt),checkout=timelineTimestamp194(row.checkOutAt),completed=timelineTimestamp194(row.completedAt);
  if(a===null){if(String(row.plannedAt||'').slice(0,10)===day)missing.push(row);continue;}
  const b=checkout??completed;
  if(new Date(a+28800000).toISOString().slice(0,10)!==day&&!(b!==null&&a<end&&b>start))continue;
  visits.push({...row,start:a,end:b!==null&&b>=a?b:null,endSource:checkout!==null?'離站':'完成時間',invalidEnd:b!==null&&b<a});
 }
 visits.sort((a,b)=>a.start-b.start||String(a.id).localeCompare(String(b.id)));
 const boundaries=new Set([start,end,lunchStart,lunchEnd]);
 if(now>start&&now<end)boundaries.add(now);
 for(const v of visits){for(const t of [v.start,v.end])if(t!==null&&t>start&&t<end)boundaries.add(t);}
 const times=[...boundaries].sort((a,b)=>a-b),segments=[];
 for(let i=0;i<times.length-1;i++){
  const a=times[i],b=times[i+1];
  const active=visits.filter(v=>v.end!==null&&v.start<b&&v.end>a);
  const lunch=a>=lunchStart&&b<=lunchEnd,future=a>=now;
  const next=visits.find(v=>v.start>=b),previous=visits.filter(v=>v.end!==null&&v.end<=a).at(-1);
  const segment={start:a,end:b,visits:active,lunch,future,next,previous,kind:active.length?'visit':lunch?'lunch':future?'future':'gap'};
  const last=segments.at(-1);
  if(last&&last.kind===segment.kind&&last.lunch===lunch&&last.future===future&&last.next?.id===next?.id&&last.previous?.id===previous?.id&&last.visits.map(v=>v.id).join('|')===active.map(v=>v.id).join('|'))last.end=b;
  else segments.push(segment);
 }
 return {start,end,visits,segments,outside:visits.filter(v=>v.start<start||v.start>=end||(v.end!==null&&v.end>end)),missing};
}
if(typeof module!=='undefined')module.exports={buildWorkTimeline194,timelineTimestamp194};