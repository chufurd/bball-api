/**
 * Jesus Rodriguez's basketball-reference-scrapper, modernized for Full Court.
 * Original approach: Puppeteer -> per-game table DOM -> players.json.
 * Source: https://github.com/chufurd/basketball-reference-scrapper
 */
import {readFile,writeFile,rename,rm,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';

export function seasonInfo(value='2023') {
  const year=Number(value);
  if(!/^\d{4}$/.test(String(value))||!Number.isInteger(year)||year<1974||year>new Date().getUTCFullYear()+1) {
    throw new Error('Provide an NBA season ending year from 1974 through next year, e.g. 2023 for 2022-23');
  }
  return {year,season:(year-1)+'-'+String(year%100).padStart(2,'0'),url:'https://www.basketball-reference.com/leagues/NBA_'+year+'_per_game.html'};
}

// This function is evaluated inside Puppeteer's browser, not in Node.
export function extractPlayerRows(document=globalThis.document) {
  const table=document.querySelector('#per_game_stats, #per_game') ||
    [...document.querySelectorAll('table')].find(t=>t.querySelector('tbody [data-stat="pts_per_g"]') &&
      t.querySelector('tbody [data-stat="ast_per_g"]') && t.querySelector('tbody [data-stat="trb_per_g"]'));
  if(!table)throw new Error('Per-game player table not found; selectors or access may have changed.');
  const cell=(row,...keys)=>{
    for(const key of keys){const node=row.querySelector('[data-stat="'+key+'"]');if(node)return node}
    return null;
  };
  const content=node=>node?.textContent?.trim()||null;
  return [...table.querySelectorAll('tbody tr')].flatMap(row=>{
    const player=cell(row,'player','name_display');
    const name=content(player?.querySelector('a'))||content(player);
    if(!name||name==='Player'||row.classList.contains('thead')||
      (name==='League Average'&&row.classList.contains('norank')))return [];
    const team=cell(row,'team_id','team_name_abbr','team');
    return [{
      name,playerId:player?.getAttribute('data-append-csv')||null,
      ppg:content(cell(row,'pts_per_g')),apg:content(cell(row,'ast_per_g')),
      rpg:content(cell(row,'trb_per_g')),position:content(cell(row,'pos','position')),
      age:content(cell(row,'age')),fgPct:content(cell(row,'fg_pct')),
      teamId:content(team?.querySelector('a'))||content(team),
      stlPerG:content(cell(row,'stl_per_g')),blkPerG:content(cell(row,'blk_per_g'))
    }];
  });
}

export function validateScrapedRows(rows) {
  if(!Array.isArray(rows)||!rows.length)throw new Error('No player rows extracted; no output was written.');
  const seen=new Set();
  for(const [i,row] of rows.entries()){
    if(!row||typeof row.name!=='string'||!row.name.trim()||!row.position||!row.teamId)throw new Error('Incomplete name, team or position at row '+(i+1));
    const key=JSON.stringify([row.playerId||row.name,row.teamId]);
    if(seen.has(key))throw new Error('Duplicate player/team at row '+(i+1)+': '+row.name);
    seen.add(key);
    for(const field of ['ppg','rpg','apg','stlPerG','blkPerG']){
      const value=row[field];
      if(!['number','string'].includes(typeof value)||String(value).trim()===''||!Number.isFinite(Number(value))||Number(value)<0||Number(value)>100)throw new Error('Invalid '+field+' at row '+(i+1)+': '+row.name);
    }
  }
  return rows;
}

export async function writePlayersFile(rows, output='players.json') {
  validateScrapedRows(rows);
  const path=resolve(output),temporary=path+'.'+randomUUID()+'.tmp';
  try {await writeFile(temporary,JSON.stringify(rows,null,2)+'\n',{flag:'wx'});await rename(temporary,path);}
  finally {await rm(temporary,{force:true});}
  return path;
}

export async function scrapePlayerData(year='2023', output='players.json') {
  const info=seasonInfo(year);
  const {default:puppeteer}=await import('puppeteer');
  const browser=await puppeteer.launch();
  try {
    const page=await browser.newPage();
    const response=await page.goto(info.url,{waitUntil:'domcontentloaded',timeout:60000});
    if(!response||!response.ok())throw new Error('Basketball Reference returned HTTP '+(response?.status()??'unknown')+'; stopped without retrying.');
    await page.waitForSelector('table tbody tr [data-stat="pts_per_g"]',{timeout:20000});
    const rows=validateScrapedRows(await page.evaluate(extractPlayerRows));
    if(info.year>=1980&&rows.length<100)throw new Error('Unexpectedly small player table ('+rows.length+' rows); refusing to replace the export.');
    const file=await writePlayersFile(rows,output);
    return {...info,rows,file};
  }finally {await browser.close();}
}

// Offline replay of an authorized, saved per-game page. Same DOM extraction,
// validation, and JSON export as the live Puppeteer flow; scripts are not run.
export async function scrapeSavedHtml(year,output,htmlPath){
  const info=seasonInfo(year);
  if((await stat(htmlPath)).size>10*1024*1024)throw new Error('Saved HTML exceeds 10 MiB limit');
  const {JSDOM}=await import('jsdom');
  const parseHTML = html => new JSDOM(html).window;
  const {document}=parseHTML(await readFile(htmlPath,'utf8'));
  const rows=validateScrapedRows(extractPlayerRows(document));
  if(info.year>=1980&&rows.length<100)throw new Error('Unexpectedly small player table ('+rows.length+' rows); refusing to replace the export.');
  const file=await writePlayersFile(rows,output);
  return {...info,rows,file,offline:true};
}
export function parseScrapeArgs(args){
  const [year='2023',output='players.json',flag,htmlPath,...extra]=args;
  if(extra.length||(flag!==undefined&&(flag!=='--html'||!htmlPath)))throw new Error('Usage: [season-ending-year] [output.json] [--html saved-page.html]');
  return {year,output,htmlPath};
}
export async function main(args=process.argv.slice(2)){
  const {year,output,htmlPath}=parseScrapeArgs(args);
  const result=htmlPath?await scrapeSavedHtml(year,output,htmlPath):await scrapePlayerData(year,output);
  console.log('Exported '+result.rows.length+' player/team records for '+result.season+' to '+result.file);
  console.log('Source: '+result.url+(result.offline?' (saved HTML replay)':''));
  return result;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  main().catch(error=>{console.error(error.message);process.exitCode=1;});
}
