const audit197=UpdateAudit197;
queueDesktop189=async function({all=false,period=currentWorkPeriod(),requestAction=all?'all':'update'}={}){
 const response=await desktopRpc189('enqueue',{requestId:crypto.randomUUID(),period,all,requestAction});await refreshDesktop189(true);return response;
};
updateCompanyVisits=async function(dataset='visits'){
 const state=await refreshDesktop189();if(!state?.enabled){const message='同步電腦正在自動連線，請稍候再更新';showUpdateIssue(message);return {success:false,error:message};}
 const uid=cloudUser.uid,period=dataset==='work'?currentWorkPeriod():reportYear+'-'+new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',month:'2-digit'}).format(new Date());
 const requestAction=['visits','customers','work'].includes(dataset)?dataset:'update';
 if(visitSyncBusy||cloudBusy){try{await queueDesktop189({period,requestAction});toast('已新增更新請求，排隊處理');return {success:false,queued:true};}catch(e){showUpdateIssue(e.message);return {success:false,error:e.message};}}
 visitSyncBusy=true;
 try{
  const queued=await queueDesktop189({period,requestAction});const job=queued.jobs.find(x=>x.owner===uid);if(!job)throw Error('尚無已驗證的業務王帳號綁定');
  const end=Date.now()+20*60*1000;
  while(Date.now()<end&&cloudUser?.uid===uid){const current=await refreshDesktop189(true),result=current?.jobs.find(x=>x.id===job.id);
   setSyncStatus(result?.status==='running'?'背景更新：'+(result.progress||'正在處理'):'已受理更新請求，等待接單');
   if(result?.status==='failed')throw Error(result.error||'更新未完成，原資料保留');
   if(result?.status==='done'){globalDaily36.loadedReceipt='';await refreshCompanyCache36();receiptData23=result.receipt;drawReceipt23(result.receipt);setSyncStatus('資料已回存並核對');toast('資料已更新');return {success:true,sourceAt:result.receipt?.visits?.sourceAt};}
   await new Promise(resolve=>setTimeout(resolve,5000));
  }return {success:false,queued:true,error:'更新要求仍在後台排隊或執行，可在更新紀錄查看'};
 }catch(e){setSyncStatus(e.message);showUpdateIssue(e.message);return {success:false,error:e.message};}finally{visitSyncBusy=false;}
};
drawDesktop189=function(){
 const admin=isPlannerAdmin()&&plannerAccessReady();desktopCard189.hidden=!admin;if(!admin)return;
 const state=desktop189.state;
 q58('desktopState189').textContent=desktop189.error||(!state?'正在確認自動接單狀態…':state.online?'背景電腦已連線，會自動處理更新與排班':'等待背景電腦自動連線；請求會保留');
 q58('desktopSummary189').textContent='依 Google 成員身分記錄操作者，姓名採用業務王本名。';
 const root=q58('desktopJobs189');root.replaceChildren();const groups=new Map();for(const job of state?.jobs||[]){const key=job.requestKey||job.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(job);}
 for(const jobs of groups.values()){
  const first=jobs[0],box=el58('article','','card update-batch196');box.append(el58('h3',audit197.person(first)+' · '+audit197.action(first)),el58('p',audit197.source(first)),el58('p','更新內容：'+audit197.content(first)),el58('p','提出時間：'+displayAccessTime(first.requestedAt),'notice'));
  for(const job of jobs){const row=el58('div','','update-row196');row.append(el58('strong','資料對象：'+audit197.person(job,'owner')),el58('p',audit197.status(job)+' · '+(job.error||job.progress||'')));
   const counts=audit197.counts(job);if(counts)row.append(el58('p',counts));
   row.append(el58('small',job.finishedAt?'處理結束：'+displayAccessTime(job.finishedAt):'已留在後台，等候自動處理'));
   if(job.status==='failed'){const retry=makeAction('重新更新',async()=>{retry.disabled=true;try{await desktopRpc189('enqueue',{requestId:crypto.randomUUID(),period:job.period,owner:job.owner,requestAction:'retry'});await refreshDesktop189(true);toast('已新增更新請求');}catch(e){toast(e.message);retry.disabled=false;}});row.append(retry);}box.append(row);
  }root.append(box);
 }
 if(!groups.size)root.append(el58('p','尚無更新紀錄；收到要求會自動處理。','notice'));
};
q58('desktopEnable189').hidden=true;q58('desktopPair189').hidden=true;
desktopCard189.querySelector('h3').textContent='背景更新與操作紀錄';desktopCard189.querySelector('p.muted').textContent='Chrome 開啟後由外掛自動接單；不需輸入業務王密碼或按啟用。可查看誰按下哪項更新，以及處理結果。';
q58('desktopDetails189').textContent='查看成員操作紀錄';desktopModal189.querySelector('h2').textContent='成員更新紀錄';
releaseButton.textContent='v1.97';releaseButton.setAttribute('aria-label','版本 v1.97，查看更新紀錄');
const release197=el58('article','','release-entry');release197.innerHTML='<b>v1.97</b><time>2026-12-14</time><p>背景更新紀錄顯示業務王本名、成員按下的功能與實際更新內容。搭配 Chrome 外掛2.2.0，開啟瀏覽器即可自動待命，不需輸入業務王共用密碼或啟用接單。</p>';releaseHistory.querySelector('h2').after(release197);
drawDesktop189();