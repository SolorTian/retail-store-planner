function updateSource196(job,count=1){return job.source==='automatic'?'自動全員更新 · '+(String(job.slot)==='2'?'15:00':'08:00')+' 時段':job.source==='manual'?(count>1?'手動全員更新':'手動更新'):'舊紀錄 · 來源未提供';}
function requester196(job){return [job.requestedName,job.requestedAccount].filter(Boolean).join(' · ')||'舊紀錄未提供請求人';}
const drawBefore196=drawDesktop189;
drawDesktop189=function(){
 drawBefore196();if(!isPlannerAdmin()||!plannerAccessReady())return;
 const state=desktop189.state,root=document.getElementById('desktopJobs189');root.replaceChildren();
 document.getElementById('desktopSummary189').textContent=(state?.online?'同步電腦在線':'等待同步電腦')+'。家裡、公司可同時開啟外掛，後台只指定一台接單，其餘備援待命。';
 root.append(el58('p','自動更新：08:00、15:00 起由第一位開啟網站的訪員觸發，每時段一批。手動按更新會另建請求並排隊；更新成功後才替換資料。','notice'));
 const groups=new Map();for(const job of state?.jobs||[]){const key=job.requestKey||job.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(job);}
 for(const jobs of groups.values()){
  const first=jobs[0],box=el58('article','','card update-batch196');
  box.append(el58('h3',updateSource196(first,jobs.length)),el58('p',(first.source==='automatic'?'觸發網站帳號：':'提出更新請求：')+requester196(first)),el58('p','建立請求：'+displayAccessTime(first.requestedAt),'notice'));
  for(const job of jobs){const row=el58('div','','update-row196'),status=({queued:'已受理，等待接單',running:'正在更新',done:'更新成功',failed:'更新失敗'}[job.status]||job.status);
   row.append(el58('strong','更新對象：'+job.account+' · '+job.period),el58('p',status+' · '+(job.error||job.progress||'')),el58('small',job.finishedAt?'處理結束：'+displayAccessTime(job.finishedAt):'請求已留在後台，不會因關閉此視窗而消失'));
   if(job.status==='failed'){const retry=makeAction('重新更新此人',async()=>{retry.disabled=true;try{await desktopRpc189('enqueue',{requestId:crypto.randomUUID(),period:job.period,owner:job.owner});await refreshDesktop189(true);toast('已建立新的更新請求');}catch(e){toast(e.message);retry.disabled=false;}});row.append(retry);}
   box.append(row);
  }root.append(box);
 }
};
const style196=el58('style');style196.textContent='.update-batch196{margin:12px 0}.update-batch196 h3{font-size:16px;margin:0 0 10px}.update-batch196>p{font-size:13px;line-height:1.7}.update-row196{border-top:1px solid var(--line);padding:12px 0}.update-row196 p{font-size:13px;line-height:1.7;margin:7px 0}.update-row196 small{display:block;color:var(--muted)}.update-row196 button{margin-top:8px;font-size:12px;min-height:34px}';document.head.append(style196);
releaseButton.textContent='v1.96';releaseButton.setAttribute('aria-label','版本 v1.96，查看更新紀錄');
const release196=el58('article','','release-entry');release196.innerHTML='<b>v1.96</b><time>2026-12-11</time><p>更新紀錄顯示請求人、手動／自動時段與更新對象，失敗可另建請求重試。搭配新版背景外掛支援雙電腦主動／備援接單，等待業務王公司初始化完成後再登入。</p>';releaseHistory.querySelector('h2').after(release196);
drawDesktop189();