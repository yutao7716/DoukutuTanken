/* 洞窟たんけんの本体: 画面、メニュー、博物館を歩く、洞窟をほる */
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {THREE,V3} from './kit.js';
import {FINDS,F,GEAR,gearOf,CASE,HALL,FLOORS,WALLS,DECOS,ZONES,zoneAt,has,isAlive,isJewel,isLegend,CRAFT,baseOf,kindOf} from './data.js';
import {CAT,item,SKIN,HAIRC,FURC} from './dress.js';
import * as RU from './rules.js';
import {S,load,save,reset,rank,depthMax,owned} from './state.js';
import {makeGrid,openAt,route,idx,MID,COLS} from './grid.js';
import {makeCave,gearUp,swing,carry,X,Y,CELL} from './cave.js';
import {makeFind} from './finds.js';
import {AREA,buildMuseum,pushOut,GUESTS,makeGuest,makeCase,decoThumb,floorTex,wallTex} from './museum.js';
import {canPlace,inside} from './place.js';
import {makeDirector,animate,cheer} from './director.js';
import {rb,setRuby} from './ruby.js';
import {I} from './icons.js';
import {$,snd,sparkle,confetti,toast,pic,forget,initThumbs,thumbKind,thumbs} from './fx.js';
import * as TR from './trade.js';
import {qrSvg,camera,photo} from './scan.js';
import {updateWhen,justUpdated} from './update.js';

load();setRuby(S.set.ruby);document.body.className='fs'+S.set.fs;
const ui=$('#ui'),bubs=$('#bubbles'),clamp=THREE.MathUtils.clamp,land=()=>innerWidth/innerHeight>1;
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),coin=n=>`${I.coin}<span>${n}</span>`,say=(h,ms)=>toast(rb(h),ms);
const L_={floor:FLOORS,wall:WALLS,deco:DECOS,...Object.fromEntries(Object.entries(CAT).map(([k,v])=>[k,v[1]]))};

/* ===== 3Dの土台 ===== */
const R=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});let quality=Math.min(devicePixelRatio,2);
R.setPixelRatio(quality);R.setSize(innerWidth,innerHeight);R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;$('#view').append(R.domElement);
const env=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(R),.04).texture,cam=new THREE.PerspectiveCamera(42,1,.1,200),clock=new THREE.Clock;initThumbs(R,env);
const hallS=new THREE.Scene;hallS.background=new THREE.Color(0x4a3226);hallS.environment=env;hallS.add(new THREE.HemisphereLight(0xfff0da,0x7a6656,.55));const sun=new THREE.DirectionalLight(0xffe9c8,.95);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;Object.assign(sun.shadow.camera,{left:-16,right:16,top:14,bottom:-14,near:1,far:46});hallS.add(sun,sun.target);
const caveS=new THREE.Scene;caveS.background=new THREE.Color(0x0b0809);caveS.environment=env;const amb=new THREE.HemisphereLight(0xcfd8ff,0x4a3a34,.16),lampL=new THREE.PointLight(0xffe2b0,34,14,1.2),fill=new THREE.PointLight(0xfff0d8,1.6,5,1.6);caveS.add(amb,lampL,fill);
let mus=null,me=null,guests=[],mode='',arg=null,T=0,pv=null,tryL=null,tab='',first=true;
/* vis: 遊びに行っている博物館、host: その持ち主 */
let vis=null,host=null;const walk=()=>mode==='home'||mode==='visit',inCase=()=>mode==='case'||mode==='vcase';
const drop=o=>{if(!o)return;o.parent?.remove(o);o.traverse(x=>x.isMesh&&!x.userData.keep&&x.geometry.dispose())};
function rebuild(){if(mus){hallS.remove(mus.g);mus.free()}mus=buildMuseum(vis||S,vis?{}:pv||{});hallS.add(mus.g);if(me)pushOut(mus,me.position);for(const v of guests)pushOut(mus,v.g.position)}
function leaveVis(){vis=null;drop(host);host=null;rebuild()}
function dressMe(L=S.look){const p=me?.position.clone()||V3(0,0,6),r=me?.rotation.y||0;drop(me);me=makeDirector(L);me.position.copy(p);me.rotation.y=r;hallS.add(me);forget('me')}
function crowd(){const a=RU.appeal(S),L=GUESTS.filter(x=>a>=x[2]).map(x=>x[0]).slice(-Math.min(7,1+Math.ceil(S.cases.reduce((n,c)=>n+c.items.length,0)/2)));if(guests.map(v=>v.k).join()===L.join())return;guests.forEach(v=>drop(v.g));guests=L.map((k,i)=>{const g=makeGuest(k,i),p=pushOut(mus,{x:(Math.random()-.5)*(mus.W-3),z:4+Math.random()*(mus.D-5)});g.position.set(p.x,0,p.z);hallS.add(g);return{k,g,to:null,wait:Math.random()*4,say:4+i*5}})}
/* 絵にする3D */
const slab=(t,up)=>{const x=t.clone();x.needsUpdate=true;const g=new THREE.Group(),m=new THREE.Mesh(new THREE.BoxGeometry(2,up?2:.18,up?.18:2),new THREE.MeshStandardMaterial({map:x,roughness:.6}));m.position.y=up?1:.09;g.add(m);return g};
thumbKind('find',k=>({g:makeFind(k),ry:-.35,rx:.15,zoom:1.15}));
thumbKind('deco',id=>{const g=decoThumb(id);return{g,free:()=>drop(g)}});thumbKind('floor',id=>{const g=slab(floorTex(id));return{g,rx:.6,free:()=>drop(g)}});thumbKind('wall',id=>{const g=slab(wallTex(id),true);return{g,free:()=>drop(g)}});
thumbKind('case',n=>{const g=makeCase({size:+n,items:[]},0).g;return{g,free:()=>drop(g)}});
thumbKind('gear',v=>{const[k,n]=v.split('/'),g=makeDirector({...S.look,hat:'cap.y',back:'none',item:'none'}),q={look:S.look,gear:{pick:0,lamp:0,boots:0,bag:0,[k]:+n}},h=gearUp(g,q);g.userData.slots.hat.visible=false;animate(g,1,false);if(k==='pick'){h.pick.removeFromParent();h.pick.scale.set(1,1,1);h.pick.rotation.set(0,1.2,-.6);const w=new THREE.Group();w.add(h.pick);return{g:w,ry:0,free:()=>{drop(w);drop(g)}}}return{g,fit:[g.userData.head],ry:-.3,rx:.05,zoom:1,free:()=>drop(g)}});
thumbKind('me',()=>{const g=makeDirector(S.look);animate(g,1,false);const u=g.userData;return{g,fit:[u.head],ry:-.25,rx:.05,zoom:.95,free:()=>drop(g)}});
const plain=()=>({...S.look,hat:'none',glasses:'none',item:'none',item2:'none',back:'none'});
thumbKind('cat',v=>{const[c,id]=v.split('/');if(id==='none')return null;const L={...plain(),outfit:'tee.b'};L[c]=id;if(c==='hair'&&!['boy','girl'].includes(L.body))L.body='boy';if(c==='body'&&id==='girl')L.hair='bob';const g=makeDirector(L);animate(g,1,false);const u=g.userData;return{g,fit:['body','hair','hat'].includes(c)?[u.head]:[g],ry:c==='back'?Math.PI-.5:-.35,rx:.05,zoom:1.05,free:()=>drop(g)}});

/* ===== カード（中央の白い画面） ===== */
let camStop=null;const camOff=()=>{camStop?.();camStop=null};let onClose=null,shown=0;const ov=$('#ov'),cardEl=$('#card'),busy=()=>!ov.hidden;
function card(html,o={}){camOff();onClose=o.close||null;cardEl.className='pop'+(o.wide?' wide':'');cardEl.innerHTML=rb(html);ov.hidden=false;ov.dataset.lock=o.lock?1:'';cardEl.scrollTop=0;cardEl.focus({preventScroll:true});snd('open');shown=performance.now()}
function close(){if(ov.hidden)return;camOff();ov.hidden=true;const f=onClose;onClose=null;f?.()}
ov.addEventListener('click',e=>{if(e.target===ov&&!ov.dataset.lock&&performance.now()-shown>400)close()});
const btn=(a,t,c='',v='',d='')=>`<button class="btn ${c}" data-a="${a}" data-v="${v}"${d?' disabled':''}>${t}</button>`,acts=(...b)=>`<div class="acts">${b.join('')}</div>`;

/* ===== 画面 ===== */
function go(m,a){if(vis&&m!=='visit'&&m!=='vcase')leaveVis();if(mode==='move')putBack();ringM.visible=false;if(pv&&m!=='skin'){pv=null;rebuild()}if(mode==='dress'&&m!=='dress'){tryL=null;dressMe()}mode=m;arg=a??null;path=[];first=true;bubs.innerHTML='';B.clear();$('#toast').classList.remove('on');
 if(m==='home'){crowd()}if(m==='shop')tab=a||'gear';if(m==='move'){sel=a||null;panX=mus.spots.find(o=>o.key===sel)?.x||0}if(m==='skin'){tab='floor';pv={floor:S.floor,wall:S.wall}}if(m==='dress'){tryL={...S.look};tab='outfit'}if(m==='cave')startCave();draw()}
