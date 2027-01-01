/* QRコードを作る・カメラで読む。大きい部品なので、使うときに読みこむ */
export async function qrSvg(s,level='M'){const{default:qrcode}=await import('../vendor/qr/qrcode.js'),q=qrcode(0,level);q.addData(String.fromCharCode(...new TextEncoder().encode(s)),'Byte');q.make();
 const n=q.getModuleCount();let d='';for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c)){let w=1;while(c+w<n&&q.isDark(r,c+w))w++;d+=`M${c+4} ${r+4}h${w}v1h-${w}z`;c+=w}
 return`<svg class="qr" viewBox="0 0 ${n+8} ${n+8}" shape-rendering="crispEdges" role="img" aria-label="QR"><path fill="#fffaf0" d="M0 0h${n+8}v${n+8}H0z"/><path fill="#1a1210" d="${d}"/></svg>`}
const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
/* 本物のカメラの、ざらざらした映像でも読める zxing を使う。動かない端末では jsQR で読む */
let engine=null;export const ready=()=>engine||=(async()=>{try{const z=await import('../vendor/qr/zxing.js');await z.prepareZXingModule({overrides:{locateFile:f=>new URL('../vendor/qr/'+f,import.meta.url).href},fireImmediately:true});
  return async d=>(await z.readBarcodes(d,{formats:['QRCode'],tryHarder:true,maxNumberOfSymbols:1})).find(r=>r.isValid)?.bytes}catch(e){await import('../vendor/qr/jsQR.js');return d=>self.jsQR(d.data,d.width,d.height,{inversionAttempts:'dontInvert'})?.binaryData}})();
async function read(src,w,h,square){const go=await ready(),m=square?Math.min(w,h):0,sw=m||w,sh=m||h,k=Math.min(1,(square?1080:1800)/Math.max(sw,sh));cv.width=Math.round(sw*k);cv.height=Math.round(sh*k);cx.drawImage(src,(w-sw)/2,(h-sh)/2,sw,sh,0,0,cv.width,cv.height);
 const b=await go(cx.getImageData(0,0,cv.width,cv.height));return b?.length?new TextDecoder().decode(new Uint8Array(b)):''}
/* カメラを動かして、読めたら found(文字) 。返した関数で止める */
export function camera(video,found,fail){let on=true,st=null;const stop=()=>{on=false;st?.getTracks().forEach(t=>t.stop());video.srcObject=null};
 (async()=>{try{const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1440}}});if(!on)return s.getTracks().forEach(t=>t.stop());st=s;video.srcObject=s;await video.play()}catch(e){if(on)fail();return}
  while(on){if(video.videoWidth){let t='';try{t=await read(video,video.videoWidth,video.videoHeight,true)}catch(e){}if(t&&on)found(t)}await new Promise(r=>setTimeout(r,120))}})();return stop}
export async function photo(file){const u=URL.createObjectURL(file),i=new Image;try{i.src=u;await i.decode();return await read(i,i.naturalWidth,i.naturalHeight,false)}catch(e){return''}finally{URL.revokeObjectURL(u)}}
