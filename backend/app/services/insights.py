"""Composed read models for the frontend: tracks, overview, calendar,
points progression and driver profiles. All numbers come from synced data."""
import logging
from collections import defaultdict
from datetime import date
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models import (
    Circuit,
    Constructor,
    ConstructorStanding,
    Driver,
    DriverStanding,
    Race,
    Result,
    Season,
    SprintResult,
)
from app.schemas.insights import (
    CalendarRace,
    DriverProfile,
    DriverRaceLine,
    DriverRef,
    DriverSeasonLine,
    Overview,
    PodiumEntry,
    Progression,
    ProgressionRound,
    ProgressionSeries,
    SeasonDriver,
    StandingRow,
    TeamRef,
    TrackDetail,
    TrackRace,
    TrackRecord,
    TrackSummary,
)
from app.services.track_layouts import load_track_layouts

logger = logging.getLogger("apex_atlas.services.insights")


# ----------------------------------------------------------------- helpers --

def driver_ref(d: Driver) -> DriverRef:
    return DriverRef(
        driver_ref=d.driver_ref,
        code=d.code,
        forename=d.forename,
        surname=d.surname,
        permanent_number=d.permanent_number,
        nationality=d.nationality,
    )


def team_ref(c: Constructor) -> TeamRef:
    # "Haas F1 Team" -> "Haas": the suffix is noise next to every other team name
    return TeamRef(constructor_ref=c.constructor_ref, name=c.name.removesuffix(" F1 Team"))


def lap_time_ms(text: str | None) -> int | None:
    if not text:
        return None
    try:
        minutes, _, rest = text.rpartition(":")
        return round((int(minutes or 0) * 60 + float(rest)) * 1000)
    except ValueError:
        return None


def latest_season(db: Session) -> int | None:
    return db.execute(select(func.max(Season.year))).scalar()


def _podiums(db: Session, race_ids: list[int], top: int = 3) -> dict[int, list[PodiumEntry]]:
    if not race_ids:
        return {}
    rows = db.execute(
        select(Result, Driver, Constructor)
        .join(Driver, Result.driver_id == Driver.id)
        .join(Constructor, Result.constructor_id == Constructor.id)
        .where(Result.race_id.in_(race_ids), Result.position <= top)
        .order_by(Result.race_id, Result.position)
    ).all()
    out: dict[int, list[PodiumEntry]] = defaultdict(list)
    for res, drv, con in rows:
        out[res.race_id].append(
            PodiumEntry(
                position=res.position,
                driver=driver_ref(drv),
                team=team_ref(con),
                time_text=res.time_text,
                points=res.points,
            )
        )
    return out


def _sprint_race_ids(db: Session, race_ids: list[int]) -> set[int]:
    if not race_ids:
        return set()
    return set(db.execute(select(SprintResult.race_id).where(SprintResult.race_id.in_(race_ids)).distinct()).scalars())


def _latest_teams(db: Session, year: int) -> dict[int, Constructor]:
    """Each driver's team at their most recent race of the season."""
    rows = db.execute(
        select(Result.driver_id, Constructor)
        .join(Race, Result.race_id == Race.id)
        .join(Constructor, Result.constructor_id == Constructor.id)
        .where(Race.season_year == year)
        .order_by(Race.date, Race.round)
    ).all()
    return {driver_id: con for driver_id, con in rows}


# ---------------------------------------------------------------- calendar --

def calendar(db: Session, year: int) -> list[CalendarRace]:
    races = db.execute(
        select(Race, Circuit).join(Circuit, Race.circuit_id == Circuit.id).where(Race.season_year == year).order_by(Race.round)
    ).all()
    ids = [r.id for r, _ in races]
    podiums = _podiums(db, ids)
    sprints = _sprint_race_ids(db, ids)
    today = date.today()
    next_id = next((r.id for r, _ in races if r.date >= today and r.id not in podiums), None)

    out = []
    for race, circuit in races:
        if race.id in podiums or race.date < today:
            status = "completed"
        elif race.id == next_id:
            status = "next"
        else:
            status = "upcoming"
        out.append(
            CalendarRace(
                race_id=race.id,
                season_year=race.season_year,
                round=race.round,
                name=race.name,
                date=race.date,
                time=race.time,
                circuit_ref=circuit.circuit_ref,
                circuit_name=circuit.name,
                locality=circuit.location,
                country=circuit.country,
                status=status,
                has_sprint=race.id in sprints,
                podium=podiums.get(race.id, []),
            )
        )
    return out