const draw=()=>{ui.innerHTML=rb(VIEW[mode]?.()||'')},keep=()=>{const y=$('.scroll')?.scrollTop||0,x=$('.tabs')?.scrollLeft||0;draw();$('.scroll')?.scrollTo(0,y);$('.tabs')?.scrollTo(x,0)};
const back=`<button class="back" data-a="home">${I.back}もどる</button>`,top=(t,i)=>`<div class="ttl txt">${I[i]}<span>${t}</span></div><div class="money"><div class="pill">${coin(S.coins)}</div></div>${back}`;
const icb=(a,i,t,hot,dot)=>`<button class="ic${hot?' hot':''}" data-a="${a}">${I[i]}<span>${t}</span>${dot?`<i class="dot">${dot}</i>`:''}</button>`,rd=(a,i,t,dot)=>`<button class="rd txt" data-a="${a}"><span>${I[i]}</span><em>${t}</em>${dot?`<i class="dot">${dot}</i>`:''}</button>`;
const tabs=L=>`<div class="tabs">${L.map(([k,i,n])=>`<button class="${tab===k?'on':''}" data-a="tab" data-v="${k}">${I[i]}<span>${n}</span></button>`).join('')}</div>`;
const star=n=>`<div class="star"><b>${'★'.repeat(n)}</b>${'★'.repeat(Math.max(0,4-n))}</div>`,uniq=a=>[...new Set(a)],num=(a,x)=>a.filter(v=>v===x).length;
const sellName=k=>isAlive(k)?'ゆずる':'売る',sellBtn=(k,p='')=>`<button class="t" data-a="sell" data-v="${k}">${p}${sellName(k)}</button>`;
const findCard=(k,b,n=1)=>`<div class="it"><div class="pic">${pic('find',k)}</div><div class="nm">${F[k][1]}${n>1?' ×'+n:''}</div>${star(RU.rare(k))}<div class="two">${b}</div></div>`;
/* お店の1まい */
const lockOf=p=>p[1]>rank().rank;
function buyBtn(k,id,p,own){return own||(lockOf(p)?`<button class="p" disabled>ランク${p[1]}で買える</button>`:`<button class="t" data-a="buy" data-v="${k}/${id}">${p[0]}コイン</button>`)}
const goods=(k,id,pk,pid,name,p,own,note='')=>`<div class="it${!own&&lockOf(p)?' lock':''}"><div class="pic">${pic(pk,pid)}</div><div class="nm">${name}${note?`<small>${note}</small>`:''}</div><div class="two">${buyBtn(k,id,p,own)}</div></div>`;
const VIEW={
 home(){const r=rank(),z=uniq(S.zukan).length;return`<button id="me" class="txt" data-a="dress" aria-label="きせかえ"><span class="face">${pic('me')}</span><span class="tag" style="color:var(--navy);text-shadow:none">${esc(S.set.name)}</span><span><span class="nm">探検家</span><br><span class="rk">ランク ${r.rank}</span><div class="xb"><i style="width:${r.rate*100}%"></i></div><span class="nx">${r.next?`あと ${r.next}`:'さいこう！'}</span></span></button>
 <div id="pills"><button class="pill" data-a="shop">${coin(S.coins)}</button><button class="pill" data-a="zukan">${I.book}<span>${z}<small>/${FINDS.length}</small></span></button><div class="pill">${I.guest}<span>${S.guests}<small>人</small></span></div></div>
 <div id="tr"><button class="pillbtn" data-a="help">${I.help}<span>遊び方</span></button></div>
 <div id="left">${icb('entry','cave','洞窟へ',true)}${icb('zukan','book','図鑑')}${icb('tocase','gem','ならべる',S.back.length>0,S.back.length||'')}${icb('friend','guest','友だち',!!TR.waiting(S),TR.waiting(S)?'!':'')}</div>
 <div id="right">${rd('gearshop','pick','道具')}${rd('shop','shop','お店')}${rd('move','move','動かす')}${rd('skin','skin','もようがえ')}${rd('dress','dress','きせかえ')}${rd('settings','set','設定')}</div>`},
 move(){const o=mus.spots.find(o=>o.key===sel);return top('動かす','move')+`<div id="mvb"><p class="txt">${o?`<b>${spotName(o)}</b>`:'動かしたい物を、指でおさえて動かしてね'+(land()?'':'<br>ゆかをおさえると、横を見られるよ')}</p><div class="acts">${o?.id?btn('turn','むきをかえる','b'):''}${S.pos[sel]?btn('unmove','はじめの場所へ','w'):''}${btn('home','できた')}</div></div>`},
 case(){const c=S.cases[arg],[n,,,,max]=CASE[c.size],p=RU.price(S,'grow',arg);return top('ケース '+(arg+1),'gem')+`<div class="panel"><div class="scroll"><div class="row">${S.cases.map((_,i)=>`<button class="btn s ${i===arg?'':'w'}" data-a="case" data-v="${i}">${i+1}</button>`).join('')}</div><div class="sec">かざっている物<em>${c.items.length} / ${max}</em></div><p class="note">${n}</p><div class="row">${btn('move','このケースを動かす','s w','c'+arg)}</div>${c.items.length?`<div class="grid">${c.items.map((k,i)=>findCard(k,`<button class="p" data-a="out" data-v="${i}">しまう</button>`)).join('')}</div>`:'<p class="note">まだ何もありません。下の宝物を「かざる」でならべよう。</p>'}
 <div class="sec">持っている宝物<em>${S.back.length}</em></div>${S.back.length?`<div class="grid">${uniq(S.back).map(k=>findCard(k,sellBtn(k)+(RU.canPut(c,k)?`<button class="p" data-a="in" data-v="${k}">かざる</button>`:`<button class="p" disabled>${F[k][5]>c.size?'もっと大きいケース':'いっぱい'}</button>`),num(S.back,k))).join('')}</div>`:'<p class="note">洞窟で見つけた物が、ここに入ります。</p>'}
 ${p?`<div class="sec">ケースを大きくする</div><div class="todo">${I.gem}<b>${p[2]}（${CASE[c.size+1][4]}こまで）</b>${btn('buy',p[0]+'コイン','s b','grow/'+arg)}</div>`:''}</div></div>`},
 visit(){return`<div class="ttl txt">${I.guest}<span>${esc(vis.set.hall)}</span></div><div class="money"><div class="pill">${coin(S.coins)}</div></div>${back}<div id="mvb"><div class="acts">${TR.waiting(S)?btn('friend','返事を待っています','b'):''}${btn('home','自分の博物館に帰る','w')}</div></div>`},
 vcase(){const c=vis.cases[arg],w=TR.waiting(S);return top(esc(vis.name)+'のケース '+(arg+1),'gem').replace('data-a="home"','data-a="revisit"')+`<div class="panel"><div class="scroll"><div class="row">${vis.cases.map((_,i)=>`<button class="btn s ${i===arg?'':'w'}" data-a="vcase" data-v="${i}">${i+1}</button>`).join('')}</div>${w?`<div class="todo">${I.guest}<b>${F[w.k][1]}の返事を待っています</b>${btn('friend','見る','s b')}</div>`:''}<p class="note">「買いたい」をおして、持ち主が「いいよ」と言ったら買えます。</p>${c.items.length?`<div class="grid">${uniq(c.items).map(k=>{const p=RU.sellPrice(k);return findCard(k,w?'<button class="p" disabled>返事待ち</button>':p>S.coins?`<button class="t" disabled>${p}コイン</button>`:`<button class="t" data-a="want" data-v="${k}">買いたい<br>${p}コイン</button>`,num(c.items,k))}).join('')}</div>`:'<p class="note">このケースには、まだ何もありません。</p>'}</div></div>`},
 shop(){let b='';if(tab==='gear')b=`<div class="grid">${Object.entries(GEAR).map(([k,[n,L]])=>{const i=S.gear[k],x=L[i+1],cur=`<small>今：${L[i][0]}</small>`;return x?goods('gear',k,k==='pick'||k==='lamp'?'gear':'none',k+'/'+(i+1),x[0]+cur,[x[1],x[2]],'',x[4]).replace(/<img data-th="none[^>]*>/,`<div class="bigi">${I[k==='bag'?'pack':'boots']}</div>`):`<div class="it use"><div class="pic">${k==='pick'||k==='lamp'?pic('gear',k+'/'+i):`<div class="bigi">${I[k==='bag'?'pack':'boots']}</div>`}</div><div class="nm">${L[i][0]}<small>${L[i][4]}</small></div><div class="two"><button class="p" disabled>さいこう！</button></div></div>`}).join('')}</div>`;
 if(tab==='wide'){const h=RU.price(S,'hall'),c=RU.price(S,'case');b=`<div class="sec">博物館を広げる<em>今の広さ ${S.hall}</em></div>${h?`<div class="todo">${I.wide}<b>${h[2]}（ケース ${HALL[S.hall+1][0]}こまで）</b>${btn('buy',lockOf(h)?`ランク${h[1]}で買える`:h[0]+'コイン','s','hall/',lockOf(h))}</div>`:'<p class="note">いちばん広い博物館です！</p>'}
  <div class="sec">新しいケース<em>${S.cases.length} / ${HALL[S.hall][0]}こ</em></div>${c?`<div class="grid">${goods('case','','case','1',c[2],c,'','3こ かざれる')}</div>`:'<p class="note">博物館を広げると、もっと置けます。</p>'}
  <div class="sec">ケースを大きくする</div>${S.cases.map((q,i)=>{const p=RU.price(S,'grow',i);return`<div class="todo">${I.gem}<b>ケース${i+1}　${CASE[q.size][0]}</b>${p?btn('buy',p[0]+'コイン','s b','grow/'+i):'<i>いちばん大きい</i>'}</div>`}).join('')}`}
 if(tab==='deco')b=`<p class="note">かざりを買うと、博物館の人気が上がって、お客さんがふえます。</p><div class="grid">${DECOS.map(x=>goods('deco',x[0],'deco',x[0],x[1],[x[2],x[3]],has(S,'deco',DECOS,x[0])?`<button class="p" data-a="move" data-v="d_${x[0]}">動かす</button>`:'')).join('')}</div>`;
 if(tab==='make')b=`<p class="note">洞窟でとった鉱石や宝石を組み合わせて、道具を作れます。作った道具は、ずっと使えます。</p><div class="grid wide">${Object.entries(CRAFT).map(([id,[n,M,t,i]])=>{const own=RU.made(S,id);return`<div class="it${own?' use':''}"><div class="pic"><div class="bigi">${I[i]}</div></div><div class="nm">${n}<small>${t}</small></div><div class="mats">${Object.entries(M).map(([k,c])=>{const h=S.back.filter(x=>baseOf(x)===k).length;return`<span class="${own||h>=c?'ok':''}">${S.zukan.some(x=>baseOf(x)===k)?pic('find',k):'<b>？</b>'}<em>${F[k][1]}<br>${own?'':h+' / '+c}</em></span>`}).join('')}</div><div class="two">${own?'<button class="p" disabled>作りました</button>':`<button class="t" data-a="make" data-v="${id}"${RU.mats(S,id)?'':' disabled'}>${RU.mats(S,id)?'作る':'材料が たりません'}</button>`}</div></div>`}).join('')}</div><p class="note">ケースにかざった物は、「しまう」と材料に使えます。</p>`;
 if(tab==='sell')b=S.back.length?`<p class="note">洞窟でとった宝物を、コインにかえられます。ケースにかざった物は、「しまう」と売れます。</p><div class="grid">${uniq(S.back).map(k=>findCard(k,sellBtn(k,RU.sellPrice(k)+'コインで'),num(S.back,k))).join('')}</div>`:'<p class="note">売れる宝物がありません。洞窟でとった物が、ここにならびます。ケースにかざった物は、「しまう」と売れます。</p>';
 return top('探検家のお店','shop')+`<div class="panel">${tabs([['gear','pick','道具'],['make','todo','作る'],['wide','wide','広さ・ケース'],['deco','deco','かざり'],['sell','coin','売る']])}<div class="scroll">${b}</div></div>`},
 skin(){const L=L_[tab];return top('もようがえ','skin')+`<div class="panel">${tabs([['floor','floor','ゆか'],['wall','wall','かべ']])}<div class="scroll"><p class="note">絵をおすと、ためせます。</p><div class="grid">${L.map(x=>{const o=has(S,tab,L,x[0]);return goods(tab,x[0],tab,x[0],x[1],[x[2],x[3]],o?(S[tab]===x[0]?'<button class="p" disabled>使用中</button>':`<button class="p" data-a="use" data-v="${tab}/${x[0]}">使う</button>`):'').replace('class="pic"',`class="pic" data-a="pv" data-v="${tab}/${x[0]}"`).replace('class="it',`class="it${pv[tab]===x[0]?' try':''}`)}).join('')}</div></div></div>`},
 dress(){const sw=(k,A,n)=>`<div class="sw"><span>${n}</span>${A.map((c,i)=>`<button aria-label="${n}${i+1}" class="${tryL[k]===i?'on':''}" style="background:#${c.toString(16).padStart(6,'0')}" data-a="sw" data-v="${k}/${i}"></button>`).join('')}</div>`,hu=['boy','girl'].includes(tryL.body);return top('きせかえ','dress')+`<div class="panel">${tabs([['outfit','dress','ふく'],['hat','hat','ぼうし'],['body','body','すがた'],['hair','hair','かみ'],['back','pack','せなか']])}<div class="scroll">${tab==='body'?hu?sw('skin',SKIN,'はだ'):sw('fur',FURC[tryL.body],'毛の色'):tab==='hair'?sw('hairc',HAIRC,'色'):''}<p class="note">絵をおすと、ためせます。洞窟では、ぼうしのかわりにヘルメットをかぶります。</p><div class="grid">${CAT[tab][1].map(x=>{const o=owned(tab,x[0]);return goods(tab,x[0],'cat',tab+'/'+x[0],x[1],[x[2],x[3]||1],o?(S.look[tab]===x[0]?'<button class="p" disabled>使用中</button>':`<button class="p" data-a="wear" data-v="${tab}/${x[0]}">着る</button>`):'').replace('class="pic"',`class="pic" data-a="try" data-v="${tab}/${x[0]}"`).replace('class="it',`class="it${tryL[tab]===x[0]?' try':''}`)}).join('')}</div></div></div>`},
 cave(){const[a,m]=span();return`<div id="dep" class="txt"><b>0</b> m<br><small></small></div><div id="gauge" class="cv">${[a,m].map((x,i)=>`<span class="lb txt" style="top:${i*100}%">${x}m</span>`).join('')}<i>${I.cave}</i></div>
 <div id="timer">${I.lamp}<div class="bar"><i></i></div><span></span></div><div id="seaR">${RU.made(S,'compass')?`<div class="pill" id="comp">${I.gem}<b>↑</b></div>`:''}<div class="pill" id="bagn">${I.pack}<span></span></div><button class="pillbtn" data-a="leave">${I.arrow}<span>帰る</span></button></div><button id="mkbase" class="pillbtn" data-a="base" hidden>${I.shop}<span>基地を作る</span></button><button id="act" class="btn big" data-a="look" hidden></button>`}};

/* ===== ボタンの動き ===== */
const A={close,home(){close();go('home')},
 entry(){close();card(`<h2>洞窟探検</h2><p class="note">ランプは <b>${RU.lampTime(S)}秒</b> もちます。<b>${RU.bagSize(S)}こ</b> まで持って帰れます。${nextDepth()}</p><div class="ways"><div class="way"><h3>安全な道</h3><p><b>${depthMax()}m</b>まで</p><p>岩は落ちてきません。ゆっくり探検できます。</p>${liftRow(RU.starts(rank().rank).slice(1),'エレベーターで出発',3)}${liftRow(S.base,'自分の基地から出発',3)}${RU.starts(rank().rank).length>4||S.base.length>3?btn('lifts','ほかの深さ','s w'):''}${btn('dive',RU.starts(rank().rank).length>1||S.base.length?'入口から':'安全な道へ','','safe')}</div><div class="way risk"><h3>危険な道</h3><p><b>${RU.riskStart(rank().rank)}m</b>から <b>${RU.riskDepth(rank().rank)}m</b>まで</p><p>宝石や、きらきらの物が多い！<br>でも、岩が落ちてきます。あかりが切れると、宝物を1つ落とします。</p>${btn('dive','危険な道へ','','risk')}</div></div>${acts(btn('close','とじる','w'))}`)},
 lifts(){card(`<h2>どこから出発する？</h2>${liftRow(RU.starts(rank().rank).slice(1),'エレベーター',99)}${liftRow(S.base,'自分の基地',99)}${acts(btn('entry','もどる','w'))}`)},
 base(){const m=here(),p=RU.basePrice(m);if(mode!=='cave'||!RU.baseOk(S,m))return;dest=plan=null;card(`<h2>ここに基地を作りますか？</h2><p><b>深さ ${m}m</b>　${p}コイン</p><div class="l"><p>・次から、いつでもこの基地から出発できます。<br>・ランクが足りなくても、基地の ${RU.BASE.reach}m下（${Math.min(RU.DEEP,m+RU.BASE.reach)}m）まで行けるようになります。<br>・ランプの油が、今すぐ満タンになります。</p></div>${S.coins<p?`<p>コインが、あと <b>${p-S.coins}</b> たりません。</p>`:`<p>のこり ${S.coins-p}コイン</p>`}${acts(btn('close','やめる','w'),btn('baseok','作る！','big',m,S.coins<p))}`)},
 baseok(v){close();const m=+v;if(mode!=='cave'||m!==here()||!RU.buildBase(S,m))return;save();cave.camp(...cell,true);left=total=Math.max(left,RU.lampTime(S));got.low=false;if(!risk){last=Math.min(grid.end,Math.floor(depthMax()/RU.ROW_M));draw()}snd('coin');confetti();say(`${m}mに 基地ができました！ ランプも満タン！`,3000)},
 dive(v){risk=v==='risk';from=risk?RU.riskStart(rank().rank):+(v.split('/')[1]||0);S.total++;save();close();snd('dive');go('cave')},
 leave(){card(`<h2>もう帰りますか？</h2><p>見つけた物は、ぜんぶ持って帰れます。</p>${acts(btn('close','探検をつづける','b'),btn('leaveok','帰る','w'))}`)},leaveok(){onClose=null;close();finish('無事に帰ってきました')},
 look(){if(near)meet(near)},ask2(){quiz()},reread(){meet(cur,true)},ans(v){answer(+v)},
 tocase(){close();if(!S.back.length&&!S.cases.some(c=>c.items.length))return card(`<h2>まだ宝物がありません</h2><p>洞窟で見つけた物を、ケースにならべられます。</p>${acts(btn('close','とじる','w'),btn('entry','洞窟へ'))}`);let i=S.cases.findIndex(c=>S.back.some(k=>RU.canPut(c,k)));go('case',Math.max(0,i))},
 case(v){go('case',+v)},in(k){const c=S.cases[arg],i=S.back.indexOf(k);if(i<0||!RU.canPut(c,k))return;S.back.splice(i,1);c.items.push(k);caseDone()},out(i){S.back.push(...S.cases[arg].items.splice(+i,1));caseDone()},
 sell(k){const n=num(S.back,k);if(n)card(`<h2>${F[k][1]}を${isAlive(k)?'ゆずり':'売り'}ますか？</h2><div class="pic">${pic('find',k)}</div><p>1こ ${RU.sellPrice(k)}コインです。今 ${n}こ 持っています。図鑑の記録は残ります。</p>${acts(btn('close','やめる','w'),btn('sold','1こ'+sellName(k),'',k+'/1'),n>1?btn('sold',`${n}こ ぜんぶ（${n*RU.sellPrice(k)}コイン）`,'b',k+'/'+n):'')}`)},
 sold(v){const[k,n]=v.split('/');close();const c=RU.sell(S,k,+n);if(!c)return;save();snd('coin');keep();say(`${c}コインもらいました！`)},sellshop(){close();go('shop','sell')},make(id){const m=RU.mats(S,id);if(!m)return;const C=CRAFT[id];card(`<h2>${C[0]}を作りますか？</h2><p>${C[2]}</p><p class="note">次の物を使います。使った物は なくなりますが、図鑑の記録は残ります。</p><div class="grid">${uniq(m).map(k=>`<div class="it"><div class="pic">${pic('find',k)}</div><div class="nm">${F[k][1]} ×${num(m,k)}</div></div>`).join('')}</div>${acts(btn('close','やめる','w'),btn('makeok','作る','big',id))}`)},makeok(id){close();if(!RU.craft(S,id))return;save();snd('get');confetti();keep();say(CRAFT[id][0]+'ができました！')},
 friend(){const w=TR.waiting(S);card(`<h2>友だちと売り買い</h2>${w?`<div class="todo">${I.gem}<b>${esc(w.n)}の ${F[w.k][1]}<br>返事を待っています（${w.p}コイン あずけています）</b></div>${acts(btn('scan','返事を読みとる','big'),btn('askqr','お願いのQRコード','b'),btn('askstop','買うのをやめる','w s'))}`:''}<div class="ways"><div class="way"><h3>来てもらう</h3><p>自分の博物館のQRコードを、友だちに見せます。</p>${btn('invite','QRコードを見せる')}</div><div class="way"><h3>遊びに行く</h3><p>友だちのQRコードを、カメラで読みとります。</p>${btn('scan','カメラで読みとる')}</div></div>${acts(btn('close','とじる','w'))}`)},
 invite(){save();showQr('遊びに来てね！','友だちのiPadで「友だち」→「カメラで読みとる」をおして、これを読みとってもらってね。',TR.museumCode(S),acts(btn('close','とじる','w'),btn('scan','友だちのお願いを読みとる')),'L')},
 scan(){card(`<h2>QRコードを読みとる</h2><div class="cam"><video playsinline muted></video><i></i></div><p id="cams">友だちの画面のQRコードを、わくの中に入れてね。</p>${acts(btn('close','やめる','w'),'<label class="btn b">写真をとって読む<input id="camf" type="file" accept="image/*" capture="environment"></label>')}`,{lock:1});
  const note=t=>{const e=$('#cams');if(e)put(e,t)};let bad='';camStop=camera($('#card video'),s=>{if(s===bad)return;const q=TR.parse(s);if(q.err){bad=s;snd('ng');return note(ERR[q.err])}scanned(q)},()=>{$('.cam')?.remove();note('カメラが使えません。カメラを「許可」にするか、「写真をとって読む」をおしてね。')});
  $('#camf').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;note('読んでいます…');const s=await photo(f);if(!$('#camf'))return;e.target.value='';const q=s?TR.parse(s):null;if(!q||q.err){snd('ng');return note(q?ERR[q.err]:'うまく読めませんでした。もう少し近くで、まっすぐとってね。')}scanned(q)})},
 revisit(){go('visit')},vcase(v){go('vcase',+v)},
 want(k){const p=RU.sellPrice(k);card(`<h2>${F[k][1]}を買いたいですか？</h2><div class="pic">${pic('find',k)}</div><p>${p}コイン　→　のこり ${S.coins-p}コイン</p><p class="note">返事が来るまで、コインをあずけます。「だめ」なら、もどってきます。</p>${acts(btn('close','やめる','w'),btn('wantok','買いたい！','big',k))}`)},
 wantok(k){if(!vis||!TR.ask(S,vis.id,vis.name,k))return close();save();keep();A.askqr()},
 askqr(){const w=TR.waiting(S);if(w)showQr(F[w.k][1]+'を 買いたいです！',esc(w.n)+'に、これを読みとってもらってね。「いいよ」がもらえたら、「返事を読みとる」をおしてね。',TR.askCode(S,w),acts(btn('close','とじる','w'),btn('scan','返事を読みとる','big')))},
 askstop(){const w=TR.waiting(S);if(w)card(`<h2>買うのをやめますか？</h2><p>あずけた ${w.p}コインが もどります。</p><p><b>もう「いいよ」をもらったときは、やめずに「返事を読みとる」をおしてね。</b></p>${acts(btn('friend','やめない','b'),btn('askstopok','買うのをやめる','w'))}`)},
 askstopok(){TR.stop(S);save();close();keep();say('コインが もどりました')},
 okay(){const q=asked;asked=null;if(!q)return;const p=TR.sellTo(S,q);if(!p)return close();save();rebuild();keep();snd('coin');confetti();reply(q,true,`${p}コイン もらいました！`)},
 nope(){const q=asked;asked=null;if(q)reply(q,false,'「だめ」とつたえます。')},
 shop(){close();go('shop')},gearshop(){close();go('shop','gear')},wideshop(){close();go('shop','wide')},skin(){go('skin')},move(v){close();go('move',v)},turn(){const o=mus.spots.find(o=>o.key===sel);if(!o?.id)return;o.r=(o.r+Math.PI/4)%(Math.PI*2);keepSpot(o);snd('put')},unmove(){delete S.pos[sel];save();rebuild();snd('put');draw()},dress(){close();go('dress')},tab(v){tab=v;draw()},
 pv(v){const[k,id]=v.split('/');pv[k]=id;rebuild();snd('put');keep()},use(v){const[k,id]=v.split('/');S[k]=pv[k]=id;save();rebuild();snd('ok');keep()},
 try(v){const[k,id]=v.split('/');tryL[k]=id;if(k==='body')tryL.fur=0;dressMe(tryL);keep()},sw(v){const[k,i]=v.split('/');tryL[k]=S.look[k]=+i;save();dressMe(tryL);keep()},
 wear(v){const[k,id]=v.split('/');tryL[k]=S.look[k]=id;if(k==='body')tryL.fur=S.look.fur=0;save();dressMe(tryL);cheer(me);snd('ok');keep()},
 buy(v){const i=v.indexOf('/'),k=v.slice(0,i),id=v.slice(i+1),p=RU.price(S,k,id,L_[k]),left=S.coins-p[0];if(left<0)return card(`<h2>コインが たりません</h2><p>${p[2]}は、あと <b>${-left}コイン</b> で買えます。探検するとコインがもらえるよ。</p>${acts(btn('close','とじる','w'),btn('entry','洞窟へ'))}`);
  card(`<h2>これを買いますか？</h2><p><b>${p[2]}</b></p><p>${p[0]}コイン　→　のこり ${left}コイン</p>${acts(btn('close','やめる','w'),btn('buyok','買う','big',v))}`)},
 buyok(v){const i=v.indexOf('/'),k=v.slice(0,i),id=v.slice(i+1),n=RU.price(S,k,id,L_[k])?.[2];close();if(!RU.buy(S,k,id,L_[k]))return;if(k==='floor'||k==='wall'){S[k]=id;if(pv)pv[k]=id}else if(CAT[k]){S.look[k]=id;if(tryL)tryL[k]=id;dressMe(tryL||S.look);cheer(me)}save();if(!CAT[k]&&k!=='gear')rebuild();snd('coin');confetti();keep();say(n+'を買いました！')},
 zukan(){close();const n=uniq(S.zukan).length;card(`<h2>図鑑　${n} / ${FINDS.length}</h2>${[['伝説の宝物','ごくまれ'],['宝石・金・銀','いろいろな深さ'],...ZONES.map(z=>[z[0],z[1]+'m〜'])].map((z,i)=>`<div class="sec">${z[0]}<em>${z[1]}</em></div><div class="grid">${FINDS.filter(f=>isLegend(f[0])?i===0:isJewel(f[0])?i===1:zoneAt(f[2]+10)===i-2).sort((a,b)=>ORD[a[0].split('@')[0]]-ORD[b[0].split('@')[0]]).map(f=>S.zukan.includes(f[0])?`<div class="it" role="button" tabindex="0" data-a="page" data-v="${f[0]}"><div class="pic">${pic('find',f[0])}</div><div class="nm">${f[1]}</div>${star(RU.rare(f[0]))}</div>`:`<div class="it"><div class="pic q">？</div><div class="nm">${f[2]}m〜${f[3]}m</div></div>`).join('')}</div>`).join('')}${acts(btn('close','とじる','w'))}`,{wide:1})},
 page(k){const f=F[k];card(`<h2>${f[1]}</h2><div class="pic">${pic('find',k)}</div>${star(RU.rare(k))}<p class="txtb">${f[7]}</p><p class="note">見つかる深さ ${f[2]}m〜${f[3]}m　今までに ${S.count[k]||0}こ</p>${acts(btn('zukan','図鑑にもどる','w'))}`)},
 help(){card(`<h2>遊び方</h2><div class="l"><div class="sec">1　洞窟を探検する</div><p>行きたい所を指でおすと、そこまで進みます。土や岩は、つるはしでほって進みます。きらきら光る所には、何かがうまっています。水色に光る所は、宝石か金・銀です。ピンク色に光る所には、伝説の宝物があるかも！</p><div class="sec">2　読んで、答える</div><p>見つけた物の説明を読んで、問題に答えると、手に入ります。</p><div class="sec">3　博物館にかざる</div><p>ケースにならべると、お客さんがふえて、入館料がもらえます。いらない宝物は、お店で売ったり、道具の材料にしたりできます。「動かす」をおすと、ケースやかざりを、好きな場所に置けます。</p><div class="sec">4　もっと深くへ</div><p>「危険な道」をえらぶと、深い所で高い宝石をねらえます。落ちてくる岩をよけて、あかりが切れる前に帰りましょう。コインで道具を買ったり、博物館を広げたりできます。ランクが上がると、もっと深い所へ行けて、いちばん下は 10000mです。</p><div class="sec">基地を作る</div><p>100mより深い所で「基地を作る」をおすと、コインをたくさんはらって、そこに基地を作れます。次からは基地から出発できて、ランクが足りなくても、基地の 500m下まで行けます。通りかかると、ランプが満タンになります。</p><div class="sec">5　友だちと売り買い</div><p>「友だち」をおして、QRコードを見せ合うと、友だちの博物館に入れます。ほしい宝物を「買いたい」とお願いして、持ち主が「いいよ」と言ったら買えます。</p></div>${acts(btn('close','わかった！'))}`)},
 settings(){const s=S.set,seg=(k,L)=>`<div class="seg">${L.map(([v,n])=>`<button class="${String(s[k])===String(v)?'on':''}" data-a="setv" data-v="${k}/${v}">${n}</button>`).join('')}</div>`;card(`<h2>設定</h2><div class="l"><div class="sec">名前</div><input id="nm" class="inp" maxlength="8" value="${esc(s.name)}" aria-label="名前"><div class="sec">博物館の名前</div><input id="hn" class="inp" maxlength="14" value="${esc(s.hall)}" aria-label="博物館の名前"><div class="sec">ふりがな</div>${seg('ruby',[[true,'あり'],[false,'なし']])}<div class="sec">音</div>${seg('snd',[[true,'あり'],[false,'なし']])}<div class="sec">文字の大きさ</div>${seg('fs',[[0,'小'],[1,'中'],[2,'大']])}</div>${acts(btn('resetq','はじめから','w s'),btn('setok','とじる'))}`,{close:keepName})},
 setv(v){keepName();const[k,x]=v.split('/');S.set[k]=k==='fs'?+x:x==='true';setRuby(S.set.ruby);document.body.className='fs'+S.set.fs;save();draw();onClose=null;A.settings()},setok(){close()},
 resetq(){keepName();onClose=null;card(`<h2>はじめからにしますか？</h2><p>宝物もコインも、ぜんぶ消えます。もとにはもどせません。</p>${acts(btn('close','やめる','b'),btn('resetok','ぜんぶ消す','w'))}`)},resetok(){reset();setRuby(true);document.body.className='fs0';close();rebuild();dressMe();go('home');intro()}};
