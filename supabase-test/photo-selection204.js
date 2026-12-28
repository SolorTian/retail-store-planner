(function(root){
async function key(uid,code,url){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([uid||'',code||'',url||'']))))).map(b=>b.toString(16).padStart(2,'0')).join('');}
function clean(value,fallback='照片'){let s=String(value||'').normalize('NFC').trim().replace(/\.(?:zip|png|jpe?g|webp)$/i,'').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069<>:"/\\|?*]/g,'_').replace(/[. ]+$/g,'').slice(0,80)||fallback;if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s))s='_'+s;return s;}
function selected(items,keys){if(!keys)return items.map((item,index)=>({item,index}));const wanted=new Set(keys),result=items.map((item,index)=>({item,index})).filter(x=>wanted.has(x.item.photoKey));if(result.length!==wanted.size)throw Error('部分勾選照片已變更，請重新載入圖片後再選取，未下載其他照片');return result;}
root.PhotoSelect204={key,clean,selected};if(typeof module!=='undefined')module.exports=root.PhotoSelect204;
})(typeof window!=='undefined'?window:globalThis);
