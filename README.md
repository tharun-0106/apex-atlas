# Apex Atlas

**Every Formula 1 circuit, mapped corner by corner.**

A black, neon-lined Formula 1 explorer. Circuit maps come from real lap traces, not hand-drawn shapes. Every
corner is numbered, measured and classified. The championship, calendar and drivers sit around the maps.

| Page | What it does |
|------|--------------|
| **Home** | The next race with a live countdown and its circuit lapping on screen. Also the championship order, the last podium, and links into Tracks and Standings. |
| **Tracks** | All 33 circuits raced since 2017. Opening one grows a full-screen black view out of its card. Hover a corner to light up that stretch of track and see its direction, how far the track turns, its distance from the line, gaps to the corners either side, and whether it is part of a chicane. Use ← → to step through the corners. Also shows race winners and records for that circuit. |
| **Standings** | Points progression for drivers and constructors (Grand Prix + sprint), with hover focus, plus the full tables. |
| **Calendar** | Every round with its circuit outline, podium, sprint flag and a countdown to the next race. |
| **Drivers** | The season's grid, and a profile for each driver: totals, season-by-season results, and a grid-to-finish chart for every race. |

## Stack

| Layer    | Tech |
|----------|------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, React Router. Charts and maps are hand-built SVG. |
| Backend  | Python 3.11+, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, HTTPX |
| Database | PostgreSQL 16 |

## Run locally

Prerequisites: [uv](https://docs.astral.sh/uv/), Node 18+, Docker (for PostgreSQL) or a local PostgreSQL.

```bash
# 1. Database
docker compose up -d db

# 2. Backend  (http://localhost:8000, docs at /docs)
cd backend
uv sync
cp .env.example .env                       # Windows PowerShell: copy .env.example .env
uv run alembic upgrade head
uv run python -m app.cli sync --from 2017  # every season 2017 to now; takes a few minutes
uv run uvicorn app.main:app --reload

# 3. Frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` to the backend. **Circuit maps work without the database.** Everything else
needs a synced season. Without one, the pages say so and explain how to fix it.

### Management commands

```bash
uv run python -m app.cli sync --year 2026          # one season
uv run python -m app.cli sync --from 2017 --to 2026  # a range (latest first)
uv run python -m app.cli build-layouts             # refetch circuit geometry into app/data/track_layouts.json
```

Each season syncs in one transaction. If a fetch or write fails, that season is rolled back instead of left
half-written. The Jolpica client retries with back-off when it is rate-limited. Syncing is CLI-only: the API is
read-only and has no write endpoints.

## Deploy without a database

The site doesn't need a server or a database in production. `export-static` syncs every season into a
throwaway in-memory SQLite database and writes each page's data as a JSON file (about 3 MB in all). The
frontend's static build reads those files instead of calling the API.

```bash
cd backend  && uv run python -m app.cli export-static   # writes frontend/public/data
cd frontend && npm run build:static                      # dist/ is the whole site, ready to host anywhere
```

On a static host (Render, Netlify, Vercel, Cloudflare Pages), use the same two commands. Set the build output to
`frontend/dist` and add a rewrite from every path to `/index.html`.

The FastAPI and PostgreSQL setup above is still how you run it with a live API. You only need it for local
development or to serve the data to other apps.

## Tests

```bash
cd backend && uv run pytest     # geometry, read models (in-memory SQLite) and API; Postgres tests skip if it's down
cd frontend && npm run build    # type-checks and builds
```

## Where the data comes from

- **Results, standings, calendar:** [Jolpica](https://api.jolpi.ca) (Ergast-compatible), synced into PostgreSQL.
  The points progression is computed from race and sprint results; for 2024–2026 it matches the official
  standings exactly.
- **Circuit geometry:** the MultiViewer circuit API, which publishes the lap traces, corner positions and map
  rotation that F1 live timing and FastF1 use. `build-layouts` rotates and normalises each trace into an SVG path.
  It then works out each corner from the geometry itself: left or right, how much the heading changes, and the
  distances to the line and to the neighbouring corners.
- **Official lengths, and outlines where MultiViewer has none** (Madring, Sepang):
  [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT). Those two circuits show an outline
  without corner data.

Nothing statistical is hardcoded. `app/data/circuit_sources.py` only maps circuit ids between the sources.

Apex Atlas is an independent fan project and is not affiliated with Formula 1.