# ---------------------------------------------------------------- overview --

def _driver_rows(db: Session, year: int, limit: int) -> list[StandingRow]:
    teams = _latest_teams(db, year)
    rows = db.execute(
        select(DriverStanding, Driver)
        .join(Driver, DriverStanding.driver_id == Driver.id)
        .where(DriverStanding.season_year == year, DriverStanding.round == 0)
        .order_by(DriverStanding.position)
        .limit(limit)
    ).all()
    return [
        StandingRow(
            position=st.position,
            points=st.points,
            wins=st.wins,
            driver=driver_ref(drv),
            team=team_ref(teams[drv.id]) if drv.id in teams else TeamRef(constructor_ref="unknown", name="—"),
        )
        for st, drv in rows
    ]


def _constructor_rows(db: Session, year: int, limit: int) -> list[StandingRow]:
    rows = db.execute(
        select(ConstructorStanding, Constructor)
        .join(Constructor, ConstructorStanding.constructor_id == Constructor.id)
        .where(ConstructorStanding.season_year == year, ConstructorStanding.round == 0)
        .order_by(ConstructorStanding.position)
        .limit(limit)
    ).all()
    return [StandingRow(position=st.position, points=st.points, wins=st.wins, team=team_ref(con)) for st, con in rows]


def overview(db: Session, year: int | None = None) -> Overview | None:
    year = year or latest_season(db)
    if not year:
        return None
    races = calendar(db, year)
    completed = [r for r in races if r.podium]
    return Overview(
        season_year=year,
        total_races=len(races),
        completed_races=len(completed),
        next_race=next((r for r in races if r.status == "next"), None),
        last_race=completed[-1] if completed else None,
        drivers=_driver_rows(db, year, 10),
        constructors=_constructor_rows(db, year, 10),
    )


def standings(db: Session, year: int) -> dict[str, list[StandingRow]]:
    return {"drivers": _driver_rows(db, year, 100), "constructors": _constructor_rows(db, year, 50)}


# ------------------------------------------------------------- progression --

def progression(db: Session, year: int) -> Progression:
    races = db.execute(
        select(Race, Circuit.circuit_ref).join(Circuit, Race.circuit_id == Circuit.id).where(Race.season_year == year).order_by(Race.round)
    ).all()
    race_round = {r.id: r.round for r, _ in races}
    ids = list(race_round)

    scored: list[tuple[int, int, int, float]] = []  # round, driver_id, constructor_id, points
    for model in (Result, SprintResult) if ids else ():
        rows = db.execute(
            select(model.race_id, model.driver_id, model.constructor_id, model.points).where(model.race_id.in_(ids))
        ).all()
        scored.extend((race_round[race_id], d_id, c_id, pts) for race_id, d_id, c_id, pts in rows)

    done_ids = (
        set(db.execute(select(Result.race_id).where(Result.race_id.in_(ids)).distinct()).scalars()) if ids else set()
    )
    done_rounds = sorted(race_round[i] for i in done_ids)
    sprints = _sprint_race_ids(db, ids)
    rounds = [
        ProgressionRound(round=r.round, name=r.name, circuit_ref=ref, has_sprint=r.id in sprints)
        for r, ref in races
        if r.round in done_rounds
    ]
    index = {rnd: i for i, rnd in enumerate(done_rounds)}

    d_pts: dict[int, list[float]] = defaultdict(lambda: [0.0] * len(done_rounds))
    c_pts: dict[int, list[float]] = defaultdict(lambda: [0.0] * len(done_rounds))
    for rnd, d_id, c_id, pts in scored:
        if rnd in index:
            d_pts[d_id][index[rnd]] += pts
            c_pts[c_id][index[rnd]] += pts

    def cumulative(values: list[float]) -> list[float]:
        total, out = 0.0, []
        for v in values:
            total += v
            out.append(round(total, 1))
        return out

    teams = _latest_teams(db, year)
    drivers = {d.id: d for d in db.execute(select(Driver).where(Driver.id.in_(list(d_pts) or [0]))).scalars()}
    cons = {c.id: c for c in db.execute(select(Constructor).where(Constructor.id.in_(list(c_pts) or [0]))).scalars()}

    driver_series = [
        ProgressionSeries(
            key=drivers[d_id].driver_ref,
            label=f"{drivers[d_id].forename} {drivers[d_id].surname}",
            code=drivers[d_id].code,
            team=team_ref(teams[d_id]) if d_id in teams else TeamRef(constructor_ref="unknown", name="—"),
            points=cumulative(values),
        )
        for d_id, values in d_pts.items()
    ]
    team_series = [
        ProgressionSeries(key=cons[c_id].constructor_ref, label=cons[c_id].name, team=team_ref(cons[c_id]), points=cumulative(values))
        for c_id, values in c_pts.items()
    ]
    driver_series.sort(key=lambda s: -(s.points[-1] if s.points else 0))
    team_series.sort(key=lambda s: -(s.points[-1] if s.points else 0))
    return Progression(season_year=year, rounds=rounds, drivers=driver_series, constructors=team_series)


