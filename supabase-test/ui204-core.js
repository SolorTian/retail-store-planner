(function(root){
function downloadURL(value){try{const u=new URL(String(value).trim());return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.href.length<=2000?u.href:null;}catch{return null;}}
function phase(job){if(job.status==='done')return 5;if(job.status==='queued')return 0;const p=String(job.progress||'');if(/回存|核對|驗證/.test(p))return 4;if(/補讀|定位.*筆|整表已解析/.test(p))return 3;if(/下載/.test(p))return 2;return 1;}
function summary(ids,jobs){const found=ids.map(id=>jobs.find(j=>j.id===id)).filter(Boolean),done=found.filter(j=>j.status==='done').length,failed=found.filter(j=>['failed','cancelled'].includes(j.status)).length;return {found,done,failed,total:ids.length,finished:ids.length>0&&found.length===ids.length&&done+failed===ids.length};}
root.UI204={downloadURL,phase,summary};if(typeof module!=='undefined')module.exports=root.UI204;
})(typeof window!=='undefined'?window:globalThis);
