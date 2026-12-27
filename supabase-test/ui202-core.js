(function(root){
function coordinates(text){const match=String(text).trim().match(/^([-+]?\d+(?:\.\d+)?)\s*[,，]\s*([-+]?\d+(?:\.\d+)?)$/);if(!match)return null;const point=match.slice(1).map(Number);return Math.abs(point[0])<=90&&Math.abs(point[1])<=180?point:null;}
function day(value){const d=new Date(value);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(d):'';}
function todayItems(receipt,today){return [['customers','客戶與座標'],['visits','訪況'],['work','工作自檢']].flatMap(([key,label])=>{const item=receipt?.[key],at=item?.sourceAt||item?.fetchedAt;return at&&day(at)===today?[{key,label,at,count:Number(item.count||0)}]:[];});}
root.UI202={coordinates,day,todayItems};if(typeof module!=='undefined')module.exports=root.UI202;
})(typeof window!=='undefined'?window:globalThis);

