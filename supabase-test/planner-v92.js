function connectionNotice92(){
 if(!admin58()||globalDaily36.state?.day!=='2026-12-08'||globalDaily36.state?.status!=='partial_failure'||Number(globalDaily36.state?.done)!==0)return;
 if(!dailyDrawer66.classList.contains('show')||q58('connectionIssue92'))return;
 const box=el58('section','','alert58');box.id='connectionIssue92';box.append(el58('b','公司網站拒絕背景連線（HTTP 403）'),el58('p','2026/12/08 已實測：背景伺服器開啟業務王登入頁即被拒絕，尚未送出帳號密碼。現有資料保留，沒有更新成功。'),el58('p','需要業務王維護方允許背景匯出連線或提供正式 API。重新綁定 Google、清除手機資料或反覆重試，無法解除這個限制。'));dailyBody66.prepend(box);
}
const dailyReadBefore92=readDaily66;readDaily66=async function(){await dailyReadBefore92();connectionNotice92();};
const controlsBefore92=drawGlobalControls40;drawGlobalControls40=function(){controlsBefore92();const s=globalDaily36.state;if(admin58()&&s?.status==='partial_failure'&&Number(s.done)===0&&Number(s.total)>0)globalMessage40.textContent='全員更新未完成：0／'+s.total+' 位。原資料仍保留，請查看全員資料更新狀況。';};
releaseButton.textContent='v1.92';releaseButton.setAttribute('aria-label','版本 v1.92，查看更新紀錄');const release92=el58('article','','release-entry');release92.innerHTML='<b>v1.92</b><time>2026-12-08</time><p>補上公司登入識別確認流程與安全的連線錯誤分類；更新失敗保留上次資料，不顯示更新成功。</p>';releaseHistory.querySelector('h2').after(release92);drawGlobalControls40();


