# Full Court — Basketball API v2.1

A player analytics dashboard and read-only REST API modernized from Jesus Rodriguez's original basketball application. The original source and its Git history remain available.

## Run locally

Requires Node.js 22.13+ with built-in SQLite. No third-party dependencies.

```sh
cd v2
npm test
npm start
```

Open http://localhost:5000. On first run, SQLite is initialized with **fictional demo data, not NBA statistics**. The app does not scrape or call an external data service.

## What it does

- Filter player-season records by name, team, position and season, rank by per-game statistics, and paginate results.
- Explore scoring, rebounding and assist leaders.
- Select two records for head-to-head comparison, or randomly sample matching players.
- Export the visible page to CSV.
- Use the interactive API explorer to make real HTTP requests, inspect JSON and response status, and copy a request URL.
- Use the included OpenAPI description and validated dataset import.

## API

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

### Import from the original scraper

Full Court also accepts the `players.json` export from Jesus's [basketball-reference-scrapper](https://github.com/chufurd/basketball-reference-scrapper) project. Its original Puppeteer script targets the 2022–23 per-game table. If you have an existing export that you are authorized to use:

```sh
cd v2
npm run import:scraper -- /path/to/players.json 2022-23 "Dataset source and attribution"
npm start
```

Open http://localhost:5000. Use the season that matches your export.

The adapter maps `teamId` to `team`, `stlPerG` to `spg`, and `blkPerG` to `bpg`; converts numeric strings; provides a deterministic internal player-season/team ID; and skips only completely blank scraped table-header rows. Age and field-goal percentage are not part of the current dashboard schema. Team stints are separate records; missing teams/stats and duplicate records are reported rather than guessed. A successful import replaces the existing dataset atomically, so back it up first.

The import command reads a local file only. It does not run Puppeteer, access Basketball-Reference, or upload the export. The original scraper's package does not declare Puppeteer and its 2023 selectors have not been verified against the current website. Check [Sports Reference's data use policy](https://www.sports-reference.com/data_use.html) and secure the necessary permission before using scraped data in a website or redistributing it. The hosted preview remains fictional and intentionally does not accept imports.

## Architecture and deployment

- `server.mjs`: dependency-free Node HTTP server.
- `db.mjs`: SQLite schema, parameterized queries, atomic import and metadata.
- `query.mjs` and `api.mjs`: shared validation and HTTP routing.
- `scraper-import.mjs`: local ETL adapter for the original Puppeteer scraper export.
- `public/`: responsive browser UI; no API keys or dependencies.
- `build-demo.mjs`: creates a portable read-only Worker at `dist/server/index.js` with the same API contract and bundled fictional fixtures. The hosted demo uses this in-memory adapter, not the persistent SQLite database. It does not support data import.
- `test/`: database, pagination, validation, HTTP, and generated Worker coverage.

Set PORT and DB_PATH for the local server; deploy it to a Node host with persistent disk to use imported datasets. Run `npm run build:demo` to produce the portable demo.

## Security and limitations

The original repository tracked a .env file. The new revision removes it without copying credentials. Rotate any credentials previously exposed in the old repository; removing the file does not remove it from Git history. No external stats provider is configured. This version uses vanilla JavaScript and SQLite rather than a framework rewrite. AI-assisted modernization: review and understand the code before presenting it as a portfolio project.
