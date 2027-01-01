/* 博物館の物の置き場所。動かした物は S.pos に [x,z,向き] で残る。動かしていない物は、決まった場所にならぶ */
import {CASE} from './data.js';
export const AREA={1:[17,12],2:[23,14],3:[30,15],4:[37,17],yard:[40,22]};
const B=2.3;
export const SLOTS={1:[[-5.2,B],[5.2,B]],2:[[-7.6,B],[7.6,B],[-4.4,8.2],[4.4,8.2]],3:[[-5.6,B],[5.6,B],[-11.6,B],[11.6,B],[-6,8.6],[6,8.6]],4:[[-6,B],[6,B],[-12.6,B],[12.6,B],[-3.6,9.2],[3.6,9.2],[-10.6,9.2],[10.6,9.2],[0,13.4]]};
/* かざりの大きさ(半径) */
const SIZE={plant:.8,bench:1.15,lamp:.5,cart:1.3,banner:.9,globe:.75,crystal:.85,dino:2.2};
const PT=(W,D,h)=>[[-W/2+1.3,D-1.6,.4],[W/2-1.4,D-1.6,-.4],[-W/2+1.1,5.6,.6],[W/2-1.1,5.6,-.6],[-2.9,3.1,0],[W/2-3.6,D-1.2,0],[-W/2+3.9,D-1.2,0],h>=3?[0,D-3.6,0]:[W/2-3,4.9,-.5]];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
/* かべの内がわに入れる */
export function inside(o,x,z,h){const[W,D]=AREA[h],m=W/2+.1;return[clamp(x,-m+o.hx,m-o.hx),clamp(z,o.hz+.35,D+.2-o.hz)]}
/* 2つの物が重なるか。ケースは四角、かざりは丸 */
export function hits(a,x,z,b){const dx=Math.abs(x-b.x),dz=Math.abs(z-b.z),g=.1;if(a.round&&b.round)return Math.hypot(dx,dz)<a.hx+b.hx+g;if(!a.round&&!b.round)return dx<a.hx+b.hx+g&&dz<a.hz+b.hz+g;const[c,q]=a.round?[a,b]:[b,a];return Math.hypot(Math.max(0,dx-q.hx),Math.max(0,dz-q.hz))<c.hx+g}
/* 洞窟の入口の前は、あけておく */
const gate={x:0,z:1.6,hx:1.9,hz:1.6};
export const canPlace=(o,x,z,L,h)=>{const p=inside(o,x,z,h);return Math.abs(p[0]-x)<.01&&Math.abs(p[1]-z)<.01&&!hits(o,x,z,gate)&&!L.some(b=>b!==o&&hits(o,x,z,b))};
/* いちばん近い、あいている場所 */
function free(o,L,h){const[W,D]=AREA[h];let best=null,bd=1e9;for(let x=-W/2;x<=W/2;x+=.5)for(let z=.5;z<=D;z+=.5){const d=Math.hypot(x-o.x,z-o.z);if(d<bd&&canPlace(o,x,z,L,h)){bd=d;best=[x,z]}}return best}
export function layout(S){const h=S.hall,[W,D]=AREA[h],pt=PT(W,D,h),pos=S.pos||{},L=[];
 S.cases.forEach((c,i)=>{const[,w,,d]=CASE[c.size],[x,z]=SLOTS[h][i];L.push({key:'c'+i,i,x,z,r:0,hx:w/2+.08,hz:d/2+.08})});
 (S.own.deco||[]).forEach((id,i)=>{const[x,z,r]=id==='dino'?pt[7]:pt[i===7?6:i]||pt[0],q=SIZE[id]||.8;L.push({key:'d_'+id,id,x,z,r,hx:q,hz:q,round:true})});
 /* 動かした物を先に置き、ぶつかる物だけ、近くのあいている場所へずらす */
 const mv=L.filter(o=>pos[o.key]),done=[];for(const o of mv){[o.x,o.z]=inside(o,pos[o.key][0],pos[o.key][1],h);if(o.round)o.r=pos[o.key][2]}
 for(const o of[...mv,...L.filter(o=>!pos[o.key])]){if(done.some(b=>hits(o,o.x,o.z,b))){const p=free(o,[...done,...L.filter(b=>!pos[b.key]&&b!==o)],h)||free(o,done,h);if(p)[o.x,o.z]=p}if(pos[o.key])done.push(o)}
 return L}
/* こわれた記録をのぞく */
export const cleanPos=p=>Object.fromEntries(Object.entries(p&&typeof p==='object'?p:{}).filter(([k,v])=>/^(c\d+|d_\w+)$/.test(k)&&Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)));
