/* 2台のiPadで、宝物を売り買いする。サーバーは使わず、QRコードを見せ合う。
   m: 博物館のようす（持ち主→お客）  a: 買いたい（お客→持ち主）  r: 返事（持ち主→お客）
   持ち主が「いいよ」をおしたときだけ、宝物とコインが動く。同じコードを何回読んでも、動くのは1回だけ */
import {FINDS,F,CASE,HALL,DECOS,FLOORS,WALLS} from './data.js';
import {CAT,item,SKIN,HAIRC,FURC} from './dress.js';
import {cleanPos} from './place.js';
import {sellPrice} from './rules.js';
const MARK='DKT1',KEEP=40,KEYS=FINDS.map(f=>f[0]),LOOKS=Object.keys(CAT);
/* 宝物の一覧がちがう版どうしだと、番号やねだんがずれるので、しるしをくらべる */
export const VER=(()=>{let h=7;for(const c of KEYS.map(k=>k+sellPrice(k)).join())h=(h*31+c.charCodeAt(0))>>>0;return h.toString(36)})();
const newId=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(n=>(n%36).toString(36)).join('');
const two=k=>KEYS.indexOf(k).toString(36).padStart(2,'0'),un2=s=>KEYS[parseInt(s,36)];
const isId=s=>typeof s==='string'&&/^[0-9a-z]{8}$/.test(s),text=(s,n,d)=>typeof s==='string'&&s.trim()?s.slice(0,n):d,int=(v,a,b)=>Math.max(a,Math.min(b,v|0));
const code=(t,...a)=>JSON.stringify([MARK,VER,t,...a]);
/* こわれた記録をのぞく */
export function cleanTrade(t){t=t&&typeof t==='object'?t:{};const L=(a,ok)=>(Array.isArray(a)?a:[]).filter(x=>x&&isId(x.id)&&F[x.k]&&ok(x)).slice(-KEEP);
 return{me:isId(t.me)?t.me:newId(),asks:L(t.asks,x=>isId(x.to)&&Number.isFinite(x.p)&&['wait','done','no','stop'].includes(x.st)),sold:L(t.sold,()=>true)}}
export function museumCode(S){const d=S.own.deco||[],P=Object.entries(S.pos).filter(([k])=>k[0]==='c'?S.cases[k.slice(1)]:d.includes(k.slice(2)));
 return code('m',S.trade.me,S.set.name,S.set.hall,S.hall,S.floor,S.wall,S.cases.map(c=>c.size+c.items.map(two).join('')),d.map(id=>DECOS.findIndex(x=>x[0]===id)),P.map(([k,v])=>[k[0]==='c'?+k.slice(1):-1-DECOS.findIndex(x=>x[0]===k.slice(2)),...v.map(n=>Math.round(n*100))]),[S.look.skin,S.look.fur,S.look.hairc,...LOOKS.map(c=>CAT[c][1].findIndex(x=>x[0]===S.look[c]))])}
export const askCode=(S,a)=>code('a',a.id,a.to,two(a.k),S.set.name),replyCode=(id,ok)=>code('r',id,ok?1:0);
function museum([id,name,hall,size,floor,wall,cases,deco,pos,look]){if(!isId(id))return null;size=int(size,1,4);
 const cs=cases.slice(0,HALL[size][0]).map(s=>{s=String(s);const z=int(+s[0],1,4);return{size:z,items:(s.slice(1).match(/../g)||[]).map(un2).filter(k=>k&&F[k][5]<=z).slice(0,CASE[z][4])}});
 const pal=(L,k)=>L.some(x=>x[0]===k)?k:L[0][0],lk=Object.fromEntries(LOOKS.map((c,i)=>[c,(CAT[c][1][look[i+3]]||item(c,''))[0]]));
 lk.item2='none';lk.skin=int(look[0],0,SKIN.length-1);lk.hairc=int(look[2],0,HAIRC.length-1);lk.fur=int(look[1],0,(FURC[lk.body]||[0]).length-1);
 return{id,name:text(name,8,'たんけんか'),hall:size,cases:cs.length?cs:[{size:1,items:[]}],floor:pal(FLOORS,floor),wall:pal(WALLS,wall),own:{deco:[...new Set(deco)].map(i=>DECOS[i]?.[0]).filter(Boolean)},
  pos:cleanPos(Object.fromEntries(pos.map(([k,...v])=>[k>=0?'c'+k:'d_'+DECOS[-1-k]?.[0],v.map(n=>n/100)]))),set:{hall:text(hall,14,'たんけん博物館')},look:lk}}
/* 読んだコードを調べる。{t:'m'|'a'|'r',…} か、{err:'other'|'ver'} */
export function parse(s){try{const[m,v,t,...a]=JSON.parse(s);if(m!==MARK)return{err:'other'};if(v!==VER)return{err:'ver'};
  if(t==='m'){const q=museum(a);if(q)return{t,m:q}}
  if(t==='a'&&isId(a[0])&&isId(a[1])&&un2(a[2]))return{t,id:a[0],to:a[1],k:un2(a[2]),name:text(a[3],8,'たんけんか')};
  if(t==='r'&&isId(a[0]))return{t,id:a[0],ok:a[1]===1}}catch(e){}return{err:'other'}}
/* お客: 買いたいとつたえる。コインは先にあずけておき、だめなら返ってくる */
export const waiting=S=>S.trade.asks.find(a=>a.st==='wait');
export function ask(S,to,name,k){const p=sellPrice(k);if(waiting(S)||S.coins<p)return null;S.coins-=p;const a={id:newId(),to,n:name,k,p,st:'wait'};S.trade.asks=[...S.trade.asks,a].slice(-KEEP);return a}
export function stop(S){const a=waiting(S);if(a){S.coins+=a.p;a.st='stop'}return a}
/* 持ち主: 'ask' 聞く、'again' もう売った（返事をもう一度見せる）、'gone' もうない、'other' ほかの人あて */
const where=(S,k)=>S.cases.find(c=>c.items.includes(k))?.items||(S.back.includes(k)?S.back:null);
export const check=(S,q)=>q.to!==S.trade.me?'other':S.trade.sold.some(x=>x.id===q.id)?'again':where(S,q.k)?'ask':'gone';
export function sellTo(S,q){if(check(S,q)!=='ask')return 0;const L=where(S,q.k),p=sellPrice(q.k);L.splice(L.lastIndexOf(q.k),1);S.coins+=p;S.trade.sold=[...S.trade.sold,{id:q.id,k:q.k}].slice(-KEEP);return p}
/* お客: 返事をうけとる。st: 'got' 買えた、'no' だめ、'done' もううけとった、'poor' コインがたりない、'other' 自分あてではない */
export function receive(S,r){const a=S.trade.asks.find(x=>x.id===r.id);if(!a)return{st:'other'};if(a.st==='done')return{st:'done',a};
 if(!r.ok){if(a.st==='wait')S.coins+=a.p;a.st='no';return{st:'no',a}}
 /* やめた後に「いいよ」が来たときは、もう一度コインをはらう */
 if(a.st!=='wait'){if(S.coins<a.p)return{st:'poor',a};S.coins-=a.p}a.st='done';S.back.push(a.k);return{st:'got',a}}
