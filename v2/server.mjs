import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {openDb,seedIfEmpty,queryPlayers,getMeta} from './db.mjs';
const files={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/openapi.json':['../openapi.json','application/json; charset=utf-8']};
export function createApp(db){
 return createServer(async(req,res)=>{
  const json=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body))};
  if(req.method!=='GET')return json(405,{error:'Method not allowed'});
  const url=new URL(req.url,'http://localhost');
  try{
   if(url.pathname==='/api/meta')return json(200,getMeta(db));
   if(url.pathname==='/api/players')return json(200,{players:queryPlayers(db,url.searchParams)});
   if(url.pathname==='/api/players/random'){const params=new URLSearchParams(url.searchParams);params.set('random','true');if(!params.has('limit'))params.set('limit','10');return json(200,{players:queryPlayers(db,params)})}
   if(url.pathname.startsWith('/api/players/')){const id=decodeURIComponent(url.pathname.slice(13));const p=db.prepare('SELECT * FROM players WHERE id=?').get(id);return p?json(200,p):json(404,{error:'Player not found'})}
   const asset=files[url.pathname];if(!asset)return json(404,{error:'Not found'});
   const content=await readFile(new URL('./public/'+asset[0],import.meta.url));res.writeHead(200,{'Content-Type':asset[1],'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'"});res.end(content);
  }catch(e){if(e.message==='Invalid query parameter'||e instanceof URIError)return json(400,{error:'Invalid request'});console.error(e.message);json(500,{error:'Internal server error'})}
 });
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const db=openDb(process.env.DB_PATH||fileURLToPath(new URL('./data/players.sqlite',import.meta.url)));seedIfEmpty(db);
 const app=createApp(db);app.listen(Number(process.env.PORT||5000),'0.0.0.0',()=>console.log('Basketball API listening on port',app.address().port));
}
