# Full Court — Basketball API v2.1

A player analytics dashboard and read-only REST API modernized from Jesus Rodriguez's original basketball application. The original source and its Git history remain available.

**[Live Demo — Full Court](https://full-court-basketball-jesus.amberbookmark4096.chatgpt.site)**

Try the public, read-only dashboard with 679 player/team-stint records from the 2022–23 season. Basketball Reference is the attributed data source; data is displayed with permission. The demo is a historical snapshot, not a live feed. Raw downloaded files are not committed here.

## Run locally

Requires Node.js with built-in SQLite. Node 24.15+ in the 24.x LTS line is recommended; the supported versions are 22.22.2+ in the 22.x line, 24.15+ in the 24.x line, or 26+. The server uses Node's built-in HTTP and SQLite modules; Puppeteer and jsdom are used by the scraper.

```sh
git clone https://github.com/chufurd/bball-api.git
cd bball-api
npm run setup
npm test
npm start
```

Open http://localhost:5000. On first run, SQLite is initialized with **fictional demo data, not NBA statistics**. Live data is collected only when explicitly running the scraper.

## What it does

- Filter player-season records by name, team, position and season, rank by per-game statistics, and paginate results.
- Explore scoring, rebounding and assist leaders.
- Select two records for head-to-head comparison, or randomly sample matching players.
- Export the visible page to CSV.
- Use the interactive API explorer to make real HTTP requests, inspect JSON and response status, and copy a request URL.
- Use the included OpenAPI description and validated dataset import.

## API

The API is read-only and returns JSON. Try the following endpoints in a browser or HTTP client.

| Method | Path | Description |
| --- | --- | --- |
| GET | /api/meta | Data source, count and available filters |
| GET | /api/health | Service version and storage mode |
| GET | /api/players | Filter, rank and page records |
| GET | /api/players/random | Random sample of matching records |
| GET | /api/players/{id} | Retrieve a player-season record |
| GET | /openapi.json | OpenAPI 3.1 specification |

Example: `/api/players?team=CHI&sort=ppg&order=desc&limit=5&offset=0`

Search responses have `players`, `total`, `limit`, and `offset` fields. Limit is 1–100; offsets are nonnegative integers. Sort keys are name, ppg, rpg, apg, spg, and bpg. Random queries default to 10, allow filters, and do not support nonzero offsets. The app uses 5 for a random lineup.

## Import authorized data

Import only data you have permission to use and redistribute with attribution. Use a JSON array of player-season rows:

```json
[{"id":"example","name":"Example Player","team":"EX","position":"G","season":"2025-26","ppg":20,"rpg":4,"apg":6,"spg":1,"bpg":0.5}]
```

```sh
cd v2
npm run import -- /path/to/players.json "Dataset name, source URL, season, attribution"
```

The import validates the whole dataset and atomically replaces the existing data. Back up any data you want to retain first. Unique IDs and finite, nonnegative per-game stat fields are required. Aliases teamId, stlPerG and blkPerG are accepted. A source description is required and shown in the dashboard.

### Scrape and import with the original Puppeteer scraper

The [original basketball-reference-scrapper](https://github.com/chufurd/basketball-reference-scrapper) is integrated into Full Court. With permission from Basketball Reference, run:

```sh
cd v2
npm ci
npx puppeteer browsers install chrome
npm run scrape:import -- 2023
npm start
```

The season argument is the ending year: 2023 refers to 2022–23. The command visits the original per-game page once using Puppeteer, extracts player and team-stint records by the table's data-stat fields, validates the export, saves `players.json`, and atomically replaces the SQLite dataset with attributed records. No data is scraped at server startup. The prior database is left intact on a failed scrape/import.

If you already saved an authorized HTML page, the same extractor can replay it offline:

```sh
npm run scrape:import -- 2023 players.json --html /path/to/saved-page.html
```

This mode parses the saved HTML with jsdom and does not open a browser or make a network request. The actual 2022–23 per-game HTML was successfully replayed and yielded 679 player/team-stint records. Chrome could not launch in the development sandbox, so live Puppeteer navigation was not verified here. The real export is not committed to GitHub; the authorized read-only snapshot is available through the public demo.

Teams such as 2TM are combined multi-team season totals. The corresponding team stints are separate rows. Rankings are based on all imported records, not official NBA qualified leader rules. Only data you are authorized to access and redistribute should be shared.

### Import an existing scraper export

Full Court also accepts the `players.json` export from Jesus's [basketball-reference-scrapper](https://github.com/chufurd/basketball-reference-scrapper) project. Its original Puppeteer script targets the 2022–23 per-game table. If you have an existing export that you are authorized to use:

```sh
cd v2
npm run import:scraper -- /path/to/players.json 2022-23 "Dataset source and attribution"
npm start
```

Open http://localhost:5000. Use the season that matches your export.

The adapter maps `teamId` to `team`, `stlPerG` to `spg`, and `blkPerG` to `bpg`; converts numeric strings; provides a deterministic internal player-season/team ID; and skips only completely blank scraped table-header rows. Age and field-goal percentage are not part of the current dashboard schema. Team stints are separate records; missing teams/stats and duplicate records are reported rather than guessed. A successful import replaces the existing dataset atomically, so back it up first.

The import command itself reads a local file only. It does not run Puppeteer, access Basketball-Reference, or upload the export. The modern scraper supports the original field names as well as the current table's name_display and team_name_abbr fields. Check [Sports Reference's data use policy](https://www.sports-reference.com/data_use.html) and secure the necessary permission before using scraped data in a website or redistributing it. The public hosted demo is a read-only 2022–23 snapshot and does not accept imports. The default local seed remains fictional.

## Architecture and deployment

The supported server, scraper, UI and tests live in `v2/`. The older React application in `src/` and compiled `build/` are retained for historical reference.

- `server.mjs`: dependency-free Node HTTP server.
- `db.mjs`: SQLite schema, parameterized queries, atomic import and metadata.
- `query.mjs` and `api.mjs`: shared validation and HTTP routing.
- `scraper.mjs`: the original Puppeteer DOM scraper, with local HTML replay, stable keys where available, and validated JSON export.
- `scrape-and-import.mjs`: connects the scraper to SQLite.
- `scraper-import.mjs`: local ETL adapter for the original Puppeteer scraper export.
- `public/`: responsive browser UI; no API keys or dependencies.
- `build-demo.mjs`: creates a portable read-only Worker at `dist/server/index.js` with the same API contract and bundled fictional fixtures. The hosted demo uses this in-memory adapter, not the persistent SQLite database. It does not support data import.
- `test/`: database, pagination, validation, HTTP, and generated Worker coverage.

Set PORT and DB_PATH for the local server; deploy it to a Node host with persistent disk to use imported datasets. From `v2/`, run `npm run build:demo` to produce the portable fictional demo. For a private, authorized snapshot only, pass normalized player records and attribution using `npm run build:demo -- --snapshot /path/to/records.json --source "Source attribution"`. Do not commit raw snapshots or publish them without the necessary redistribution rights.

## Security and limitations

The original repository tracked a .env file. The new revision removes it without copying credentials. Rotate any credentials previously exposed in the old repository; removing the file does not remove it from Git history. Basketball Reference is available through the explicit scraper command; no credentials or raw data are committed. This version uses vanilla JavaScript and SQLite rather than a framework rewrite. AI-assisted modernization: review and understand the code before presenting it as a portfolio project.
