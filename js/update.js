/* 新しい版が公開されたら、自動で読みこみ直す。遊んだ記録（doukutu-tanken）にはさわらない。
   ホーム画面のアプリは、閉じたつもりでも前の画面のまま残るので、開くたびに version.json をたしかめる */
const KEY='doukutu-version',SAVE='doukutu-tanken',get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
let mine=get(KEY),next=null,working=false,ready=()=>true;
/* 洞窟の中や、カードを開いている間は待つ */
export const updateWhen=f=>ready=f;
export const justUpdated=()=>{try{const v=sessionStorage.getItem(KEY);sessionStorage.removeItem(KEY);return!!v}catch(e){return false}};
async function check(){try{const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const d=await r.json();if(!d.v)return;
 if(!mine&&!get(SAVE)){mine=d.v;try{localStorage.setItem(KEY,mine)}catch(e){}return}
 next=d.v===mine?null:d;apply()}catch(e){}}
async function apply(){if(!next||working||!ready())return;working=true;const d=next;
 try{const L=await Promise.all(['./',...d.files].map(f=>fetch(f,{cache:'reload'})));if(L.some(r=>!r.ok))throw 0;await Promise.all(L.map(r=>r.arrayBuffer()));
  if(!ready())return;localStorage.setItem(KEY,d.v);if(get(KEY)!==d.v)return;sessionStorage.setItem(KEY,'1');location.reload()}catch(e){}finally{working=false}}
check();document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});addEventListener('pageshow',e=>{if(e.persisted)check()});
setInterval(check,600000);setInterval(apply,3000);
