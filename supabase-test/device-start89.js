// An inert local preview never grants account access or makes cloud requests.
(function(){
 const key='planner-last-page89';let preview=null;
 function remove(){preview?.remove();preview=null;}
 function sessionUid(){try{const raw=JSON.parse(localStorage.getItem('planner-supabase-test-auth')||'null');return raw?.user?.id||null;}catch{return null;}}
 window.PlannerStart89={key,remove,sessionUid};
 // Exact configured auth key is supplied by the HTML; no credentials are copied.
 const authKey=document.currentScript?.dataset.authKey;
 window.PlannerStart89.sessionUid=function(){try{return JSON.parse(localStorage.getItem(authKey)||'null')?.user?.id||null;}catch{return null;}};
 if(/[?&#](code|error|access_token)=/.test(location.search+location.hash))return;
 let saved;try{saved=JSON.parse(localStorage.getItem(key)||'null');}catch{return;}
 if(!saved||saved.uid!==window.PlannerStart89.sessionUid()||typeof saved.html!=='string'||saved.html.length>1000000)return;
 const show=()=>{preview=document.createElement('div');preview.id='devicePreview89';preview.style.cssText='position:fixed;inset:0;z-index:1499;overflow:auto;background:#edf2f5;padding:14px';
  const note=document.createElement('div');note.style.cssText='position:sticky;top:0;padding:12px;background:#e6f4ef;color:#183f38;border-radius:10px;margin-bottom:12px';note.textContent='上次頁面 · 正在背景接續登入與最新資料…';
  const body=document.createElement('div');body.inert=true;const template=document.createElement('template');template.innerHTML=saved.html;
  template.content.querySelectorAll('script,iframe,object,embed,style,link,form,input[type=password],input[type=hidden]').forEach(x=>x.remove());
  template.content.querySelectorAll('*').forEach(x=>{for(const a of [...x.attributes])if(a.name.startsWith('on')||['href','src','srcset','srcdoc','formaction'].includes(a.name))x.removeAttribute(a.name);});body.append(template.content);
  // Shadow DOM keeps saved IDs, classes and controls out of every live document selector.
  const host=document.createElement('div'),shadow=host.attachShadow({mode:'closed'});for(const style of document.head.querySelectorAll('style'))shadow.append(style.cloneNode(true));
  const visible=document.createElement('style');visible.textContent='.panel{display:block!important}';shadow.append(visible,body);
  preview.append(note,host);document.body.append(preview);const style=document.createElement('style');style.textContent='body:has(#devicePreview89) #accountGate{visibility:hidden}';preview.append(style);
  setTimeout(remove,20000);
 };if(document.body)show();else document.addEventListener('DOMContentLoaded',show,{once:true});
})();

