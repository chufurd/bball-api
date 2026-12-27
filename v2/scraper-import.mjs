/**
 * Adapter for Jesus Rodriguez's original basketball-reference-scrapper index.js.
 * The original script saves an array of player records in players.json.
 * This adapter is offline: it does not call Basketball-Reference or scrape pages.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalizePlayer, openDb, importPlayers } from './db.mjs';

export function convertScraperRows(rows, season) {
  if (typeof season !== 'string' || !/^\d{4}-\d{2}$/.test(season) ||
      (Number(season.slice(0,4))+1)%100 !== Number(season.slice(5))) {
    throw new Error('Season must be consecutive years in YYYY-YY format (e.g. 2022-23)');
  }
  if (!Array.isArray(rows) || !rows.length) throw new Error('Expected a nonempty players.json array');
  const players = [], seen = new Set();
  let skippedHeaders = 0;
  const fields = ['name','ppg','rpg','apg','position','age','fgPct','teamId','stlPerG','blkPerG'];
  for (const [index, row] of rows.entries()) {
    const location = 'Row ' + (index+1);
    if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error(location + ': invalid record');
    // The old scraper selected every tbody tr, including repeated header rows.
    // Skip only rows whose entire expected schema is present and blank.
    if (fields.every(key => Object.hasOwn(row,key) && (row[key] === null ||
      (typeof row[key] === 'string' && !row[key].trim())))) {
      skippedHeaders++;
      continue;
    }
    try {
      // Older exports have no source player ID. Prefer the source's stable key
      // when supplied, otherwise derive an internal name/team/season key.
      const sourceId=typeof row.playerId==='string' ? row.playerId.trim() : '';
      const identity = JSON.stringify([sourceId||row.name?.trim(),row.teamId?.trim(),season]);
      const id = 'scraper-' + createHash('sha256').update(identity).digest('hex').slice(0,24);
      const player = normalizePlayer({
        id,name:row.name,team:row.teamId,position:row.position,season,
        ppg:row.ppg,rpg:row.rpg,apg:row.apg,spg:row.stlPerG,bpg:row.blkPerG
      });
      if (seen.has(id)) throw new Error('Duplicate player/team/season record; resolve duplicates before importing');
      seen.add(id);
      players.push(player);
    } catch(error) { throw new Error(location + ': ' + error.message); }
  }
  if (!players.length) throw new Error('No player records found (check that the scraper exported the expected table)');
  return {players, skippedHeaders};
}

export function importScraperFile(file, season, source, dbPath) {
  // Validate the complete file before opening/replacing the database.
  const {players, skippedHeaders} = convertScraperRows(JSON.parse(readFileSync(file,'utf8')),season);
  if (typeof source !== 'string' || !source.trim() || source.length > 500) throw new Error('Provide source attribution (1–500 characters)');
  const db = openDb(dbPath);
  try {return {count:importPlayers(db,players,source),skippedHeaders};}
  finally {db.close();}
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [file,season,source,...extra] = process.argv.slice(2);
  if (!file || !season || !source || extra.length) {
    console.error('Usage: npm run import:scraper -- /path/to/players.json 2022-23 "Source attribution"');
    process.exitCode = 1;
  } else {
    try {
      const path = process.env.DB_PATH || fileURLToPath(new URL('./data/players.sqlite',import.meta.url));
      const result = importScraperFile(file,season,source,path);
      console.log('Imported '+result.count+' records; skipped '+result.skippedHeaders+' blank header rows.');
    } catch(error) { console.error(error.message);process.exitCode=1; }
  }
}
