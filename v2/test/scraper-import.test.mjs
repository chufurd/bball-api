import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {convertScraperRows,importScraperFile} from '../scraper-import.mjs';
import {openDb,getMeta,queryPlayers} from '../db.mjs';

// Entirely fictional test data in the exact field shape of the original scraper.
const row={name:'Test Player',ppg:'19.2',apg:'5.1',rpg:'7.4',position:'F',age:'25',fgPct:'.450',teamId:'CHI',stlPerG:'0.8',blkPerG:'1.2'};
const header=Object.fromEntries(Object.keys(row).map(k=>[k,null]));
test('scraper fields convert to canonical numeric statistics and season',()=>{
 const result=convertScraperRows([header,row],'2022-23');
 assert.equal(result.skippedHeaders,1);
 const p=result.players[0];
 assert.equal(p.name,row.name);assert.equal(p.team,'CHI');assert.equal(p.season,'2022-23');
 assert.deepEqual([p.ppg,p.apg,p.rpg,p.spg,p.bpg],[19.2,5.1,7.4,0.8,1.2]);
 assert.equal(convertScraperRows([row],'2022-23').players[0].id,p.id);
 assert.notEqual(convertScraperRows([row],'2023-24').players[0].id,p.id);
});
test('same player with different team stints receives distinct IDs',()=>{
 const {players}=convertScraperRows([row,{...row,teamId:'NYK'}],'2022-23');
 assert.equal(new Set(players.map(p=>p.id)).size,2);
});
test('malformed rows, missing team or stats, duplicates and wrong season fail explicitly',()=>{
 for(const bad of [[{...row,teamId:null}],[{...row,ppg:'  '}],[{...row,blkPerG:null}],[row,row],[{}],[header]]) {
  assert.throws(()=>convertScraperRows(bad,'2022-23'));
 }
 assert.throws(()=>convertScraperRows([row],'2023'));
 assert.throws(()=>convertScraperRows([row],'2022-24'));
});
test('scraper import updates SQLite metadata and invalid replacement leaves data intact',()=>{
 const temp=mkdtempSync(join(tmpdir(),'fullcourt-scraper-'));
 try {
  const file=join(temp,'players.json'),path=join(temp,'players.sqlite');
  writeFileSync(file,JSON.stringify([header,row]));
  assert.deepEqual(importScraperFile(file,'2022-23','Fictional original-shape fixture',path),{count:1,skippedHeaders:1});
  let db=openDb(path);
  assert.equal(getMeta(db).source,'Fictional original-shape fixture');
  assert.equal(queryPlayers(db,new URLSearchParams('team=CHI'))[0].ppg,19.2);db.close();
  writeFileSync(file,JSON.stringify([{...row,ppg:null}]));
  assert.throws(()=>importScraperFile(file,'2022-23','Invalid fixture',path));
  db=openDb(path);assert.equal(getMeta(db).total,1);assert.equal(getMeta(db).source,'Fictional original-shape fixture');db.close();
 } finally {rmSync(temp,{recursive:true,force:true});}
});
