/* 新しい版が公開されたら、自動で読みこみ直す。遊んだ記録（doukutu-tanken）にはさわらない。
   ホーム画面のアプリは、閉じたつもりでも前の画面のまま残るので、開くたびに version.json をたしかめる */
const KEY='doukutu-version',SAVE='doukutu-tanken',get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
let mine=get(KEY),next=null,working=false,rest=0,ready=()=>true;
/* 洞窟の中や、カードを開いている間は待つ */
export const updateWhen=f=>ready=f;
export const justUpdated=()=>{try{const v=sessionStorage.getItem(KEY);sessionStorage.removeItem(KEY);return!!v}catch(e){return false}};
async function check(){try{const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const d=await r.json();if(!d.v)return;
 if(!mine&&!get(SAVE)){mine=d.v;try{localStorage.setItem(KEY,mine)}catch(e){}return}
 next=d.v===mine?null:d;apply()}catch(e){}}
/* 公開の切りかわりの途中は、新しい version.json と古いファイルがまざって届くことがある。中身が版の番号と合うまで、新しくしたことにしない（番号の作り方は tools/version.mjs と同じ） */
async function same(d,B){if(!globalThis.crypto?.subtle)return true;const e=new TextEncoder(),P=['index.html',...d.files].flatMap((f,i)=>[e.encode(f),new Uint8Array(B[i])]),a=new Uint8Array(P.reduce((n,p)=>n+p.length,0));let o=0;for(const p of P){a.set(p,o);o+=p.length}
 return[...new Uint8Array(await crypto.subtle.digest('SHA-256',a))].map(n=>n.toString(16).padStart(2,'0')).join('').startsWith(d.v)}
async function apply(){if(!next||working||Date.now()<rest||!ready())return;working=true;const d=next;
 try{const L=await Promise.all(['./',...d.files].map(f=>fetch(f,{cache:'reload'})));if(L.some(r=>!r.ok))throw 0;if(!await same(d,await Promise.all(L.map(r=>r.arrayBuffer()))))throw 0;
  if(!ready())return;localStorage.setItem(KEY,d.v);if(get(KEY)!==d.v)return;sessionStorage.setItem(KEY,'1');location.reload()}catch(e){rest=Date.now()+20000}finally{working=false}}
check();document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});addEventListener('pageshow',e=>{if(e.persisted)check()});
setInterval(check,60000);setInterval(apply,3000);
