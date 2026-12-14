(function(root){
 function person(job,kind='requester'){return String(kind==='requester'?job.requestedBusinessName||'':job.ownerName||'').trim()||'姓名待同步';}
 function source(job){return job.source==='automatic'?'網站自動觸發 · '+(String(job.slot)==='2'?'15:00':'08:00')+' 時段':'成員手動操作';}
 function action(job){if(job.type==='schedule'||job.requestAction==='schedule')return '一鍵上傳排班';if(job.source==='automatic')return '開啟網站後觸發固定時段更新';return {visits:'更新訪況',customers:'更新客戶與座標',work:'更新近兩月工作',all:'全員資料更新',retry:'重新更新此人',update:'更新資料',legacy:'更新資料（舊紀錄未記錄按鈕）'}[job.requestAction]||'更新資料（舊紀錄未記錄按鈕）';}
 function content(job){if(job.type==='schedule'||job.requestAction==='schedule')return '上傳 '+(job.date||'所選日期')+' 路線任務到業務王'+(job.taskCount?' · '+job.taskCount+' 筆':'');return '客戶與座標、年度訪況、近兩月打卡紀錄、油料里程、定位偏移';}
 function status(job){return {queued:'已受理，等待接單',running:'處理中',done:'已完成並核對',failed:'未完成',review:'需要核對'}[job.status]||job.status||'等待確認';}
 function counts(job){const r=job.receipt;if(!r)return '';return [['客戶',r.customers?.count],['訪況',r.visits?.count],['工作',r.work?.count]].filter(x=>Number.isInteger(x[1])).map(([k,n])=>k+' '+n+' 筆').join(' · ');}
 root.UpdateAudit197={person,source,action,content,status,counts};if(typeof module!=='undefined')module.exports=root.UpdateAudit197;
})(globalThis);