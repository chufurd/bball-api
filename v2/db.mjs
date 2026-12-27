import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const statKeys=['ppg','rpg','apg','spg','bpg'];
export function normalizePlayer(p){
 if(!p || typeof p!=='object')throw new Error('Invalid row');
 const text=(value,label)=>{if(typeof value!=='string'||!value.trim()||value.length>120)throw new Error('Invalid '+label);return value.trim()};
 const name=text(p.name,'name'), team=text(p.team??p.teamId,'team'),position=text(p.position,'position'),season=text(p.season,'season');
 const id=text(p.id??[name,team,season].join('-'),'id');
 const result={id,name,team,position,season};
 for(const k of statKeys){
  const value=p[k]??(k==='spg'?p.stlPerG:k==='bpg'?p.blkPerG:undefined);
  if(value===null||value===undefined||value===''||typeof value==='boolean'||!Number.isFinite(Number(value))||Number(value)<0||Number(value)>100)throw new Error('Invalid '+k+' for '+name);
  result[k]=Number(value);
 }
 return result;
}
export function openDb(path=':memory:'){
 const db=new DatabaseSync(path);
 db.exec('CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY,name TEXT NOT NULL,team TEXT NOT NULL,position TEXT NOT NULL,season TEXT NOT NULL,ppg REAL NOT NULL,rpg REAL NOT NULL,apg REAL NOT NULL,spg REAL NOT NULL,bpg REAL NOT NULL); CREATE INDEX IF NOT EXISTS players_season_team ON players(season,team); CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);');
 return db;
}
export function importPlayers(db,rows,source){
 if(!Array.isArray(rows)||!rows.length)throw new Error('Expected a nonempty JSON array');
 if(typeof source!=='string'||!source.trim()||source.length>500)throw new Error('Data source description required');
 const items=rows.map(normalizePlayer);
 if(new Set(items.map(x=>x.id)).size!==items.length)throw new Error('Duplicate player IDs');
 db.exec('BEGIN');
 try{
  db.exec('DELETE FROM players');
  const insert=db.prepare('INSERT INTO players VALUES (?,?,?,?,?,?,?,?,?,?)');
  for(const p of items) insert.run(p.id,p.name,p.team,p.position,p.season,p.ppg,p.rpg,p.apg,p.spg,p.bpg);
  db.prepare("INSERT OR REPLACE INTO metadata VALUES ('source',?)").run(source);
  db.exec('COMMIT');return items.length;
 }catch(e){db.exec('ROLLBACK');throw e}
}
export function seedIfEmpty(db){
 if(db.prepare('SELECT COUNT(*) n FROM players').get().n===0) importPlayers(db,JSON.parse(readFileSync(new URL('./data/demo.json',import.meta.url),'utf8')),'Fictional demo data — not NBA statistics');
}
export function getMeta(db){
 return {source:db.prepare("SELECT value FROM metadata WHERE key='source'").get()?.value??'Unknown source',total:db.prepare('SELECT COUNT(*) n FROM players').get().n,seasons:db.prepare('SELECT DISTINCT season FROM players ORDER BY season DESC').all().map(x=>x.season),teams:db.prepare('SELECT DISTINCT team FROM players ORDER BY team').all().map(x=>x.team),positions:db.prepare('SELECT DISTINCT position FROM players ORDER BY position').all().map(x=>x.position)};
}
export function queryPlayers(db,params=new URLSearchParams()){
 const q=params.get('q')?.trim()??'',team=params.get('team')??'',season=params.get('season')??'',position=params.get('position')??'',sort=params.get('sort')??'ppg',order=params.get('order')??'desc';
 const limit=Number(params.get('limit')??100);
 if(!Number.isInteger(limit)||limit<1||limit>100||q.length>120||![...statKeys,'name'].includes(sort)||!['asc','desc'].includes(order))throw new Error('Invalid query parameter');
 const conditions=[],values=[];
 if(q){conditions.push("instr(lower(name),lower(?))>0");values.push(q)}
 for(const [key,value] of [['team',team],['season',season],['position',position]]) if(value){conditions.push(key+'=?');values.push(value)}
 const where=conditions.length?' WHERE '+conditions.join(' AND '):'';
 const random=params.get('random')==='true';
 return db.prepare('SELECT * FROM players'+where+' ORDER BY '+(random?'random()':sort+' '+order+', id ASC')+' LIMIT ?').all(...values,limit);
}
