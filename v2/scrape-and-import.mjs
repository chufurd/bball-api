import {fileURLToPath} from 'node:url';
import {scrapePlayerData,scrapeSavedHtml,parseScrapeArgs} from './scraper.mjs';
import {convertScraperRows} from './scraper-import.mjs';
import {openDb,importPlayers} from './db.mjs';
try {
  const {year,output,htmlPath}=parseScrapeArgs(process.argv.slice(2));
  const result=htmlPath?await scrapeSavedHtml(year,output,htmlPath):await scrapePlayerData(year,output);
  const {players}=convertScraperRows(result.rows,result.season);
  const db=openDb(process.env.DB_PATH||fileURLToPath(new URL('./data/players.sqlite',import.meta.url)));
  try {
    const source='Basketball-Reference.com — '+result.season+' NBA per-game data. '+result.url+' ('+(result.offline?'saved HTML; imported ':'retrieved ')+new Date().toISOString().slice(0,10)+')';
    const count=importPlayers(db,players,source);
    console.log('Imported '+count+' records into SQLite. Original JSON: '+result.file);
    console.log('Run npm start and open http://localhost:5000.');
  }finally {db.close();}
}catch(error){console.error(error.message);process.exitCode=1;}
