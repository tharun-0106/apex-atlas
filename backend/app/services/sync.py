"""Synchronise one season from Jolpica into the database.

Everything is fetched first, then written in a single transaction: a failed
sync leaves the previous data untouched instead of a half-written season.
"""
import logging
from datetime import date, datetime, time
from typing import Any

from sqlalchemy.orm import Session

from app.core.upsert import insert_for
from app.integrations.jolpica import JolpicaClient
from app.models.sprint_result import SprintResult
from app.repositories.circuits import CircuitRepository
from app.repositories.constructors import ConstructorRepository
from app.repositories.drivers import DriverRepository
from app.repositories.races import RaceRepository
from app.repositories.results import ResultRepository
from app.repositories.seasons import SeasonRepository
from app.repositories.standings import StandingsRepository

logger = logging.getLogger("apex_atlas.services.sync")


def _parse_time(value: str | None) -> time | None:
    if not value:
        return None
    cleaned = value.rstrip("Z")
    for fmt in ("%H:%M:%S", "%H:%M"):
        try:
            return datetime.strptime(cleaned, fmt).time()
        except ValueError:
            continue
    return None


def _parse_date(value: str | None) -> date | None:
    if not value:
        return None
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError:
        return None


def _int(value: Any) -> int | None:
    try:
        return int(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


def _position(item: dict[str, Any], fallback: int) -> int:
    value = item.get("position") or item.get("positionText")
    return int(value) if value and str(value).isdigit() else fallback


class SyncService:
    def __init__(self, db: Session, client: JolpicaClient | None = None) -> None:
        self.db = db
        self.client = client or JolpicaClient()
        self.circuits = CircuitRepository(db)
        self.drivers = DriverRepository(db)
        self.constructors = ConstructorRepository(db)
        self.races = RaceRepository(db)
        self.results = ResultRepository(db)
        self.standings = StandingsRepository(db)
        self.seasons = SeasonRepository(db)

    async def fetch_season_data(self, year: int) -> dict[str, Any] | None:
        """Everything Jolpica has for a season, or None if it has no calendar yet."""
        logger.info("Fetching F1 season %d from Jolpica", year)
        schedule = await self.client.fetch_season_schedule(year)
        if not schedule:
            return None
        return {
            "season": await self.client.fetch_season(year),
            "circuits": await self.client.fetch_circuits(year),
            "drivers": await self.client.fetch_drivers(year),
            "constructors": await self.client.fetch_constructors(year),
            "schedule": schedule,
            "results": await self.client.fetch_race_results(year),
            "sprints": await self.client.fetch_sprint_results(year),
            "driver_standings": await self.client.fetch_driver_standings(year),
            "constructor_standings": await self.client.fetch_constructor_standings(year),
        }

    def write_season(self, year: int, data: dict[str, Any]) -> dict[str, Any]:
        """Store one season in a single transaction."""
        try:
            summary = self._write(year, data)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        logger.info("Synced F1 season %d: %s", year, summary)
        return summary

    async def sync_season(self, year: int) -> dict[str, Any]:
        data = await self.fetch_season_data(year)
        if data is None:
            # An empty season would become the "latest" season and blank the site
            logger.warning("No schedule published for %d yet; nothing written", year)
            return {"year": year, "races": 0, "skipped": True}
        return self.write_season(year, data)

    def _write(self, year: int, data: dict[str, Any]) -> dict[str, Any]:
        self.seasons.upsert(year=year, url=(data["season"] or {}).get("url"))

        circuit_ids: dict[str, int] = {}
        for item in data["circuits"]:
            loc = item.get("Location", {})
            circuit = self.circuits.upsert(
                {
                    "circuit_ref": item["circuitId"],
                    "name": item.get("circuitName", item["circuitId"]),
                    "location": loc.get("locality"),
                    "country": loc.get("country"),
                    "latitude": float(loc["lat"]) if "lat" in loc else None,
                    "longitude": float(loc["long"]) if "long" in loc else None,
                    "url": item.get("url"),
                }
            )
            circuit_ids[circuit.circuit_ref] = circuit.id

        driver_ids: dict[str, int] = {}
        for item in data["drivers"]:
            driver = self.drivers.upsert(
                {
                    "driver_ref": item["driverId"],
                    "code": item.get("code"),
                    "permanent_number": _int(item.get("permanentNumber")),
                    "forename": item.get("givenName", ""),
                    "surname": item.get("familyName", ""),
                    "date_of_birth": _parse_date(item.get("dateOfBirth")),
                    "nationality": item.get("nationality"),
                    "url": item.get("url"),
                }
            )
            driver_ids[driver.driver_ref] = driver.id

        constructor_ids: dict[str, int] = {}
        for item in data["constructors"]:
            constructor = self.constructors.upsert(
                {
                    "constructor_ref": item["constructorId"],
                    "name": item.get("name", item["constructorId"]),
                    "nationality": item.get("nationality"),
                    "url": item.get("url"),
                }
            )
            constructor_ids[constructor.constructor_ref] = constructor.id

        race_ids: dict[int, int] = {}
        for item in data["schedule"]:
            c_ref = item.get("Circuit", {}).get("circuitId")
            race_date = _parse_date(item.get("date"))
            if c_ref not in circuit_ids or race_date is None:
                logger.warning("Skipping %s: unknown circuit %s or no date", item.get("raceName"), c_ref)
                continue
            race = self.races.upsert(
                {
                    "season_year": int(item["season"]),
                    "round": int(item["round"]),
                    "circuit_id": circuit_ids[c_ref],
                    "name": item.get("raceName", f"Round {item['round']}"),
                    "date": race_date,
                    "time": _parse_time(item.get("time")),
                    "url": item.get("url"),
                }
            )
            race_ids[race.round] = race.id

        def ids_for(entry: dict[str, Any]) -> tuple[int, int] | None:
            d = driver_ids.get(entry.get("Driver", {}).get("driverId"))
            c = constructor_ids.get(entry.get("Constructor", {}).get("constructorId"))
            return (d, c) if d and c else None

        results = 0
        for race_item in data["results"]:
            race_id = race_ids.get(int(race_item["round"]))
            if not race_id:
                continue
            for res in race_item.get("Results", []):
                pair = ids_for(res)
                if not pair:
                    continue
                time_info = res.get("Time", {})
                fastest = res.get("FastestLap", {})
                self.results.upsert(
                    {
                        "race_id": race_id,
                        "driver_id": pair[0],
                        "constructor_id": pair[1],
                        "number": _int(res.get("number")),
                        "grid": _int(res.get("grid")),
                        "position": _int(res.get("position")),  # classification order; positionText says R/D/W
                        "position_text": res.get("positionText"),
                        "points": float(res.get("points", 0.0)),
                        "laps": _int(res.get("laps")) or 0,
                        "status": res.get("status"),
                        "time_text": time_info.get("time"),
                        "time_millis": _int(time_info.get("millis")),
                        "fastest_lap_rank": _int(fastest.get("rank")),
                        "fastest_lap_time": fastest.get("Time", {}).get("time"),
                    }
                )
                results += 1

        sprints = 0
        for race_item in data["sprints"]:
            race_id = race_ids.get(int(race_item["round"]))
            if not race_id:
                continue
            for res in race_item.get("SprintResults", []):
                pair = ids_for(res)
                if not pair:
                    continue
                row = {
                    "race_id": race_id,
                    "driver_id": pair[0],
                    "constructor_id": pair[1],
                    "grid": _int(res.get("grid")),
                    "position": _int(res.get("position")),  # classification order; positionText says R/D/W
                    "position_text": res.get("positionText"),
                    "points": float(res.get("points", 0.0)),
                    "laps": _int(res.get("laps")) or 0,
                    "status": res.get("status"),
                }
                stmt = insert_for(self.db, SprintResult).values(**row)
                self.db.execute(
                    stmt.on_conflict_do_update(
                        index_elements=["race_id", "driver_id"],
                        set_={k: getattr(stmt.excluded, k) for k in row if k not in ("race_id", "driver_id")},
                    )
                )
                sprints += 1

        driver_standings = 0
        for idx, item in enumerate(data["driver_standings"]):
            driver_id = driver_ids.get(item.get("Driver", {}).get("driverId"))
            if not driver_id:
                continue
            pos = _position(item, idx + 1)
            self.standings.upsert_driver_standing(
                {
                    "season_year": year,
                    "driver_id": driver_id,
                    "round": 0,
                    "points": float(item.get("points", 0.0)),
                    "position": pos,
                    "position_text": item.get("positionText", str(pos)),
                    "wins": _int(item.get("wins")) or 0,
                }
            )
            driver_standings += 1

        constructor_standings = 0
        for idx, item in enumerate(data["constructor_standings"]):
            constructor_id = constructor_ids.get(item.get("Constructor", {}).get("constructorId"))
            if not constructor_id:
                continue
            pos = _position(item, idx + 1)
            self.standings.upsert_constructor_standing(
                {
                    "season_year": year,
                    "constructor_id": constructor_id,
                    "round": 0,
                    "points": float(item.get("points", 0.0)),
                    "position": pos,
                    "position_text": item.get("positionText", str(pos)),
                    "wins": _int(item.get("wins")) or 0,
                }
            )
            constructor_standings += 1

        return {
            "year": year,
            "circuits": len(circuit_ids),
            "drivers": len(driver_ids),
            "constructors": len(constructor_ids),
            "races": len(race_ids),
            "results": results,
            "sprint_results": sprints,
            "driver_standings": driver_standings,
            "constructor_standings": constructor_standings,
        }