/* ===== 友だちと売り買い ===== */
let asked=null;const ERR={other:'これは、このゲームのQRコードではないみたい。',ver:'2台のゲームの版が ちがいます。どちらも開き直して、少し待ってからためしてね。'};
async function showQr(t,note,s,foot,level){card(`<h2>${t}</h2><div class="qrb"></div><p>${note}</p>${foot}`,{lock:1});const box=$('.qrb'),h=await qrSvg(s,level).catch(()=>'');if(box.isConnected)box.innerHTML=h||rb('QRコードを作れませんでした。もう一度ためしてね。')}
const reply=(q,ok,t)=>showQr(ok?'いいよ！':'ごめんね',`${t}<br>${esc(q.name)}に、これを読みとってもらってね。`,TR.replyCode(q.id,ok),acts(btn('close','読みとってもらった','w')));
function visit(m){vis=m;drop(host);host=makeDirector(m.look);hallS.add(host);rebuild();const p=pushOut(mus,{x:2.4,z:4.2});host.position.set(p.x,0,p.z);me.position.set(-.6,0,7);pushOut(mus,me.position);go('visit');snd('ok');say(esc(m.name)+'の博物館に来ました！')}
function scanned(q){const note=(t,b)=>card(`<h2>${t}</h2><p>${b}</p>${acts(btn('close','とじる','w'))}`);
 if(q.t==='m'){if(q.m.id===S.trade.me)return note('自分の博物館です','友だちのiPadに出ているQRコードを読みとってね。');close();return visit(q.m)}
 if(q.t==='a'){const c=TR.check(S,q);if(c==='other')return note('ほかの人への お願いです','このQRコードは、べつの博物館の持ち主に見せてね。');if(c==='again')return reply(q,true,'これは もう売りました。返事をもう一度見せます。');if(c==='gone')return reply(q,false,`${F[q.k][1]}は、もう ありません。`);
  asked=q;snd('open');return card(`<h2>${esc(q.name)}が ${F[q.k][1]}を 買いたいそうです</h2><div class="pic">${pic('find',q.k)}</div>${star(RU.rare(q.k))}<p>「いいよ」をおすと、<b>${RU.sellPrice(q.k)}コイン</b>もらえて、宝物は ${esc(q.name)}の物になります。</p>${acts(btn('nope','だめ','w'),btn('okay','いいよ！','big'))}`,{lock:1})}
 const{st,a}=TR.receive(S,q);if(st==='other')return note('自分への返事ではないみたい','買いたいとお願いした人の、返事のQRコードを読みとってね。');if(st==='done')return note('もう うけとりました',`${F[a.k][1]}は、前にうけとっています。`);if(st==='poor')return note('コインが たりません',`${a.p}コイン ためてから、もう一度読みとってね。`);
 save();if(st==='no'){keep();return note('ごめんね、だめだって',`あずけた ${a.p}コインは もどりました。`)}
 if(vis?.id===a.to){const c=vis.cases.find(c=>c.items.includes(a.k));if(c){c.items.splice(c.items.lastIndexOf(a.k),1);rebuild()}}keep();snd('get');confetti();cheer(me);
 card(`<h2>買えました！</h2><div class="pic">${pic('find',a.k)}</div><p><b>${F[a.k][1]}</b>が、自分の宝物になりました。</p><p class="note">図鑑には、洞窟で自分で見つけたときにのります。</p>${acts(btn('close','とじる','w'),btn('tocase','ケースにかざる'))}`)}
