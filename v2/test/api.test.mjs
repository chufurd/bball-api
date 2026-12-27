import test from 'node:test';import assert from 'node:assert/strict';import {openDb,seedIfEmpty,queryPlayers,getMeta,importPlayers} from '../db.mjs';import {createApp} from '../server.mjs';
test('demo data is labeled and searchable',()=>{const db=openDb();seedIfEmpty(db);assert.match(getMeta(db).source,/Fictional/);assert.equal(getMeta(db).total,12);assert.equal(queryPlayers(db,new URLSearchParams('team=CHI')).length,2);assert.equal(queryPlayers(db,new URLSearchParams('q=marcus'))[0].name,'Marcus Reed');db.close()});
test('sort, sample and validation',()=>{const db=openDb();seedIfEmpty(db);assert.equal(queryPlayers(db,new URLSearchParams('sort=ppg'))[0].ppg,29.6);assert.equal(queryPlayers(db,new URLSearchParams('random=true&limit=10')).length,10);assert.throws(()=>queryPlayers(db,new URLSearchParams('sort=bad')));db.close()});
test('failed import leaves previous data intact',()=>{const db=openDb();seedIfEmpty(db);assert.throws(()=>importPlayers(db,[{name:'incomplete'}],'test'));assert.equal(getMeta(db).total,12);db.close()});
test('HTTP endpoints and dashboard',async()=>{const db=openDb();seedIfEmpty(db);const app=createApp(db);await new Promise(r=>app.listen(0,'127.0.0.1',r));try{const url='http://127.0.0.1:'+app.address().port;const players=await(await fetch(url+'/api/players/random?limit=3')).json();assert.equal(players.players.length,3);assert.equal((await fetch(url+'/api/players/demo-1')).status,200);assert.equal((await fetch(url+'/api/players/unknown')).status,404);assert.equal((await fetch(url+'/api/players?limit=-1')).status,400);assert.equal((await fetch(url+'/')).status,200);assert.equal((await fetch(url+'/openapi.json')).status,200)}finally{await new Promise(r=>app.close(r));db.close()}});
import {readFileSync} from 'node:fs';
import {parseQuery,searchDemo,demoMeta} from '../query.mjs';
import {searchPlayers,sqliteProvider} from '../db.mjs';
import {routeApi} from '../api.mjs';
import {execFileSync} from 'node:child_process';
const demo=JSON.parse(readFileSync(new URL('../data/demo.json',import.meta.url),'utf8'));
test('pagination is stable and matching total is accurate',()=>{
 const db=openDb();seedIfEmpty(db);
 const a=searchPlayers(db,parseQuery(new URLSearchParams('limit=5&offset=0')));
 const b=searchPlayers(db,parseQuery(new URLSearchParams('limit=5&offset=5')));
 assert.equal(a.total,12);assert.equal(b.offset,5);assert.equal(a.players.length,5);
 assert.equal(new Set([...a.players,...b.players].map(p=>p.id)).size,10);db.close();
});
test('SQLite and hosted demo return equivalent ordered results',()=>{
 const db=openDb();seedIfEmpty(db);
 for(const query of ['limit=3&offset=3','team=CHI','q=marcus','sort=apg&order=asc','sort=name&order=asc','position=C','q=does-not-exist']){
  const options=parseQuery(new URLSearchParams(query));
  assert.deepEqual(JSON.parse(JSON.stringify(searchPlayers(db,options))),searchDemo(demo,options));
 }
 assert.deepEqual(getMeta(db),demoMeta(demo));db.close();
});
test('invalid pagination, sorting and random offset are rejected',()=>{
 for(const query of ['limit=0','limit=101','offset=-1','offset=1.5','sort=ppg;DROP TABLE players','order=sideways'])assert.throws(()=>parseQuery(new URLSearchParams(query)),/Invalid/);
 assert.throws(()=>parseQuery(new URLSearchParams('offset=1'),true),/Invalid/);
});
test('sample contains no duplicates and respects filters',()=>{
 const result=searchDemo(demo,parseQuery(new URLSearchParams('position=G&limit=5'),true));
 assert.equal(result.players.length,5);assert.equal(new Set(result.players.map(p=>p.id)).size,5);assert.ok(result.players.every(p=>p.position==='G'));
});
test('API health, invalid methods, unknown IDs and errors',()=>{
 const db=openDb();seedIfEmpty(db);const p=sqliteProvider(db);
 const run=(path,method='GET')=>routeApi(method,new URL(path,'http://localhost'),p);
 assert.equal(JSON.parse(run('/api/health').body).storage,'sqlite');
 assert.equal(run('/api/players','POST').status,405);
 assert.equal(run('/api/players/%ZZ').status,400);
 assert.equal(run('/api/players/missing').status,404);
 assert.equal(run('/api/unknown').status,404);db.close();
});
test('generated Worker serves actual HTTP API and page assets',async()=>{
 execFileSync(process.execPath,['build-demo.mjs'],{cwd:new URL('..',import.meta.url)});
 const {default:worker}=await import('../dist/server/index.js');
 const get=path=>worker.fetch(new Request('https://example.test'+path));
 const health=await get('/api/health').json();
 assert.equal(health.storage,'read-only demo');
 const data=await get('/api/players?team=CHI&limit=1').json();
 assert.equal(data.total,2);assert.equal(data.players.length,1);
 assert.equal(get('/api/players/notfound').status,404);
 assert.equal(get('/').status,200);assert.match(await get('/').text(),/Full Court/);
 assert.equal(get('/app.js').status,200);
});
