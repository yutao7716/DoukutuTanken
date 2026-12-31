/* 遊びのルール。画面と切りはなしてあるので、数字はここだけ直せばよい */
import {FINDS,F,kindOf,baseOf,CASE,HALL,DECOS,GEAR,CRAFT,PEAK,isLegend} from './data.js';
export const RANK_MAX=60;
export const NEW_COIN=20,FIND_COIN=10,NEW_XP=50,OK_XP=20;
export const DEEP=1000,ROW_M=5;     /* いちばん深い所(m)、1だんの深さ(m) */
/* ランク: 探検した深さ(m)と、見つけた数が経験値になる */
export const rankCost=r=>120+(r-1)*40;
export function rankOf(xp){let r=1;while(r<RANK_MAX&&xp>=rankCost(r)){xp-=rankCost(r);r++}return{rank:r,next:r<RANK_MAX?rankCost(r)-xp:0,rate:r<RANK_MAX?xp/rankCost(r):1}}
/* ランクが上がるほど深くもぐれる。ランク18で300m、そこからは1つで35mずつ、ランク38で1000m */
export const rankDepth=r=>Math.min(DEEP,r<=18?45+(r-1)*15:300+(r-18)*35);
/* 安全な道で、出発できる深さ。100mごとに、エレベーターがある */
export const starts=r=>[...Array(DEEP/100)].map((_,i)=>i*100).filter(m=>m===0||m<=rankDepth(r)-30);
/* 危険な道: ランクより深くまで行けて、とちゅうの深さから始まる。宝石や、大きな・きらきらの物が多い。
   そのかわり岩が落ちてきて（当たると、あかりがへる）、あかりが切れるまでに帰らないと、最後にとった宝物を1つ落とす */
export const RISK={more:45,start:10,hit:8,jewel:.4,lucky:2.5};
export const riskDepth=r=>Math.min(DEEP,rankDepth(r)+RISK.more),riskStart=r=>Math.min(DEEP-60,rankDepth(r)-RISK.start);
export function dropLast(S,g){const k=g.items.pop();if(!k)return'';const i=S.back.lastIndexOf(k);if(i>=0)S.back.splice(i,1);return k}
/* あらわれる確率（もとの物に対して） */
export const APPEAR={b:.1,g:.05,legend:.01};
export function pickFind(depth,seen,rnd=Math.random,only=()=>true,lucky=1){const ok=f=>!kindOf(f[0])&&depth>=f[2]&&depth<=f[3],G=FINDS.filter(f=>isLegend(f[0])&&ok(f));if(rnd()<APPEAR.legend*lucky&&G.length)return G[Math.floor(rnd()*G.length)][0];
 const L=FINDS.filter(f=>!isLegend(f[0])&&only(f[0])&&ok(f));if(!L.length)return null;
 const pk=f=>{const p=PEAK[f[0]];return!p?1:depth>=p[0]&&depth<=p[1]?2:.7},w=f=>f[6]*pk(f)*(seen.includes(f[0])?1:2),sum=L.reduce((n,f)=>n+w(f),0);let q=rnd()*sum,f=L[0];for(const x of L){f=x;q-=w(x);if(q<0)break}
 const v=rnd(),t=v<APPEAR.g*lucky?'@g':v<(APPEAR.g+APPEAR.b)*lucky?'@b':'';return f[0]+t}
