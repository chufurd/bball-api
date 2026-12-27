# Basketball API — Full Court

A modernization of Jesus Rodriguez's original random-player basketball application. Version 2 lives in `v2/`, while the original frontend remains in Git history and in the original source folders for reference.

## Run the new version

Requires Node.js 22.13+ (built-in SQLite available) and no additional dependencies.

```sh
cd v2
npm test
npm start
```

Open http://localhost:5000. The first run creates a SQLite database populated with **fictional demo data — not real NBA statistics**. The demo allows the app to run without the old hosted backend, cloud database or API credentials.

## Features
- Search/filter player-season stats by player name, team, position and season.
- Sort by points, rebounds, assists, steals or blocks.
- Random sampling of up to ten players, preserving the original feature.
- Select two player records for side-by-side comparison.
- Persistent SQLite data and a validated JSON import command.
- Read-only REST API and OpenAPI schema at /openapi.json.
- Automated database and HTTP tests.

## Import authorized data

Use a dataset you have permission to use and redistribute, with an explicit attribution. For example, format rows as:
```json
[{"id":"example","name":"Example Player","team":"EX","position":"G","season":"2025-26","ppg":20,"rpg":4,"apg":6,"spg":1,"bpg":0.5}]
```

```sh
cd v2
npm run import -- /path/to/players.json "Dataset name, source URL, season, attribution"
```

The command validates the entire dataset and atomically replaces the database; export or back up any data you want to preserve first. The source description is displayed in the UI. Existing data can use `teamId`, `stlPerG`, and `blkPerG` as aliases. Player-season IDs must be unique and all stat values must be finite nonnegative numbers. No remote data requests or scraping are performed by v2.

## API

- GET /api/meta
- GET /api/players?q=...&team=...&position=...&season=...&sort=ppg&order=desc&limit=100
- GET /api/players/random?limit=10
- GET /api/players/{id}
- GET /openapi.json

Set PORT and DB_PATH to customize the server port and database path. For deployment, use persistent disk storage. The dashboard and API use the same origin.

## Status and security

This initial upgrade uses dependency-free JavaScript, Node HTTP and SQLite so it can be run and tested without external services. A React/TypeScript migration, real data integration, end-to-end browser tests and deployment are future improvements. The original hosted frontend is not replaced by a deployment yet.

The old repository tracked a .env file. The modernization removes it from the new revision without copying its contents. If that file contained credentials, rotate them through the relevant provider; removing the file from the current revision does not remove it from Git history. Never place credentials in a public repo or frontend.

AI-assisted modernization; review and understand the implementation before presenting it as a portfolio project.
