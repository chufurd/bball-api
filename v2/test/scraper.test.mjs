import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {seasonInfo,extractPlayerRows,validateScrapedRows,writePlayersFile} from '../scraper.mjs';
import {convertScraperRows} from '../scraper-import.mjs';

// The fixture models the original and updated Basketball Reference DOM
// selectors using invented records, not third-party stats.
function node(textContent,{anchor=false,id=null}={}){
 return {textContent,querySelector:selector=>selector==='a'&&anchor?{textContent}:null,getAttribute:key=>key==='data-append-csv'?id:null};
}
function row(cells,{header=false}={}){
 return {classList:{contains:name=>name==='thead'&&header},querySelector:selector=>cells[selector.match(/data-stat="([^"]+)"/)?.[1]]||null};
}
const stats={pts_per_g:node('21.4'),ast_per_g:node('6.1'),trb_per_g:node('5.2'),stl_per_g:node('1.4'),blk_per_g:node('0.5'),age:node('25'),fg_pct:node('.460')};
const old=row({...stats,player:node('Fixture Guard',{anchor:true,id:'fixture01'}),pos:node('PG'),team_id:node('CHI',{anchor:true})});
const modern=row({...stats,name_display:node('Fixture Forward',{anchor:true,id:'fixture02'}),position:node('PF'),team_name_abbr:node('2TM')});
function documentFor(rows){
 const table={querySelectorAll:()=>rows};
 return {querySelector:()=>table,querySelectorAll:()=>[table]};
}
test('season ending year maps to the real per-game path',()=>{
 assert.equal(seasonInfo('2023').season,'2022-23');assert.equal(seasonInfo('2023').url,'https://www.basketball-reference.com/leagues/NBA_2023_per_game.html');
 assert.throws(()=>seasonInfo('2022-23'));assert.throws(()=>seasonInfo('https://example.com'));
});
test('original and alternate DOM fields pass through scraper into importer',()=>{
 globalThis.document=documentFor([row({}, {header:true}),old,modern]);
 try{
  const rows=validateScrapedRows(extractPlayerRows());
  assert.equal(rows.length,2);assert.equal(rows[0].teamId,'CHI');assert.equal(rows[1].teamId,'2TM');
  assert.equal(rows[0].playerId,'fixture01');assert.equal(rows[1].position,'PF');
  const {players}=convertScraperRows(rows,'2022-23');assert.equal(players[0].ppg,21.4);assert.equal(players[1].spg,1.4);
 }finally{delete globalThis.document}
});
test('missing table, partial rows and duplicate IDs cannot overwrite an export',async()=>{
 globalThis.document={querySelector:()=>null,querySelectorAll:()=>[]};
 try{assert.throws(()=>extractPlayerRows(),/not found/)}finally{delete globalThis.document}
 globalThis.document=documentFor([old]);let rows;
 try{rows=extractPlayerRows()}finally{delete globalThis.document}
 const dir=mkdtempSync(join(tmpdir(),'fullcourt-export-'));
 try{
  const file=join(dir,'players.json');
  await writePlayersFile(rows,file);
  await assert.rejects(writePlayersFile([{...rows[0],ppg:''}],file),/Invalid ppg/);
  await assert.rejects(writePlayersFile([rows[0],rows[0]],file),/Duplicate/);
  assert.deepEqual(JSON.parse(readFileSync(file,'utf8')),rows);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('source player IDs disambiguate identical names',()=>{
 globalThis.document=documentFor([old]);
 try{
  const [p]=extractPlayerRows();
  const {players}=convertScraperRows([p,{...p,playerId:'fixture99'}],'2022-23');
  assert.notEqual(players[0].id,players[1].id);
 }finally{delete globalThis.document}
});
test('saved HTML parser handles current table fields and league average summary',async()=>{
 const {JSDOM}=await import('jsdom');
  const parseHTML = html => new JSDOM(html).window;
 const {document}=parseHTML('<table id="per_game_stats"><tbody><tr><td data-stat="name_display" data-append-csv="fixture01"><a>Fixture Guard</a></td><td data-stat="team_name_abbr">CHI</td><td data-stat="pos">PG</td><td data-stat="pts_per_g">21.4</td><td data-stat="trb_per_g">5.2</td><td data-stat="ast_per_g">6.1</td><td data-stat="stl_per_g">1.4</td><td data-stat="blk_per_g">0.5</td></tr><tr class="norank"><td data-stat="name_display">League Average</td></tr></tbody></table>');
 const rows=validateScrapedRows(extractPlayerRows(document));
 assert.equal(rows.length,1);assert.equal(rows[0].name,'Fixture Guard');assert.equal(rows[0].playerId,'fixture01');
});
