/* from: 出発する深さ(m)。かならずある宝石と海賊の物は、それより下に置く */
/* more: 基地を作ったときに行けるようになる分(m)。宝物は end まで置く */
/* 洞窟の形。画面と切りはなしてあり、テストできる。0:通れる 1:土 2:岩 3:かたい岩 9:ほれないかべ */
import {DEEP,ROW_M,pickFind,RISK} from './rules.js';
import {isJewel,isPirate,isLegend} from './data.js';
export const COLS=23,ROWS=DEEP/ROW_M+2,MID=11,idx=(c,r)=>r*COLS+c;
export function makeGrid(maxDepth,seen,rnd=Math.random,risk=false,luck=1,more=0,from=0){const pick=m=>risk?pickFind(m,seen,rnd,rnd()<RISK.jewel?isJewel:undefined,RISK.lucky*luck):pickFind(m,seen,rnd,undefined,luck),g=new Uint8Array(COLS*ROWS),ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),last=Math.min(ROWS-2,Math.floor(maxDepth/ROW_M)),end=Math.min(ROWS-2,last+more/ROW_M),inn=(c,r)=>c>0&&c<COLS-1&&r>0&&r<ROWS-1;
 for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){const m=r*ROW_M,q=rnd();g[idx(c,r)]=!inn(c,r)?9:q<Math.max(.25,.75-m/500)?1:q<Math.max(.66,.93-m/1500)?2:3}
 const open=(c,r)=>{if(inn(c,r))g[idx(c,r)]=0};
 /* 本道: 上から下まで、かならず歩いて行ける */
 let c=MID;for(let r=1;r<ROWS-1;r++){open(c,r);if(r===1){for(let k=-2;k<=2;k++)open(MID+k,1);continue}const n=rnd()<.55?ri(1,5):0,s=c<4?1:c>COLS-5?-1:rnd()<.5?-1:1;for(let k=0;k<n&&c+s>1&&c+s<COLS-2;k++){c+=s;open(c,r)}}
 /* 広間と、行きどまりのわき道 */
 for(let r=4;r<ROWS-3;r+=ri(4,6)){const x=ri(4,COLS-5),w=ri(2,3);for(let a=-w;a<=w;a++)for(let b=-1;b<=1;b++)if(Math.abs(a)+Math.abs(b)<=w)open(x+a,r+b)}
 for(let r=3;r<ROWS-2;r+=ri(2,3)){let x=ri(2,COLS-3),y=r;for(let k=0;k<ri(3,7);k++){open(x,y);rnd()<.8?x+=x<MID?(rnd()<.6?-1:1):(rnd()<.6?1:-1):y++;x=Math.max(1,Math.min(COLS-2,x))}}
 /* 宝: 通れる場所（床の上）か、かべの中 */
 const items=[],used=new Set([idx(MID,1)]),put=(o,wantOpen)=>{for(let t=0;t<60;t++){const x=ri(1,COLS-2),k=idx(x,o.r),v=g[k];if(used.has(k)||v===9)continue;if(wantOpen?v!==0||g[idx(x,o.r+1)]===0:v===0||v===3)continue;used.add(k);items.push({...o,c:x,buried:!wantOpen});return true}return false};
 for(let r=2;r<=end;r++)for(let n=0;n<(r%3?1:2);n++){const key=pick(r*ROW_M);if(key&&rnd()<.85)put({t:'find',r,key},rnd()<.6)||put({t:'find',r,key},false)}
 /* 宝石や金・銀が1つもなければ、どれかを入れかえる */
 const finds=items.filter(x=>x.t==='find'&&x.r<=last&&x.r>from/ROW_M);if(finds.length&&!finds.some(x=>isJewel(x.key))){const x=finds[ri(0,finds.length-1)];x.key=pickFind(x.r*ROW_M,seen,rnd,isJewel)||x.key}
 /* 海賊の物がなければ、宝石ではない物（なければ、2つ目からの宝石）を1つ入れかえる */
 const some=finds.filter(x=>!isLegend(x.key)),other=some.filter(x=>!isJewel(x.key)),swap=other.length?other:some.slice(1);if(swap.length&&!finds.some(x=>isPirate(x.key))){const x=swap[ri(0,swap.length-1)];x.key=pickFind(x.r*ROW_M,seen,rnd,isPirate,0)||x.key}
 for(let r=2;r<=end;r++){if(rnd()<.55)put({t:'coin',r},rnd()<.7);if(r%7===4)put({t:'oil',r},true);if(r%11===9)put({t:'chest',r},false)}
 return{g,items,last,end}}
/* その深さで、まん中にいちばん近い、通れる場所。かたい岩にかこまれて出られない所をさけるため、入口から歩いて行ける所だけを見る */
export function openAt(g,r){const s=new Uint8Array(g.length),q=[idx(MID,1)];s[q[0]]=1;for(const k of q)for(const e of[1,-1,COLS,-COLS])if(!g[k+e]&&!s[k+e]){s[k+e]=1;q.push(k+e)}
 let b=MID,d=99;for(let c=1;c<COLS-1;c++)if(s[idx(c,r)]&&Math.abs(c-MID)<d){d=Math.abs(c-MID);b=c}return[b,r]}
/* 行き先までの道。ほれない所は通らない。土や岩は、時間がかかる所としてあつかう */
export function route(g,from,to,power,last){const[c0,r0]=from,[c1,r1]=to,cost=v=>v===0?1:v>power?1e9:2+v*2,D=new Float32Array(COLS*ROWS).fill(1e9),P=new Int32Array(COLS*ROWS).fill(-1),B=[[]];const s=idx(c0,r0);D[s]=0;B[0].push(s);let best=s,bd=Math.abs(c1-c0)+Math.abs(r1-r0);
 for(let d=0;d<B.length&&d<400;d++)for(const k of B[d]||[]){if(D[k]<d)continue;const c=k%COLS,r=k/COLS|0,h=Math.abs(c1-c)+Math.abs(r1-r);if(h<bd){bd=h;best=k}if(h===0){d=1e9;break}
  for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const x=c+a,y=r+b;if(x<0||y<1||x>=COLS||y>=ROWS||y>last)continue;const q=idx(x,y),n=d+cost(g[q]);if(n<D[q]){D[q]=n;P[q]=k;(B[n]||=[]).push(q)}}}
 const L=[];for(let k=best;k!==s&&k>=0;k=P[k])L.push([k%COLS,k/COLS|0]);return L.reverse()}
/* (c,r) のまわりで、物を n こ置ける場所。歩くか、ほるかして行ける所だけ。床のある通れる所が先で、たりなければ土の中。それでもたりなければ、少し遠くまで見る */
export function spotsNear(g,c,r,n,last,power,busy,rnd=Math.random){let L=[];for(const[w,h]of[[5,3],[7,5],[9,8]]){const seen=new Set([idx(c,r)]),q=[[c,r]],A=[],B=[];
  for(const[x,y]of q){const k=idx(x,y);if(k!==idx(c,r)&&!busy.has(k)){if(g[k])B.push([x,y]);else if(g[idx(x,y+1)])A.push([x,y])}
   for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a,Y=y+b,i=idx(X,Y);if(X<1||X>COLS-2||Y<1||Y>Math.min(last,ROWS-2)||Math.abs(X-c)>w||Math.abs(Y-r)>h||seen.has(i)||g[i]>power)continue;seen.add(i);q.push([X,Y])}}
  L=[...A.map(p=>[rnd(),p]).sort((a,b)=>a[0]-b[0]).map(p=>p[1]),...B].slice(0,n);if(L.length===n)break}return L}
