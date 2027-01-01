/* 博物館の外（庭）に建てる物と、置き場所のきまり。画面と切りはなしてあり、テストできる。
   記録は S.yard に [種類, x, z, 向き] でならぶ。庭の広さは place.js の AREA.yard */
import {AREA,inside,canPlace} from './place.js';
import {rankOf} from './rules.js';
/* 種類, 名前, ねだん, 必要なランク, はばの半分, おく行きの半分, ひとこと。おく行きが 0 の物は丸い */
export const YARD=[
 ['flower','お花ばたけ',200,1,1.1,0,''],
 ['tree','大きな木',300,1,1.1,0,''],
 ['parasol','パラソルと いす',500,1,1.6,0,''],
 ['swing','ブランコ',900,1,1.9,0,'おすと、乗れる'],
 ['slide','すべり台',900,1,2.3,0,'おすと、すべれる'],
 ['pool','プール',2000,1,3.7,2.6,'入って、泳げる'],
 ['fountain','ふん水',1500,2,1.9,0,''],
 ['ice','アイスのお店',2500,4,1.7,0,''],
 ['wslide','ウォータースライダー',6000,8,4.8,2.7,'おすと、すべれる'],
 ['ferris','観覧車',15000,14,3.6,1.7,'おすと、乗れる']];
export const yardOf=id=>YARD.find(y=>y[0]===id);
/* 同じ物は 3こまで */
export const YARD_MAX=3;
export const yardNum=(S,id)=>S.yard.filter(y=>y[0]===id).length;
/* 人気: 100コインにつき 1人 */
export const yardAppeal=S=>(S.yard||[]).reduce((n,y)=>n+Math.max(2,Math.round((yardOf(y[0])?.[2]||0)/100)),0);
const spot=([id,x,z,r],i)=>{const[,,,,a,b]=yardOf(id),side=b&&Math.round(r/(Math.PI/2))%2;return{key:'y'+i,i,id,x,z,r,round:!b,hx:side?b:a,hz:b?side?a:b:a}};
export const yardLayout=S=>S.yard.map(spot);
/* こわれた記録をのぞき、かべの内がわに入れる */
export const cleanYard=L=>(Array.isArray(L)?L:[]).filter(y=>Array.isArray(y)&&yardOf(y[0])&&y.slice(1,4).length===3&&y.slice(1,4).every(Number.isFinite)).map(y=>{const o=spot(y,0);return[y[0],...inside(o,y[1],y[2],'yard'),y[3]]});
/* [x,z] にいちばん近い、あいている場所 */
function free(o,L,x0,z0){const[W,D]=AREA.yard;let best=null,bd=1e9;for(let x=-W/2;x<=W/2;x+=.5)for(let z=.5;z<=D;z+=.5){const d=Math.hypot(x-x0,z-z0);if(d<bd&&canPlace(o,x,z,L,'yard')){bd=d;best=[x,z]}}return best}
/* 建てる。'' なら建てられた。'coin' 'rank' 'max' 'full' は、建てられないわけ */
export function build(S,id,x=0,z=8){const y=yardOf(id);if(yardNum(S,id)>=YARD_MAX)return'max';if(rankOf(S.xp).rank<y[3])return'rank';if(S.coins<y[2])return'coin';
 const p=free(spot([id,0,0,0],-1),yardLayout(S),x,z);if(!p)return'full';S.coins-=y[2];S.yard.push([id,...p,0]);return''}
/* かたづけると、はらったコインがぜんぶもどる */
export function unbuild(S,i){const y=S.yard[i];if(!y)return 0;S.yard.splice(i,1);const c=yardOf(y[0])[2];S.coins+=c;return c}
/* むきをかえる。丸い物は45度、四角い物は90度ずつ。ぶつかるときは、近くのあいている場所へ。だめなら false */
export function turnYard(S,i){const y=S.yard[i];if(!y)return false;const q=[y[0],y[1],y[2],+((y[3]+Math.PI/(yardOf(y[0])[5]?2:4))%(Math.PI*2)).toFixed(3)],o=spot(q,i),p=free(o,yardLayout(S).filter(b=>b.i!==i),y[1],y[2]);
 if(!p)return false;S.yard[i]=canPlace(o,y[1],y[2],yardLayout(S).filter(b=>b.i!==i),'yard')?q:[q[0],...p,q[3]];return true}
