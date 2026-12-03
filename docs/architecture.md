# Architecture

## Backend

```
router (HTTP) → service (read models, sync) → repository / SQLAlchemy → models
                       ↓
                integrations (Jolpica, track geometry)
```

- `core/`: settings from the environment, logging, the engine and sessions. `get_optional_db` yields `None`
  instead of failing, for endpoints that still have something to say without PostgreSQL. A lost database
  connection anywhere becomes a 503 with a readable message.
- `models/`: `Season`, `Circuit`, `Driver`, `Constructor`, `Race`, `Result`, `SprintResult`, `DriverStanding`,
  `ConstructorStanding`.
- `services/sync.py`: fetches a whole season from Jolpica, then writes it in one transaction. Driver,
  constructor and circuit ids are mapped in memory rather than looked up row by row.
- `services/track_layouts.py`: builds `data/track_layouts.json` from MultiViewer lap traces, with bacinger
  outlines as the fallback. It resamples each trace to 1 m, rotates it for display, simplifies it (RDP) and
  smooths it into a Bezier path. Each corner gets its turn direction, heading change, distance from the line
  and gap to the next corner. The API serves this file directly.
- `services/insights.py`: the composed read models the frontend uses (tracks, overview, calendar, points
  progression, season drivers, driver profiles). Plain SQLAlchemy, so tests run them on in-memory SQLite.
- `cli.py`: `sync` and `build-layouts`. Nothing writes through the HTTP API.

### Endpoints (`/api/v1`)

| Endpoint | Needs DB | Purpose |
|----------|----------|---------|
| `GET /health` | no | API and database status |
| `GET /tracks`, `GET /tracks/{ref}` | no (history only) | Circuit maps, corners, records, winners |
| `GET /overview` | yes | Home page: next race, last podium, top of both championships |
| `GET /races/calendar?year=` | yes | Rounds with status, podiums, sprint flags |
| `GET /standings?year=` | yes | Both championships, drivers with their current team |
| `GET /standings/progression?year=` | yes | Cumulative points after each round |
| `GET /drivers/season?year=` | yes | The season's drivers with stats |
| `GET /drivers/{ref}/profile?year=` | yes | Career totals, seasons, race-by-race results |

The older `seasons`, `circuits`, `races`, `standings/drivers|constructors` endpoints remain.

## Frontend

- `components/TrackMap.tsx` draws every map in the app. The track is a neon gradient stroke under a narrower
  black stroke, so only its edges glow. On top are a blurred halo, a lap "runner" (a dash animated along a
  `pathLength=1000` path) and corner markers. A corner's stretch of track is lit by a dash offset to its share
  of the lap.
- `pages/Tracks.tsx` + `TrackDetail.tsx`: `/tracks` and `/tracks/:ref` render the same element, so the grid
  stays mounted and the detail opens over it. The overlay grows from the clicked card's rectangle with an
  animated `clip-path`; direct links fade in instead.
- `components/ProgressionChart.tsx`: a responsive SVG line chart. Teammates are told apart by dashes, end labels
  are nudged apart so they never overlap, and hovering shows a per-round tooltip.
- Data comes through `services/api.ts` and the `useAsync` hook. `useTracks` fetches circuit outlines once per
  page load and shares them across pages.
- The design tokens live in `tailwind.config.js` and `styles/index.css`. The fonts are Unbounded (display),
  Inter Tight (text) and JetBrains Mono (numbers), all self-hosted through `@fontsource`.

## Next

- Qualifying results, to add poles and pole-to-win records.
- Per-corner speed and gear from OpenF1 car data on the lap trace, to colour the lining by speed.
- A live timing view (OpenF1, WebSockets) on top of the same `TrackMap`.