function keepName(){const a=$('#nm'),b=$('#hn');if(!a)return;const h=S.set.hall;S.set.name=a.value.trim()||'たんけんか';S.set.hall=b.value.trim()||'たんけん博物館';save();if(h!==S.set.hall)rebuild();draw()}
function caseDone(){save();rebuild();snd('put');keep()}
function intro(){card(`<h2>洞窟たんけん</h2><p>大きな洞窟の入口が見つかりました！<br>宝石や化石を集めて、自分だけの博物館を作ろう。</p>${acts(btn('introok','はじめる','big'))}`,{lock:1})}
A.introok=()=>{S.intro=true;save();close();A.help()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;e.target.closest('button')||e.preventDefault();const own=e.target.closest('button');const t=own&&own.dataset.a?own:b;if(t.disabled)return;snd('tap');A[t.dataset.a]?.(t.dataset.v)});

/* ===== ふきだし ===== */
const B=new Map,vv=V3();function bub(id,h){let e=B.get(id);if(!e){e=document.createElement('div');e.className='bub sm';bubs.append(e);B.set(id,e)}if(e.dataset.h!==h){e.dataset.h=h;e.innerHTML=rb(h)}return e}
const unbub=id=>{B.get(id)?.remove();B.delete(id)};
function pin(e,p){vv.copy(p).project(cam);const x=(vv.x+1)/2*innerWidth,y=(1-vv.y)/2*innerHeight;e.style.visibility=vv.z>1||x<30||x>innerWidth-30||y<90?'hidden':'visible';e.style.transform=`translate(${x|0}px,${y|0}px) translate(-50%,-110%)`}
const TALK=()=>{const L=S.cases.flatMap(c=>c.items);return L.length?[`${F[L[Math.random()*L.length|0]][1]}、すごいね！`,'もっと見たいな','洞窟って、どんな所だろう','ここの博物館、楽しいね']:['何がかざられるのかな','楽しみだね']};

