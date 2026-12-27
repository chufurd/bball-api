// Creates a portable Cloudflare Worker for a read-only, fictional-data preview.
// The local server remains the fully persistent SQLite implementation.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const base=new URL('./',import.meta.url);
const read=path=>readFile(new URL(path,base),'utf8');
const query=(await read('query.mjs')).replace(/^export /gm,'');
const api=(await read('api.mjs')).replace(/^import .*\n/m,'').replace(/^export /gm,'');
const rows=JSON.parse(await read('data/demo.json'));
const assets={};
for(const [path,file,type] of [['/','public/index.html','text/html'],['/app.js','public/app.js','text/javascript'],['/style.css','public/style.css','text/css'],['/openapi.json','openapi.json','application/json']]) assets[path]=[await read(file),type];
const source=`${query}\n${api}\nconst rows=${JSON.stringify(rows)};\nconst assets=${JSON.stringify(assets)};\n
const provider={storage:'read-only demo',meta:()=>demoMeta(rows),search:options=>searchDemo(rows,options),get:id=>rows.find(p=>p.id===id)};
export default {fetch(request){
 const url=new URL(request.url),r=routeApi(request.method,url,provider);
 if(r)return new Response(r.body,{status:r.status,headers:r.headers});
 if(request.method!=='GET') return new Response('Method not allowed',{status:405,headers:{Allow:'GET'}});
 const asset=Object.hasOwn(assets,url.pathname)?assets[url.pathname]:null;
 if(!asset)return new Response('Not found',{status:404});
 return new Response(asset[0],{headers:{'Content-Type':asset[1]+'; charset=utf-8',...assetHeaders}});
}};
`;
const out=new URL('./dist/server/',base);
await mkdir(out,{recursive:true});
await writeFile(new URL('index.js',out),source);