# ----------------------------------------------------------------- drivers --

def _driver_stats(rows: list[tuple[Result, Race]]) -> dict[str, Any]:
    classified = [res.position for res, _ in rows if res.position and (res.position_text or "").isdigit()]
    return {
        "starts": len(rows),
        "wins": sum(1 for res, _ in rows if res.position == 1),
        "podiums": sum(1 for res, _ in rows if res.position and res.position <= 3),
        "best_finish": min(classified) if classified else None,
        "dnfs": sum(1 for res, _ in rows if not (res.position_text or "").isdigit()),
    }


def season_drivers(db: Session, year: int) -> list[SeasonDriver]:
    rows = db.execute(
        select(Result, Race, Driver)
        .join(Race, Result.race_id == Race.id)
        .join(Driver, Result.driver_id == Driver.id)
        .where(Race.season_year == year)
    ).all()
    by_driver: dict[int, list[tuple[Result, Race]]] = defaultdict(list)
    drivers: dict[int, Driver] = {}
    for res, race, drv in rows:
        by_driver[drv.id].append((res, race))
        drivers[drv.id] = drv

    teams = _latest_teams(db, year)
    standings_rows = {
        st.driver_id: st
        for st in db.execute(
            select(DriverStanding).where(DriverStanding.season_year == year, DriverStanding.round == 0)
        ).scalars()
    }
    sprint_points: dict[int, float] = defaultdict(float)
    for d_id, pts in db.execute(
        select(SprintResult.driver_id, SprintResult.points)
        .join(Race, SprintResult.race_id == Race.id)
        .where(Race.season_year == year)
    ).all():
        sprint_points[d_id] += pts

    out = []
    for d_id, results in by_driver.items():
        stats = _driver_stats(results)
        st = standings_rows.get(d_id)
        out.append(
            SeasonDriver(
                driver=driver_ref(drivers[d_id]),
                team=team_ref(teams[d_id]),
                position=st.position if st else None,
                points=st.points if st else round(sum(r.points for r, _ in results) + sprint_points[d_id], 1),
                wins=stats["wins"],
                podiums=stats["podiums"],
                starts=stats["starts"],
                best_finish=stats["best_finish"],
                dnfs=stats["dnfs"],
            )
        )
    out.sort(key=lambda d: (d.position is None, d.position or 0, -d.points))
    return out


