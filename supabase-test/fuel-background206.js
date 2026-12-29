// Current/previous-month fuel comes from the same owner-bound Chrome sync as the main update.
async function backgroundFuel206(period,owner=cloudUser?.uid,status=document.getElementById('fuelStatus30')){
 if(!plannerAccessReady()||!owner)throw Error('請先登入網站');
 const uid=cloudUser.uid,account=ttlBinding?.accountLabel,current=currentWorkPeriod();
 if(!workWindow(current).periods.includes(period))throw Error('此月份不在本月與上月的背景同步範圍');
 const result=await desktopRpc189('enqueue',{requestId:crypto.randomUUID(),period:current,owner,all:false,requestAction:'update'}),job=result.jobs?.find(j=>j.owner===owner);
 if(!job)throw Error('未建立此訪員的背景更新要求，請確認業務王帳號綁定');
 for(;;){
  if(cloudUser?.uid!==uid||!plannerAccessReady()||owner===uid&&ttlBinding?.accountLabel!==account)throw Error('登入帳號已變更，未替換油料資料');
  const state=await refreshDesktop189(true),item=state?.jobs?.find(j=>j.id===job.id);
  if(status)status.textContent=item?.progress||'油料資料已派給 Chrome，等待背景接單…';
  if(item?.status==='failed')throw Error(item.error||'背景油料更新未完成，原有編輯仍保留');
  if(item?.status==='done')return item;
  await new Promise(r=>setTimeout(r,4000));
 }
}
const legacyFuelFetch206=fetchFuel30;
fetchFuel30=async function(period){
 if(!workWindow(currentWorkPeriod()).periods.includes(period))return legacyFuelFetch206(period);
 const uid=cloudUser?.uid;await fuelSave34;await backgroundFuel206(period,uid);
 const snapshot=await firebaseApi.getDoc(fuelRef34(period));
 if(cloudUser?.uid!==uid||!snapshot.exists())throw Error('背景更新已完成，但尚未讀到此月份油料，請重新讀取');
 const data=snapshot.data();if(data.account!==ttlBinding?.accountLabel)throw Error('油料資料帳號不符，未替換資料');
 return validateFuel30(data.report,period);
};
