# Apex Atlas

**Every Formula 1 circuit, mapped corner by corner.**

A dark, neon-lit Formula 1 explorer with circuit maps drawn from real recorded laps.

Created by **Tharun D**.

## Features

- **Home:** next race countdown, latest podium and championship leaders.
- **Tracks:** all 33 circuits raced since 2017, with corner-by-corner details, past winners and records.
- **Standings:** points progression charts and full tables for drivers and constructors.
- **Calendar:** every round with its circuit, podium and sprint flag.
- **Drivers:** career totals and race-by-race results for each driver.

## Tech stack

React, TypeScript, Vite, Tailwind CSS and Framer Motion on the front end. Python, FastAPI, SQLAlchemy and
PostgreSQL on the back end.

## Run locally

You need [uv](https://docs.astral.sh/uv/) and Node 18+. No database required.

```bash
cd backend
uv run python -m app.cli export-static   # fetches the F1 data (takes a few minutes)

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