def driver_profile(db: Session, ref: str, year: int | None = None) -> DriverProfile | None:
    drv = db.execute(select(Driver).where(Driver.driver_ref == ref)).scalar_one_or_none()
    if not drv:
        return None

    rows = db.execute(
        select(Result, Race, Constructor, Circuit.circuit_ref)
        .join(Race, Result.race_id == Race.id)
        .join(Constructor, Result.constructor_id == Constructor.id)
        .join(Circuit, Race.circuit_id == Circuit.id)
        .where(Result.driver_id == drv.id)
        .order_by(Race.date, Race.round)
    ).all()
    sprint_by_race = {
        race_id: pts
        for race_id, pts in db.execute(
            select(SprintResult.race_id, SprintResult.points).where(SprintResult.driver_id == drv.id)
        ).all()
    }
    standing_by_year = {
        st.season_year: st
        for st in db.execute(
            select(DriverStanding).where(DriverStanding.driver_id == drv.id, DriverStanding.round == 0)
        ).scalars()
    }

    by_year: dict[int, list[Any]] = defaultdict(list)
    for row in rows:
        by_year[row[1].season_year].append(row)

    seasons = []
    for season_year in sorted(by_year, reverse=True):
        season_rows = by_year[season_year]
        stats = _driver_stats([(r[0], r[1]) for r in season_rows])
        st = standing_by_year.get(season_year)
        computed = sum(r[0].points + sprint_by_race.get(r[1].id, 0.0) for r in season_rows)
        seasons.append(
            DriverSeasonLine(
                season_year=season_year,
                team=team_ref(season_rows[-1][2]),
                position=st.position if st else None,
                points=st.points if st else round(computed, 1),
                wins=stats["wins"],
                podiums=stats["podiums"],
                starts=stats["starts"],
            )
        )

    all_stats = _driver_stats([(r[0], r[1]) for r in rows])
    totals: dict[str, float | int] = {
        "seasons": len(seasons),
        "starts": all_stats["starts"],
        "wins": all_stats["wins"],
        "podiums": all_stats["podiums"],
        "points": round(sum(s.points for s in seasons), 1),
        "best_finish": all_stats["best_finish"] or 0,
        "titles": sum(1 for s in seasons if s.position == 1),
    }

    season_year = year if year in by_year else (max(by_year) if by_year else None)
    races = [
        DriverRaceLine(
            round=race.round,
            race_name=race.name,
            circuit_ref=circuit_ref,
            date=race.date,
            grid=res.grid,
            position=res.position,
            position_text=res.position_text,
            points=res.points,
            sprint_points=sprint_by_race.get(race.id, 0.0),
            status=res.status,
            team=team_ref(con),
        )
        for res, race, con, circuit_ref in by_year.get(season_year, [])
    ] if season_year else []

    return DriverProfile(
        driver=driver_ref(drv),
        date_of_birth=drv.date_of_birth,
        url=drv.url,
        seasons=seasons,
        totals=totals,
        season_year=season_year,
        races=races,
    )


# ------------------------------------------------------------------ tracks --

def _summary(entry: dict[str, Any], seasons: list[int] | None = None) -> dict[str, Any]:
    layout = entry.get("layout") or {}
    return {
        "circuit_ref": entry["circuit_ref"],
        "name": entry["name"],
        "locality": entry.get("locality"),
        "country": entry.get("country"),
        "latitude": entry.get("latitude"),
        "longitude": entry.get("longitude"),
        "seasons": sorted(set(seasons if seasons is not None else entry.get("seasons", []))),
        "first_grand_prix": entry.get("first_grand_prix"),
        "official_length_m": entry.get("official_length_m"),
        "traced_length_m": layout.get("traced_length_m"),
        "corner_count": len(layout.get("corners", [])),
        "direction": layout.get("direction"),
        "width": layout.get("width"),
        "height": layout.get("height"),
        "path": layout.get("path"),
        "source": (entry.get("source") or {}).get("provider"),
    }


def _db_seasons(db: Session | None) -> dict[str, list[int]] | None:
    if db is None:
        return None
    try:
        rows = db.execute(
            select(Circuit.circuit_ref, Race.season_year).join(Race, Race.circuit_id == Circuit.id).distinct()
        ).all()
    except SQLAlchemyError as exc:
        logger.warning("Track seasons unavailable, using layout file: %s", exc)
        db.rollback()
        return None
    out: dict[str, list[int]] = defaultdict(list)
    for ref, year in rows:
        out[ref].append(year)
    return out


def track_summaries(db: Session | None) -> list[TrackSummary]:
    circuits = load_track_layouts().get("circuits", {})
    db_seasons = _db_seasons(db)
    out = []
    for ref, entry in circuits.items():
        seasons = sorted(set(entry.get("seasons", [])) | set((db_seasons or {}).get(ref, [])))
        out.append(TrackSummary(**_summary(entry, seasons)))
    out.sort(key=lambda t: t.name)
    return out


