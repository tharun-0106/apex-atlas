# Apex Atlas

**Every Formula 1 circuit, mapped corner by corner.**

**Live site:** https://apex-atlas.onrender.com

A dark, neon-lit Formula 1 explorer with circuit maps drawn from real recorded laps. Browse every track raced
since 2017, follow each championship race by race, and look up any driver.

## Features

### Home
A live countdown to the next Grand Prix, with its circuit lapping on screen. Below it are the championship
leaders, the latest podium, and shortcuts to the tracks and standings.

### Tracks
All 33 circuits raced since 2017. Choose one and it expands into a full-screen black view, edged in its own
neon colours.

- Hover or tap a numbered corner to light up that part of the track.
- See whether it turns left or right, how sharp it is, and how far it is from the start line.
- Check the circuit's length, direction and longest straight.
- Look back at past winners and records.

Corner details are available for 30 of the circuits. The other three show the track outline.

### Standings
Points progression charts for drivers and constructors, including sprint points, with full tables for each
season.

### Calendar
Every round of the season with its circuit, podium and sprint weekends marked.

### Drivers
The season's grid, plus a profile for each driver with career totals, season-by-season results and a chart of
starting place against finishing place. Totals cover 2017 onwards.

## Controls

| Action | How |
|--------|-----|
| Step through corners | ← and → in the track view |
| Close the track view | Esc |
| Return to the top | The arrow button at the bottom right |
| Go home | Click the logo |

## Tech stack

- **Front end:** React, TypeScript, Vite, Tailwind CSS, Framer Motion and React Router. The track maps and charts
  are hand-built SVG.
- **Back end:** Python, FastAPI, SQLAlchemy, Alembic and PostgreSQL.

## How it works

1. Results come from the Jolpica F1 API. Finished seasons are saved in the project, so only the current one is
   fetched on each build.
2. Each lap trace is turned into a smooth track map, and its corners are measured from the shape itself.
3. The data is exported as JSON files that the site reads directly, so it can run without a server or database.

A FastAPI and PostgreSQL mode is also included for development.

## Run locally

You need [uv](https://docs.astral.sh/uv/) and Node 18+. No database required.

```bash
cd backend
uv run python -m app.cli export-static   # fetches the current season (about a minute)

cd ../frontend
npm install
npm run dev:static                       # http://localhost:5173
```

## Data sources

- Results and standings: [Jolpica](https://api.jolpi.ca)
- Circuit traces and corners: MultiViewer circuit API
- Track lengths and extra outlines: [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT)

---

An independent fan project, not affiliated with Formula 1, the FIA or any team.
