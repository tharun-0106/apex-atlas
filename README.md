# Apex Atlas

**Every Formula 1 circuit, mapped corner by corner.**

Apex Atlas is a dark, neon-lit Formula 1 explorer. Its circuit maps are drawn from real recorded laps, not
traced by hand. Every corner is numbered, measured and classified. Around the maps are the championship, the
race calendar and a profile for every driver since 2017.

Created by **Tharun D**.

---

## What's inside

| Page | What you get |
|------|--------------|
| **Home** | The next Grand Prix with a live countdown and its circuit lapping on screen. Also the latest podium, the top of both championships, and shortcuts to Tracks and Standings. |
| **Tracks** | All 33 circuits raced since 2017. Open one and it expands into a full-screen black view of the track, outlined in neon. |
| **Track detail** | Hover a numbered corner, or step through them with ← →, to see its direction, how sharp it is, its distance from the start line, the gaps to its neighbours and whether it's part of a chicane. Also the circuit's length, direction, longest straight, past winners and records. |
| **Standings** | A points-over-the-season chart for drivers and constructors, with Grand Prix and sprint points, plus the full tables. Hover a line to follow one driver. |
| **Calendar** | Every round with its circuit outline, podium and sprint flag, with a countdown to the next race. |
| **Drivers** | The season's grid. Each driver profile has career totals, season-by-season results and a start-versus-finish chart for every race. |

## How it works

The site runs in one of two modes, and the pages are the same in both:

- **Static (production):** every season's data is saved ahead of time as JSON files, which are served with the
  site. There is no server or database, so it can be hosted for free on any static host.
- **Live (development):** a FastAPI backend serves the same data from PostgreSQL.

```
Jolpica F1 API ──► sync ──► SQLite (in memory) ──► export-static ──► JSON files ──► React site
                        └─► PostgreSQL ──► FastAPI ──────────────────────────────┘ (live mode)
```

## Tech stack

| Layer    | Tech |
|----------|------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, React Router. Maps and charts are hand-built SVG. |
| Backend  | Python 3.11+, FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, HTTPX |
| Data     | PostgreSQL 16 in live mode, static JSON in production |

## Run it locally

Prerequisites: [uv](https://docs.astral.sh/uv/) and Node 18+.

### Quick start: no database

```bash
cd backend
uv run python -m app.cli export-static   # fetches 2017 to now into frontend/public/data (a few minutes)

cd ../frontend
npm install
npm run dev:static                        # http://localhost:5173
```

### Full stack: API and PostgreSQL

This also needs Docker, or a local PostgreSQL.

```bash
docker compose up -d db

cd backend
uv sync
cp .env.example .env                       # Windows PowerShell: copy .env.example .env
uv run alembic upgrade head
uv run python -m app.cli sync --from 2017  # every season from 2017 to now
uv run uvicorn app.main:app --reload       # http://localhost:8000 (API docs at /docs)

cd ../frontend
npm install
npm run dev                                # http://localhost:5173 (proxies /api to the backend)
```

## Deploy on Render

Create a **Static Site** on Render from this repository:

| Setting | Value |
|---------|-------|
| Branch | `main` |
| Build command | `pip install uv && cd backend && uv run python -m app.cli export-static && cd ../frontend && npm ci && npm run build:static` |
| Publish directory | `frontend/dist` |

Then go to **Redirects/Rewrites** and add a rule: source `/*`, destination `/index.html`, action **Rewrite**.
This lets links such as `/tracks/monaco` open directly.

The site needs no database and no environment variables. Each deploy fetches the latest results, so redeploy
after a race weekend to update it. Netlify, Vercel and Cloudflare Pages work the same way.

## Commands

All of these run from `backend/`.

```bash
uv run python -m app.cli export-static               # the whole site's data as JSON (no database)
uv run python -m app.cli sync --year 2026            # one season into PostgreSQL
uv run python -m app.cli sync --from 2017 --to 2026  # a range of seasons
uv run python -m app.cli build-layouts               # refetch circuit geometry into app/data/track_layouts.json
```

Each season is saved in a single step, so a failed sync can't leave half a season behind. Requests to Jolpica
are spaced out and retried when it rate-limits. The API is read-only: data only comes in through these commands.

## Tests

```bash
cd backend  && uv run pytest      # track geometry, read models and API (PostgreSQL tests skip when it's down)
cd frontend && npm run build      # type-check and production build
```

## Project layout

```
backend/
  app/
    cli.py                  sync, build-layouts, export-static
    integrations/           Jolpica client, track geometry sources
    services/               sync, read models (insights), track layouts, static export
    routers/                read-only API under /api/v1
    data/                   generated circuit layouts, circuit id mapping
  alembic/                  database migrations
  tests/
frontend/
  src/
    pages/                  Home, Tracks, TrackDetail, Standings, Calendar, Drivers, DriverProfile
    components/             TrackMap, ProgressionChart, Navbar, Footer, shared UI
    services/api.ts         chooses live API or static JSON
docs/architecture.md        how the pieces fit together
```

## Data sources

- **Results, standings and calendar:** [Jolpica](https://api.jolpi.ca), an Ergast-compatible F1 API. Points
  progression is calculated from race and sprint results; for 2024–2026 it matches the official standings exactly.
- **Circuit geometry:** the MultiViewer circuit API, which publishes the lap traces and corner positions used by
  F1 live timing. Apex Atlas turns each trace into a smooth SVG path. It then works out every corner from the
  geometry itself: left or right, how sharp it is, and how far it is from the line and from its neighbours.
- **Official lengths, and outlines where MultiViewer has none** (Madring, Sepang):
  [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT).

No statistics are hardcoded.

---

Apex Atlas is an independent fan project and is not affiliated with Formula 1, the FIA or any team.