def _track_history(db: Session, ref: str) -> tuple[list[TrackRace], list[TrackRecord]]:
    races = db.execute(
        select(Race).join(Circuit, Race.circuit_id == Circuit.id).where(Circuit.circuit_ref == ref).order_by(Race.date.desc())
    ).scalars().all()
    ids = [r.id for r in races]
    winners = _podiums(db, ids, top=1)

    fastest: dict[int, tuple[Result, Driver, Constructor]] = {}
    for res, drv, con in db.execute(
        select(Result, Driver, Constructor)
        .join(Driver, Result.driver_id == Driver.id)
        .join(Constructor, Result.constructor_id == Constructor.id)
        .where(Result.race_id.in_(ids or [0]), Result.fastest_lap_rank == 1)
    ).all():
        fastest[res.race_id] = (res, drv, con)

    history = []
    for race in races:
        fl = fastest.get(race.id)
        win = winners.get(race.id)
        history.append(
            TrackRace(
                race_id=race.id,
                season_year=race.season_year,
                round=race.round,
                name=race.name,
                date=race.date,
                winner=win[0] if win else None,
                fastest_lap_time=fl[0].fastest_lap_time if fl else None,
                fastest_lap_driver=driver_ref(fl[1]) if fl else None,
            )
        )

    records: list[TrackRecord] = []
    timed = [(lap_time_ms(v[0].fastest_lap_time), race_id, v) for race_id, v in fastest.items()]
    timed = [t for t in timed if t[0]]
    if timed:
        _, race_id, (res, drv, con) = min(timed, key=lambda t: t[0])
        season = next(r.season_year for r in races if r.id == race_id)
        records.append(
            TrackRecord(label="Fastest race lap", value=res.fastest_lap_time or "", driver=driver_ref(drv), team=team_ref(con), season_year=season)
        )

    win_count: dict[str, list[PodiumEntry]] = defaultdict(list)
    team_count: dict[str, list[PodiumEntry]] = defaultdict(list)
    for entries in winners.values():
        win_count[entries[0].driver.driver_ref].append(entries[0])
        team_count[entries[0].team.constructor_ref].append(entries[0])
    def outright(groups: dict[str, list[PodiumEntry]]) -> list[PodiumEntry] | None:
        """The leading group, only if it has 2+ wins and nobody shares the lead."""
        ranked = sorted(groups.values(), key=len, reverse=True)
        if not ranked or len(ranked[0]) < 2 or (len(ranked) > 1 and len(ranked[1]) == len(ranked[0])):
            return None
        return ranked[0]

    if best := outright(win_count):
        records.append(TrackRecord(label="Most wins", value=str(len(best)), driver=best[0].driver, team=best[-1].team))
    if best := outright(team_count):
        records.append(TrackRecord(label="Most team wins", value=str(len(best)), team=best[0].team))

    # Pole-to-win and grid gains need starting grids, which results carry
    gains = db.execute(
        select(Result, Driver, Constructor, Race.season_year)
        .join(Driver, Result.driver_id == Driver.id)
        .join(Constructor, Result.constructor_id == Constructor.id)
        .join(Race, Result.race_id == Race.id)
        .where(Result.race_id.in_(ids or [0]), Result.position == 1, Result.grid > 0)
        .order_by(Result.grid.desc())
        .limit(1)
    ).first()
    if gains and gains[0].grid and gains[0].grid > 1:
        res, drv, con, season = gains
        records.append(
            TrackRecord(label="Win from furthest back", value=f"P{res.grid}", driver=driver_ref(drv), team=team_ref(con), season_year=season)
        )
    return history, records


def track_detail(db: Session | None, ref: str) -> TrackDetail | None:
    data = load_track_layouts()
    entry = data.get("circuits", {}).get(ref)
    if not entry:
        return None
    layout = entry.get("layout") or {}

    history: list[TrackRace] = []
    records: list[TrackRecord] = []
    database = "down"
    if db is not None:
        try:
            history, records = _track_history(db, ref)
            database = "up"
        except SQLAlchemyError as exc:
            logger.warning("Track history unavailable for %s: %s", ref, exc)
            db.rollback()

    seasons = sorted(set(entry.get("seasons", [])) | {r.season_year for r in history})
    provider = (entry.get("source") or {}).get("provider")
    attribution = data.get("attribution", {})
    credits = [attribution[k] for k in (provider, "bacinger/f1-circuits", "Jolpica") if k and k in attribution]
    return TrackDetail(
        **_summary(entry, seasons),
        start=layout.get("start"),
        corners=layout.get("corners", []),
        longest_run=layout.get("longest_run"),
        layout_year=(entry.get("source") or {}).get("layout_year"),
        attribution=list(dict.fromkeys(credits)),
        database=database,
        races=history,
        records=records,
    )