/* ===== 指の操作 ===== */
let path=[],down=null,moved=0;const ray=new THREE.Raycaster,fl=new THREE.Plane(V3(0,1,0),0),cp=new THREE.Plane(V3(0,0,1),0),hit=V3(),cv=R.domElement;
const aim=e=>ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:-e.clientY/innerHeight*2+1},cam);
const caveAt=e=>{aim(e);if(ray.ray.intersectPlane(cp,hit))dest=[clamp(Math.round(hit.x/CELL)+MID,0,COLS-1),Math.max(1,Math.round(-hit.y/CELL))],plan=null,warn(dest[1])};
let warnT=-9;const warn=r=>{if(r*RU.ROW_M>limit()&&limit()<RU.DEEP&&T-warnT>4){warnT=T;say(risk?'ここより深い所は、ランクが上がると行けるよ':'ここより深い所は、「危険な道」か、基地を作ると行けるよ。ランクが上がっても行けるよ')}};
cv.addEventListener('pointerdown',e=>{if(busy()||down)return;down={x:e.clientX,y:e.clientY,id:e.pointerId};moved=0;try{cv.setPointerCapture(e.pointerId)}catch(x){}if(mode==='cave')caveAt(e);if(mode==='move')dragStart(e)});
cv.addEventListener('pointermove',e=>{if(!down||e.pointerId!==down.id||busy())return;moved=Math.max(moved,Math.hypot(e.clientX-down.x,e.clientY-down.y));if(mode==='cave')caveAt(e);else if(mode==='move')dragMove(e);else if(walk()&&moved>8){aim(e);if(ray.ray.intersectPlane(fl,hit))path=[hit.clone()]}});
const up=e=>{if(!down||e.pointerId!==down.id)return;down=null;if(mode==='move')return dragEnd(e.type==='pointercancel');if(e.type==='pointercancel')return;if(moved<8)sparkle(e.clientX,e.clientY);if(!walk()||moved>=8||busy())return;aim(e);const L=mus.cases.map(c=>[c.g,c.i]),h=ray.intersectObjects(L.map(x=>x[0]),true)[0];if(h){let o=h.object;while(o){const f=L.find(x=>x[0]===o);if(f)return go(vis?'vcase':'case',f[1]);o=o.parent}}if(ray.ray.intersectPlane(fl,hit)){if(!vis&&hit.z<.9&&Math.abs(hit.x)<2.6)return A.entry();path=[hit.clone()]}};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
/* 買った物を動かす。何もない所をおさえて動かすと、画面が横に動く */
let sel=null,drag=null,panX=0;const ringM=new THREE.Mesh(new THREE.RingGeometry(.9,1,48),new THREE.MeshBasicMaterial({color:0x35c46a,transparent:true,opacity:.95,depthTest:false,side:THREE.DoubleSide}));ringM.rotation.x=-Math.PI/2;ringM.position.y=.06;ringM.renderOrder=9;ringM.visible=false;hallS.add(ringM);
const spotName=o=>o.id?DECOS.find(x=>x[0]===o.id)[1]:'ケース '+(o.i+1);
const floorAt=e=>{aim(e);return ray.ray.intersectPlane(fl,hit)};
function setSpot(o,x,z){o.x=x;o.z=z;o.g.position.set(x,0,z)}
/* 動かした場所を記録して、ぶつかる所も新しくする */
function keepSpot(o){S.pos[o.key]=[+o.x.toFixed(2),+o.z.toFixed(2),+(o.r||0).toFixed(3)];save();rebuild();draw()}
function putBack(){if(drag?.o)setSpot(drag.o,drag.x,drag.z);drag=null}
function dragStart(e){drag=null;const p=floorAt(e)&&hit.clone(),h=ray.intersectObjects(mus.spots.map(o=>o.g),true)[0];let o=null;if(h){let q=h.object;while(q&&!(o=mus.spots.find(s=>s.g===q)))q=q.parent}
 if(!o&&p){let d=1.1;for(const s of mus.spots){const k=Math.max(0,Math.hypot(s.x-p.x,s.z-p.z)-s.hx);if(k<d){d=k;o=s}}}
 if(!p)return;if(!o){drag={px:e.clientX,pan:panX};return}drag={o,x:o.x,z:o.z,dx:o.x-p.x,dz:o.z-p.z,ok:true,cx:e.clientX,cy:e.clientY};if(sel!==o.key){sel=o.key;snd('tap');draw()}}
