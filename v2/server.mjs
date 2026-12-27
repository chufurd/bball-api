import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {openDb,seedIfEmpty,sqliteProvider} from './db.mjs';
import {routeApi,assetHeaders} from './api.mjs';
const files={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/openapi.json':['../openapi.json','application/json; charset=utf-8']};
export function createApp(db){
 const provider=sqliteProvider(db);
 return createServer(async(req,res)=>{
  try {
   const url=new URL(req.url,'http://localhost');
   const result=routeApi(req.method,url,provider);
   if(result){res.writeHead(result.status,result.headers);return res.end(result.body)}
   if(req.method!=='GET'){res.writeHead(405,{Allow:'GET'});return res.end('Method not allowed')}
   const asset=Object.hasOwn(files,url.pathname)?files[url.pathname]:null;
   if(!asset){res.writeHead(404);return res.end('Not found')}
   const content=await readFile(new URL('./public/'+asset[0],import.meta.url));
   res.writeHead(200,{'Content-Type':asset[1],...assetHeaders});res.end(content);
  }catch(e){console.error(e.message);res.writeHead(500);res.end('Internal server error')}
 });
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const db=openDb(process.env.DB_PATH||fileURLToPath(new URL('./data/players.sqlite',import.meta.url)));seedIfEmpty(db);
 const app=createApp(db);app.listen(Number(process.env.PORT||5000),'0.0.0.0',()=>console.log('Basketball API listening on port',app.address().port));
}
