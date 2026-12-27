import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {openDb,importPlayers} from './db.mjs';
const [file,source]=process.argv.slice(2);
if(!file||!source){console.error('Usage: npm run import -- file.json "Source attribution"');process.exit(1)}
const db=openDb(process.env.DB_PATH||fileURLToPath(new URL('./data/players.sqlite',import.meta.url)));
try{const count=importPlayers(db,JSON.parse(readFileSync(file,'utf8')),source);console.log('Imported',count,'records')}catch(e){console.error(e.message);process.exitCode=1}finally{db.close()}
