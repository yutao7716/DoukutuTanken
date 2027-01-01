/* 公開する前に実行: npm run version 。ファイルの中身から version.json を作る */
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url),walk=d=>readdirSync(new URL(d,root),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+e.name+'/'):/\.(js|css|wasm)$/.test(e.name)?[d+e.name]:[]);
export function make(){const files=[...walk('css/'),...walk('js/'),...walk('vendor/')].sort(),h=createHash('sha256');for(const f of['index.html',...files])h.update(f).update(readFileSync(new URL(f,root)));return{v:h.digest('hex').slice(0,12),files}}
if(process.argv[1]===fileURLToPath(import.meta.url)){const d=make();writeFileSync(new URL('version.json',root),JSON.stringify(d)+'\n');console.log('version',d.v)}