function dragMove(e){if(!drag)return;if(!drag.o){panX=drag.pan-(e.clientX-drag.px)*pxW;return}if(moved<6)return;drag.go=true;drag.cx=e.clientX;drag.cy=e.clientY}
function dragTo(){const o=drag.o;if(!ray.ray||!floorAt({clientX:drag.cx,clientY:drag.cy}))return;const[x,z]=inside(o,hit.x+drag.dx,hit.z+drag.dz,S.hall);setSpot(o,x,z);drag.ok=canPlace(o,x,z,mus.spots,S.hall)}
function dragEnd(stop){const d=drag;if(!d?.o||!d.go){drag=null;return}if(stop||!d.ok){putBack();if(!stop){snd('ng');say('ほかの物や 入口に ぶつかるので、置けません')}return}drag=null;keepSpot(d.o);snd('ok')}
let pxW=.03;
const keys=new Set,KEY={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
addEventListener('keydown',e=>{if(e.key==='Escape'&&busy()&&!ov.dataset.lock)return close();if(e.target.matches?.('input'))return;if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('[role=button][data-a]')){e.preventDefault();return e.target.click()}if(KEY[e.key]&&!busy()&&['home','visit','cave'].includes(mode)){keys.add(e.key);e.preventDefault()}if(e.key===' '&&mode==='cave'&&near&&!busy()&&e.target===document.body){e.preventDefault();A.look()}});
addEventListener('keyup',e=>keys.delete(e.key));addEventListener('blur',()=>keys.clear());
const turnTo=(g,a,k)=>{let d=a-g.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));g.rotation.y+=d*Math.min(1,k)};

/* ===== 洞窟 ===== */
let from=0,risk=false,fall=false,rockT=0,stun=0;const limit=()=>risk?RU.riskDepth(rank().rank):depthMax();
const liftRow=(L,t,n)=>L.length?`<p class="note">${t}</p><div class="lifts">${L.slice(-n).map(m=>btn('dive',m+'m','s','safe/'+m)).join('')}</div>`:'';
const nextDepth=()=>{const r=rank().rank,d=RU.rankDepth(r+1);return d>depthMax()?`<br>次のランクになると、<b>${d}m</b>まで行けます。`:depthMax()<RU.DEEP?'':'<br>いちばん深い <b>10000m</b>まで行けます！'};
/* 今いる深さ(m)と、深さのめもりの上と下 */
const here=()=>(cell[1]-1)*RU.ROW_M,span=()=>{const a=got?.start||0;return[a,Math.min(last*RU.ROW_M,a+1000)]};
let cave=null,grid=null,hero=null,tool=null,cell=[MID,1],dest=null,plan=null,digT=0,digN=0,left=0,total=1,got=null,near=null,cur=null,tries=0,face=0,last=0,moving=false;
function startCave(){cave?.free();drop(hero);grid=makeGrid(limit(),S.zukan,Math.random,risk,RU.made(S,'charm')?2:1,risk?0:RU.BASE.reach);last=grid.last;cave=makeCave(caveS,grid,S.base.map(m=>m/RU.ROW_M+1).filter(r=>r<=last).map(r=>{const c=openAt(grid.g,r)[0];return{c,r,used:from===(r-1)*RU.ROW_M}}));hero=makeDirector({...S.look,hat:'cap.y',item:'none',item2:'none'});hero.userData.slots.hat.visible=false;tool=gearUp(hero,S);hero.scale.setScalar(.74);cell=from?openAt(grid.g,Math.floor(from/RU.ROW_M)+1):[MID,1];hero.position.set(X(cell[0]),Y(cell[1])-.93,.3);caveS.add(hero);fall=false;rockT=6;stun=0;dest=plan=null;digT=0;near=cur=null;left=total=RU.lampTime(S);got={coins:0,items:[],fresh:0,ok:0,solved:0,deep:0,start:(cell[1]-1)*RU.ROW_M,book:[]};say(risk?'赤い丸が出たら、岩が落ちてくる！ はなれてよけよう':'行きたい所を、指でおしてね',4500)}
function finish(why,out){if(mode!=='cave')return;const g=got,lost=out&&risk?RU.dropLast(S,g):'',r=RU.finishTrip(S,g);save();go('home');if(g.items.length||r.rank)confetti();
 card(`<h2>おかえりなさい！</h2><p>${why}</p>${lost?`<p><b>あわてて帰ったので、${F[lost][1]}を落としてしまった…</b><br>図鑑の記録は残っているよ。次は、早めに帰ろう。</p>`:''}${r.rank?`<p><b>ランク${r.rank}になった！ ${depthMax()}mまで行けるよ</b></p>`:''}${g.items.length?`<div class="grid">${g.items.map(k=>`<div class="it"><div class="pic">${pic('find',k)}</div><div class="nm">${F[k][1]}</div></div>`).join('')}</div>`:''}<div class="stat"><div><b>${Math.round(g.deep)}m</b>行った深さ</div><div><b>${g.fresh}しゅるい</b>図鑑にのった</div><div><b>${g.coins}</b>ひろったコイン</div><div><b>${r.fee}</b>入館料（${r.guests}人）</div></div>${g.solved?'':'<p class="note">問題に1つでも正かいして帰ると、入館料がもらえます。</p>'}${acts(btn('close','とじる','w'),S.back.length?btn('sellshop','売る','b'):'',S.back.length?btn('tocase','ケースにかざる'):'',btn('entry','もう一度行く','b'))}`)}