/* めずらしさ 1〜4。伝説は5 */
export const rare=k=>isLegend(k)?5:Math.min(4,(F[k][6]>=7?1:F[k][6]>=4?2:3)+(kindOf(k)==='g'?2:kindOf(k)==='b'?1:0));
/* 300mより深い所だけの物は1.5倍、600mより深い所だけの物は2倍 */
export const sellPrice=k=>isLegend(k)?1000:[0,20,40,80,150][rare(k)]*(F[k][2]>=590?2:F[k][2]>=300?1.5:1);
/* 持っている宝物を n こ売って、もらえたコインを返す（かざってある物は売らない） */
export function sell(S,k,n=1){let c=0;for(;n>0;n--){const i=S.back.indexOf(k);if(i<0)break;S.back.splice(i,1);c+=sellPrice(k)}S.coins+=c;return c}
/* 道具作り。材料は、持っている宝物から（ふつう→大きな→きらきら の順に）使う。足りなければ null */
export const made=(S,id)=>(S.made||[]).includes(id);
export function mats(S,id){const out=[];for(const[b,n]of Object.entries(CRAFT[id][1])){const L=S.back.filter(k=>baseOf(k)===b).sort((x,y)=>rare(x)-rare(y)||x.length-y.length);if(L.length<n)return null;out.push(...L.slice(0,n))}return out}
export function craft(S,id){if(made(S,id))return false;const m=mats(S,id);if(!m)return false;for(const k of m)S.back.splice(S.back.indexOf(k),1);(S.made||=[]).push(id);return true}
/* 道具と、作った物を合わせた力 */
export const lampTime=S=>GEAR.lamp[1][S.gear.lamp][3]+(made(S,'oil')?15:0),bagSize=S=>GEAR.bag[1][S.gear.bag][3]+(made(S,'sack')?2:0),rockHit=S=>made(S,'helmet')?3:RISK.hit;
/* 博物館の人気。てんじしている物・しゅるい・めずらしさ・かざり・広さで、お客さんがふえる */
export function appeal(S){const f=S.cases.flatMap(c=>c.items);return 5+f.length*3+new Set(f).size*2+f.reduce((n,k)=>n+(rare(k)-1)*3,0)+(S.own.deco||[]).reduce((n,id)=>n+Math.max(2,Math.round((DECOS.find(x=>x[0]===id)?.[2]||0)/100)),0)+(S.hall-1)*10}
/* 探検1回ごとの入館料。何回でも探検できるので、問題に1つも答えずに帰ったときは入らない */
export const fee=S=>20+Math.min(400,appeal(S));
/* 持ち帰った物を足して、もらえた物を返す */
export function finishTrip(S,g){const r0=rankOf(S.xp).rank,open=g.solved>0,out={fee:open?fee(S):0,guests:open?appeal(S):0,rank:0,xp:Math.round(Math.max(0,g.deep-(g.start||0))+(open?(g.start||0)*.4:0))+g.fresh*NEW_XP+g.ok*OK_XP};
 S.guests+=out.guests;S.coins+=out.fee+g.coins;S.xp+=out.xp;S.best=Math.max(S.best,Math.round(g.deep));const r=rankOf(S.xp).rank;if(r>r0)out.rank=r;return out}
/* 問題に答えたとき。first: 1回目で正かい */
export function solved(S,g,k,first,cap){const fresh=!S.zukan.includes(k),keep=g.items.length<cap;g.solved++;if(first)g.ok++;
 if(fresh){S.zukan.push(k);g.fresh++;g.coins+=NEW_COIN}g.coins+=FIND_COIN;if(keep){g.items.push(k);S.back.push(k);S.count[k]=(S.count[k]||0)+1}return{fresh,keep}}
export const canPut=(c,k)=>c.items.length<CASE[c.size][4]&&F[k][5]<=c.size;
/* 買えるか: '' なら買える */
export function price(S,k,id,L){return k==='hall'?HALL[S.hall+1]&&[HALL[S.hall+1][1],HALL[S.hall+1][2],`広さ${S.hall+1}`]:k==='case'?S.cases.length<HALL[S.hall][0]&&[CASE[1][5],1,CASE[1][0]]:k==='grow'?S.cases[id].size<4&&[CASE[S.cases[id].size+1][5],1,CASE[S.cases[id].size+1][0]]:k==='gear'?GEAR[id][1][S.gear[id]+1]&&(g=>[g[1],g[2],g[0]])(GEAR[id][1][S.gear[id]+1]):(x=>x&&[x[2],x[3]||1,x[1]])(L.find(x=>x[0]===id))}
export function buy(S,k,id,L){const p=price(S,k,id,L);if(!p||p[0]>S.coins||p[1]>rankOf(S.xp).rank)return false;S.coins-=p[0];
 if(k==='hall')S.hall++;else if(k==='case')S.cases.push({size:1,items:[]});else if(k==='grow')S.cases[id].size++;else if(k==='gear')S.gear[id]++;else(S.own[k]||=[]).push(id);return true}
