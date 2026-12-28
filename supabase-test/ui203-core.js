(function(root){
// Only one in-flight account/day claim, with a short retry delay for network failures.
function noticeGate(claim,now=Date.now){const seen=new Set(),running=new Set(),retry=new Map();return async function(uid,day,alreadySeen=false){const key=uid+':'+day;if(seen.has(key)||running.has(key)||(retry.get(key)||0)>now())return null;running.add(key);try{const result=await claim(day,alreadySeen);if(result?.day!==day)throw Error('資料日期已變更');if(result.available)seen.add(key);else retry.set(key,now()+60000);return result;}catch(e){retry.set(key,now()+60000);throw e;}finally{running.delete(key);}};}
function nearbyPlan(rows,code,date,today,planFor,presetFor,kindFor){
 if(date<today)throw Error('請先選今天或未來的路線日期');
 const matches=rows.filter(r=>r.code===code&&r.companyCurrent!==false&&r.kind!=='personal'&&r.kind!=='support'&&(r.source==='company'||r.companyCurrent===true||r.kind==='own'));
 if(matches.length!==1||!['own','customer',undefined].includes(kindFor(matches[0])))throw Error('請選擇自己業務王中的店家');
 return planFor(matches,date,{office:false,kindFor,presetFor});
}
root.UI203={noticeGate,nearbyPlan};if(typeof module!=='undefined')module.exports=root.UI203;
})(typeof window!=='undefined'?window:globalThis);