const ORD=Object.fromEntries(FINDS.map((f,i)=>[f[0],i])),nameOf=k=>S.zukan.includes(k)?F[k][1]:'はじめて見る物！';
function meet(o,again){if(!o)return;if(!again)tries=0;cur=o;dest=plan=null;const k=o.key,f=F[k];card(`<h2>${isLegend(k)?'伝説の宝物だ！<br>':''}${nameOf(k)}</h2><div class="pic">${pic('find',k)}</div><p class="txtb">${f[7]}</p>${acts(btn('close','はなれる','w'),btn('ask2','読めた！','big'))}`)}
let opts=[];function quiz(){const f=F[cur.key];opts=f[9].map((t,i)=>[t,i]).sort(()=>Math.random()-.5);card(`<h2>もんだい</h2><p class="txtb">${f[8]}</p>${opts.map(([t],i)=>`<button class="ch" data-a="ans" data-v="${i}">${t}</button>`).join('')}`,{lock:1})}
function answer(i){const k=cur.key;if(opts[i][1]){tries++;snd('ng');return card(`<h2>おしい！</h2><p>もう一度、文を読んでみよう。</p>${acts(btn('close','はなれる','w'),btn('reread','もう一度読む','big'))}`)}
 const cap=RU.bagSize(S),r=RU.solved(S,got,k,!tries&&!cur.miss,cap);cur.got=true;near=null;save();snd('get');confetti();cheer(hero);
 card(`<h2>${r.keep?isAlive(k)?'なかよくなった！':'手に入れた！':'せいかい！'}</h2><div class="pic">${pic('find',k)}</div><p><b>${F[k][1]}</b>${r.fresh?`　図鑑にのったよ！ +${RU.NEW_COIN}コイン`:''}</p>${r.keep?`<p>リュック ${got.items.length} / ${cap}</p>`:'<p>リュックがいっぱいなので、記録だけしました。</p>'}${acts(btn('close','探検をつづける'))}`)}
const POW=()=>gearOf(S,'pick')[3],DIG=v=>[0,.42,.75,1.25][v]/(1+(POW()-v)*.7)/(RU.made(S,'drill')?1.6:1);
function step(dt){/* 1マスずつ進む。じゃまな土や岩は、ほってから進む */
 const o=hero.position,tx=X(cell[0]),ty=Y(cell[1])-.93,dx=tx-o.x,dy=ty-o.y,d=Math.hypot(dx,dy),sp=gearOf(S,'boots')[3]*dt;moving=false;
 if(d>.001){const q=Math.min(1,sp/d);o.x+=dx*q;o.y+=dy*q;moving=true;if(Math.abs(dx)>.01)face=Math.sign(dx);if(q<1)return Math.abs(dy)>.01?'climb':'walk'}
 for(const k of keys){dest=[cell[0]+KEY[k][0],Math.max(1,cell[1]+KEY[k][1])];plan=null;warn(dest[1])}
 if(!dest)return'idle';if(!plan){plan=route(grid.g,cell,dest,POW(),last);
  if(!plan.length){const c=dest[0]-cell[0],r=dest[1]-cell[1];if(Math.abs(c)+Math.abs(r)===1){const v=cave.at(...dest);if(v>POW()&&v<9&&T-warnT>3){warnT=T;say('かたい岩だ！ もっと強いつるはしがいるよ')}}}}
 const n=plan[0];if(!n){dest=plan=null;return'idle'}const v=cave.at(...n);if(n[0]!==cell[0])face=Math.sign(n[0]-cell[0]);
 if(v){if(!digN)digN=DIG(v);digT+=dt;if((digT%.22)<dt){snd('put');cave.burst((X(n[0])+X(cell[0]))/2,(Y(n[1])+Y(cell[1]))/2,ZONES[zoneAt(n[1]*RU.ROW_M)][v===1?3:2],3)}if(digT<digN)return'dig';digT=digN=0;cave.dig(...n);return'dig'}
 digT=digN=0;cell=n;plan.shift();if(!plan.length)dest=plan=null;moving=true;return n[1]!==Math.round(-(o.y+.93)/CELL)?'climb':'walk'}
/* 危険な道の岩。今いる所に赤い丸が出て、2秒後に落ちる。横か上下に はなれれば当たらない */
function rocks(dt){const o=hero.position,y=o.y+.93;if(fall){if(!cave.rockStep(dt))return;const hit=Math.abs(o.x-fall[0])<1.15&&Math.abs(y-fall[1])<1.6;fall=false;rockT=6+Math.random()*4;if(hit){left=Math.max(.5,left-RU.rockHit(S));stun=.7;dest=plan=null;snd('ng');say(`いたっ！ ヘルメットのおかげで、けがはなし。でも あかりが ${RU.rockHit(S)}秒へった`,2600)}else{snd('ok');say('うまくよけた！',1400)}return}
 if((rockT-=dt)<0&&left>4){fall=[o.x,y];cave.rockDrop(...fall);snd('tap');say('あぶない！ 岩が落ちてくる！',1800)}
 if(left<15&&!got.low){got.low=true;say('あかりが少ない！ 早く帰らないと、宝物を1つ落とすよ',3500)}}
function caveFrame(dt){const run=!busy(),o=hero.position;let st='idle';if(run){left-=dt;if(left<=0)return finish('ランプの油がなくなったので、帰ってきました',true);if(risk)rocks(dt);if((stun-=dt)<0)st=step(dt)}const m=clamp(-(o.y+.93)/CELL*RU.ROW_M,0,RU.DEEP);got.deep=Math.max(got.deep,m-RU.ROW_M);
 const base=o.y;animate(hero,T,st==='walk'||st==='climb');turnTo(hero,st==='climb'?Math.PI*.88:face?face*1.05:0,dt*10);if(!hero.userData.cheer)carry(tool,T,st==='walk');if(st==='dig')swing(tool,.5+Math.sin(T*24)*.5);else if(st==='climb')hero.userData.arms.forEach((q,i)=>q.rotation.x=-2.5+Math.sin(T*9+i*Math.PI)*.5);if(hero.userData.cheer===null||!hero.userData.cheer)o.y=base;else{hero.userData.lift=1;o.y=base}
 /* 足場がない所では、ロープでぶら下がる */
 const c=cell[0];let rr=Math.round(-(o.y+.93)/CELL),top=rr;while(top>0&&!cave.at(c,top))top--;const hang=rr>0&&!cave.at(c,rr+1);cave.rope.visible=hang;if(hang){const y0=o.y+1,y1=Y(top)-.6;cave.rope.scale.y=Math.max(.1,y1-y0);cave.rope.position.set(o.x,(y0+y1)/2,-.45)}
 const lv=S.gear.lamp,low=clamp(left/12,.35,1),R0=9+lv*2.3;lampL.position.set(o.x+face*.9,o.y+2.1,4.6);lampL.distance=R0*1.75;lampL.intensity=(34+lv*4)*low*(1+Math.sin(T*13)*.02);fill.position.set(o.x,o.y+1,3);const z=zoneAt(m);lampL.color.lerp(new THREE.Color(ZONES[z][4]),dt*2);amb.intensity=(m<14?.75-.04*m:.17)+(z===4?.08:0);
 cave.update(T,dt,o.x,o.y+1,R0);near=null;let best=2.15;
 for(const q of cave.things){if(q.got||cave.at(q.c,q.r))continue;const d=Math.hypot(q.o.position.x-o.x,q.o.position.y-o.y-.93);if(d>=2.15)continue;if(q.t==='find'){if(d<best){best=d;near=q}}else if(run&&d<1.3){q.got=true;if(q.t==='oil'){left+=12;total=Math.max(total,left);snd('ok');say('ランプの油を見つけた！ +12秒',1600)}else{const n=q.t==='chest'?60:10;got.coins+=n;snd('coin');say(q.t==='chest'?`宝箱だ！ +${n}コイン`:`古いお金を見つけた！ +${n}コイン`,1500);if(q.t==='chest')confetti()}cave.burst(q.o.position.x,q.o.position.y,0xffd24a,8)}}
 for(const q of cave.camps)if(run&&!q.used&&Math.hypot(q.o.position.x-o.x,q.o.position.y-o.y-.93)<1.3){q.used=true;left=Math.max(left,RU.lampTime(S));total=Math.max(total,left);got.low=false;snd('ok');say('自分の基地だ！ ランプが満タンになった',2000)}
 const mb=$('#mkbase');if(mb)mb.hidden=!RU.baseOk(S,here());
 const cp=$('#comp');if(cp){let n=null,d=1e9;for(const q of cave.things)if(q.t==='find'&&!q.got&&q.r<=last&&(isJewel(q.key)||isLegend(q.key))){const e=Math.hypot(q.o.position.x-o.x,q.o.position.y-o.y-.93);if(e<d){d=e;n=q}}cp.hidden=!n;if(n)cp.querySelector('b').style.transform=`rotate(${Math.atan2(n.o.position.x-o.x,n.o.position.y-o.y-.93)}rad)`}
 /* 宝物のとなりで止まる（重なってかくれないように） */
 if(near&&dest&&dest[0]===near.c&&dest[1]===near.r)dest=plan=null;
 const asp=innerWidth/innerHeight,dist=Math.max(15.5,5.6/(Math.tan(cam.fov*Math.PI/360)*asp)),half=Math.tan(cam.fov*Math.PI/360)*dist*asp,lim=Math.max(0,X(COLS-1)+.6-half),cx=clamp(o.x,-lim,lim),cy=Math.min(Y(1)-2,o.y+.4),q=first?1:Math.min(1,dt*4.5);cam.position.x+=(cx-cam.position.x)*q;cam.position.y+=(cy-cam.position.y)*q;cam.position.z=dist;cam.lookAt(cam.position.x,cam.position.y,0);
 const D=$('#dep b');if(D){D.textContent=Math.max(0,Math.round(m-RU.ROW_M));put($('#dep small'),ZONES[z][0]+(risk?'<br><i class="rk">危険な道</i>':''));$('#gauge i').style.top=(([a,b])=>clamp((m-RU.ROW_M-a)/(b-a),0,1)*100+'%')(span());const t=$('#timer');t.classList.toggle('low',left<15);t.querySelector('.bar i').style.width=clamp(left/total,0,1)*100+'%';put(t.querySelector('span'),Math.ceil(left)+'秒');put($('#bagn span'),`${got.items.length}/${RU.bagSize(S)}`);const b=$('#act');b.hidden=!near||busy();if(near)put(b,S.zukan.includes(near.key)?F[near.key][1]+'を見る':'？？？ をしらべる')}
 R.render(caveS,cam)}
