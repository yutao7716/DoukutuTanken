/* 保存するもの */
import {F,HALL,GEAR,CRAFT} from './data.js';
import {CAT,item} from './dress.js';
import {cleanPos} from './place.js';
import {cleanTrade} from './trade.js';
import {cleanYard} from './yard.js';
import {rankOf,safeDepth,cleanBase,cleanPowder} from './rules.js';
const KEY='doukutu-tanken';
const LOOK={body:'boy',skin:0,fur:0,hair:'short',hairc:1,face:'round',outfit:'tee.r',hat:'none',glasses:'none',item:'none',item2:'none',back:'bag.y'};
export const START=()=>({v:1,coins:300,xp:0,zukan:[],count:{},back:[],hall:1,cases:[{size:1,items:[]}],gear:{pick:0,lamp:0,boots:0,bag:0},own:{},made:[],base:[],powder:0,pos:{},yard:[],trade:cleanTrade(),look:{...LOOK},floor:'wood',wall:'cream',best:0,guests:0,total:0,intro:false,set:{ruby:true,snd:true,fs:0,name:'たんけんか',hall:'たんけん博物館'}});
export let S=START();
export function load(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d?.v===1){const b=START();S={...b,...d};for(const k of['gear','look','set'])S[k]={...b[k],...d[k]}}}catch(e){}
 const ok=k=>F[k];S.zukan=S.zukan.filter(ok);S.back=S.back.filter(ok);S.cases.forEach(c=>c.items=c.items.filter(ok));for(const k in GEAR)S.gear[k]=Math.min(GEAR[k][1].length-1,Math.max(0,S.gear[k]|0));if(!HALL[S.hall])S.hall=1;for(const k of Object.keys(CAT))S.look[k]=item(k,S.look[k])[0];delete S.today;S.pos=cleanPos(S.pos);S.trade=cleanTrade(S.trade);S.base=cleanBase(S.base);S.powder=cleanPowder(S.powder);S.yard=cleanYard(S.yard);S.made=(Array.isArray(S.made)?S.made:[]).filter(k=>CRAFT[k])}
export const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));return true}catch(e){return false}};
export function reset(){S=START();save()}
export const rank=()=>rankOf(S.xp),depthMax=()=>safeDepth(S);
export const owned=(c,id)=>item(c,id)[2]===0||LOOK[c]===id||(S.own[c]||[]).includes(id);