const put=(e,h)=>{if(e.dataset.h!==h){e.dataset.h=h;e.innerHTML=rb(h)}};

/* ===== 博物館 ===== */
const lk=V3(),cam2=(p,l,dt,k=4)=>{const q=first?1:Math.min(1,dt*k);cam.position.lerp(p,q);lk.lerp(l,q);cam.lookAt(lk)};
function hallFrame(dt){const p=me.position,{W,D}=mus;let mv=false;if(walk()&&!busy()){let dx=0,dz=0;for(const k of keys){dx+=KEY[k][0];dz+=KEY[k][1]}if(dx||dz)path=[V3(p.x+dx,0,p.z+dz)];const t=path[0];if(t){const x=t.x-p.x,z=t.z-p.z,d=Math.hypot(x,z),s=5.6*dt,x0=p.x,z0=p.z;if(d<=s)path=[];else{p.x+=x/d*s;p.z+=z/d*s;turnTo(me,Math.atan2(x,z),dt*12);mv=true}pushOut(mus,p);if(mv&&Math.hypot(p.x-x0,p.z-z0)<s*.2){path=[];mv=false}}}
 if(mode==='dress')turnTo(me,Math.sin(T*.6)*.35,dt*4);animate(me,T,mv);me.visible=walk()||mode==='dress'||mode==='skin';
 guests.forEach((v,i)=>{const g=v.g.position;v.g.visible=(mode==='home'&&g.z<Math.max(p.z+3.2,5))||mode==='skin';let w=false;if(v.to){const x=v.to.x-g.x,z=v.to.z-g.z,d=Math.hypot(x,z),s=1.7*dt,ox=g.x,oz=g.z;if(d<s)v.to=null;else{g.x+=x/d*s;g.z+=z/d*s;pushOut(mus,g,.4);w=true;turnTo(v.g,Math.atan2(x,z),dt*7);if(Math.hypot(g.x-ox,g.z-oz)<s*.3)v.to=null}}else{if(v.look)turnTo(v.g,Math.atan2(v.look.x-g.x,v.look.z-g.z),dt*5);if((v.wait-=dt)<0){const c=mus.cases[Math.random()*mus.cases.length|0];v.look=Math.random()<.65?c:null;v.to=pushOut(mus,v.look?{x:c.x+(Math.random()-.5)*c.w,z:c.z+c.d/2+1}:{x:(Math.random()-.5)*(W-3),z:4+Math.random()*(D-5)});v.wait=3+Math.random()*6}}
  for(const o of[p,...guests.slice(0,i).map(q=>q.g.position)]){const x=g.x-o.x,z=g.z-o.z,d=Math.hypot(x,z);if(d<1.2&&d>.001){g.x+=x/d*dt*2;g.z+=z/d*dt*2}}animate(v.g,T+i*1.3,w);
  if(mode==='home'){v.say-=dt;if(v.say<0){if(!B.has('v'+i))bub('v'+i,(L=>L[Math.random()*L.length|0])(TALK()));if(v.say<-3.5){unbub('v'+i);v.say=14+Math.random()*16}}if(B.has('v'+i))pin(B.get('v'+i),vv.set(g.x,2.3,g.z).clone())}});
 if(host){const h=host.position;host.visible=mode==='visit'&&h.z<p.z+3.2;animate(host,T+2,false);turnTo(host,Math.atan2(p.x-h.x,p.z-h.z),dt*4);if(mode==='visit'){const e=bub('host',esc(vis.name)+'の博物館へ ようこそ！');if(host.visible&&!busy())pin(e,V3(h.x,2.5,h.z));else e.style.visibility='hidden'}}
 const asp=innerWidth/innerHeight,tn=Math.tan(cam.fov*Math.PI/360),pan=land()?1-(Math.min(innerWidth*.62,820)+14)/innerWidth:1;
 if(inCase()){const c=mus.cases[arg],d=c.d/2+Math.max((c.w+1.4)/2/(tn*asp*pan),(c.h+2)/2/tn/(land()?.85:.45));cam2(V3(c.x,2+c.h*.55,c.z+d),V3(c.x,.75+c.h*.5,c.z),dt,5)}
 else if(mode==='dress'){const d=Math.max(land()?6.5:10.5,2.6/2/(tn*asp*pan));cam2(V3(p.x,1.7,p.z+d),V3(p.x,1.05,p.z),dt,6)}
 else if(mode==='shop'||mode==='skin'){const d=Math.max(9,W*.2/(tn*asp*pan));cam2(V3(0,7,D*.35+d),V3(0,1.6,D*.35),dt)}
 else if(mode==='move'){const vw=Math.min(W+2.5,Math.max(12,innerWidth/24)),d=Math.max(vw/(2*tn*asp),(D+4)/(2*tn)),see=2*d*tn*asp,lim=Math.max(0,(W+2.5-see)/2);pxW=see/innerWidth;if(drag?.o&&drag.go){const m=Math.min(70,innerWidth*.14);if(drag.cx<m)panX-=dt*7;if(drag.cx>innerWidth-m)panX+=dt*7}panX=clamp(panX,-lim,lim);cam2(V3(panX,d*.87,D*.5+d*.5+.6),V3(panX,0,D*.5+.6),dt,8);if(drag?.o&&drag.go)dragTo();const o=mus.spots.find(o=>o.key===sel);ringM.visible=!!o;if(o){const q=o.round?o.hx*1.12:Math.hypot(o.hx,o.hz)*1.03;ringM.scale.set(q,q,1);ringM.position.set(o.x,.06,o.z);ringM.material.color.set(!drag?.go||drag.ok?0x35c46a:0xe5383b)}}
 else{const far=asp>1?1:clamp(.9/asp,1,1.7),lx=Math.max(0,W/2-(asp>1?8:4));cam2(V3(clamp(p.x,-lx,lx),7.4*far,clamp(p.z,3.5,D-1)+12*far),V3(clamp(p.x,-lx,lx),1.9,clamp(p.z,3.5,D-1)-3),dt);const e=bub('me',vis?'ケースをおすと、宝物を見られるよ':S.back.length?'宝物を、かざったり売ったりしよう！':'「洞窟へ」をおして、探検に行こう！');if(T%14<7&&!busy()&&!mv)pin(e,V3(p.x,2.5,p.z));else e.style.visibility='hidden'}
 for(const c of mus.cases)c.g.visible=c.z<cam.position.z-3||mode==='move'||inCase()&&c.i===arg;if(inCase())for(const c of mus.cases)if(c.i!==arg&&c.z>mus.cases[arg].z+1)c.g.visible=false;for(const d of mus.decos)d.g.visible=(mode==='move'||d.z<cam.position.z-3)&&!(inCase()&&d.z>mus.cases[arg].z);
 const c=inCase()?mus.cases[arg]:walk()||mode==='dress'?p:{x:0,z:D/2};sun.position.set(c.x+5,14,c.z+8);sun.target.position.set(c.x,0,c.z-1);mus.update(T);R.render(hallS,cam)}
const shift=()=>{const W=innerWidth,H=innerHeight;cam.aspect=W/H;if(['shop','dress','skin','case','vcase'].includes(mode)){if(land())cam.setViewOffset(W,H,(Math.min(W*.62,820)+14)/2,0,W,H);else cam.setViewOffset(W,H,0,H*.27,W,H)}else cam.clearViewOffset();cam.updateProjectionMatrix()};
let slow=0,frames=0;
function loop(){const dt=Math.min(clock.getDelta(),.05);T+=dt;const n=thumbs(mode==='cave'?1:3);shift();if(mode==='cave')caveFrame(dt);else if(mode)hallFrame(dt);first=false;
 /* 重い端末では、細かさを少し下げてなめらかにする */
 if(!n&&dt>.034)slow++;if(++frames>=150){if(slow>75&&quality>1){quality=Math.max(1,quality-.35);R.setPixelRatio(quality);R.setSize(innerWidth,innerHeight)}frames=slow=0}}
addEventListener('resize',()=>{R.setSize(innerWidth,innerHeight);first=true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)save();clock.getDelta()});
try{rebuild();dressMe();go('home');R.setAnimationLoop(loop);$('#load').remove();updateWhen(()=>mode==='home'&&!busy());if(!S.intro)intro();else if(justUpdated())say('ゲームが新しくなりました！')}catch(e){console.error(e);$('#load p').textContent='読みこめませんでした。ページを開き直してください。'}
/* 確認用 */
if(/[?&]dev/.test(location.search))window.__t={scanned:s=>scanned(TR.parse(s)),TR,qrSvg,photo,vis:()=>vis,cam,spots:()=>mus.spots,scr:(x,z)=>{const v=V3(x,0,z).project(cam);return[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]},S:()=>S,A,go,save,near:()=>near,cave:()=>cave,grid:()=>grid,cell:()=>cell,setDest:d=>{dest=d;plan=null},setLeft:v=>left=v,got:()=>got,opts:()=>opts,mode:()=>mode,hero:()=>hero,info:()=>R.info.render,busy,rebuild,crowd,jump(c,r){cell=[c,r];hero.position.set(X(c),Y(r)-.93,.3);dest=plan=null;first=true},meet,rockNow(){rockT=0},risk:()=>risk,left:()=>left};
