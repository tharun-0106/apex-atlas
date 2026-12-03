"""Export the whole site's data as static JSON, with no database server.

Seasons are loaded into an in-memory SQLite database (finished ones from the
saved snapshots, the current one from Jolpica), then every
read model the frontend uses is written to disk. The frontend, built with
`npm run build:static`, reads these files instead of calling the API, so the
site can be hosted anywhere static (GitHub Pages, Netlify, Vercel...).

Layout of the output directory:

    meta.json                       when and what was exported
    seasons.json                    [2026, 2025, ...]
    overview.json                   home page (latest season)
    tracks.json, tracks/<ref>.json  circuit maps and per-circuit history
    seasons/<year>/{calendar,standings,progression,drivers}.json
    drivers/<ref>.json              profile with the latest season's races
    drivers/<ref>/<year>.json       profile with that season's races
"""
import json
import logging
import shutil
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any

from pydantic import BaseModel
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401 - registers every table on Base.metadata
from app.core.database import Base
from app.models import Driver, Race, Result, Season
from app.services import insights, snapshots
from app.services.sync import SyncService
from app.services.track_layouts import load_track_layouts

logger = logging.getLogger("apex_atlas.services.static_export")


def _dump(value: Any) -> Any:
    if isinstance(value, BaseModel):
        return value.model_dump(mode="json")
    if isinstance(value, list):
        return [_dump(v) for v in value]
    if isinstance(value, dict):
        return {k: _dump(v) for k, v in value.items()}
    return value


class _Writer:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.count = 0

    def __call__(self, rel: str, value: Any) -> None:
        path = self.root / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(_dump(value), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        self.count += 1


async def export_static(out: Path, first_year: int, last_year: int) -> dict[str, Any]:
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    make_session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    for year in range(last_year, first_year - 1, -1):
        with make_session() as db:
            # Failures propagate: a partial export must never replace a good deployment
            service = SyncService(db)
            saved = snapshots.load(year) if year < date.today().year else None
            if saved:
                service.write_season(year, saved)
            else:
                await service.sync_season(year)

    if out.exists():
        shutil.rmtree(out)
    write = _Writer(out)
    with make_session() as db:
        _write_all(db, write)
        seasons = list(db.execute(select(Season.year).order_by(Season.year.desc())).scalars())

    meta = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "seasons": seasons,
        "files": write.count + 1,
    }
    write("meta.json", meta)
    return meta


def _write_all(db: Session, write: _Writer) -> None:
    seasons = list(db.execute(select(Season.year).order_by(Season.year.desc())).scalars())
    if not seasons:
        raise RuntimeError("No season data was synced; refusing to export an empty site")
    write("seasons.json", seasons)
    write("overview.json", insights.overview(db, seasons[0]))

    write("tracks.json", insights.track_summaries(db))
    for ref in load_track_layouts().get("circuits", {}):
        write(f"tracks/{ref}.json", insights.track_detail(db, ref))

    for year in seasons:
        write(f"seasons/{year}/calendar.json", insights.calendar(db, year))
        write(f"seasons/{year}/standings.json", insights.standings(db, year))
        write(f"seasons/{year}/progression.json", insights.progression(db, year))
        write(f"seasons/{year}/drivers.json", insights.season_drivers(db, year))

    raced = db.execute(
        select(Driver.driver_ref, Race.season_year)
        .join(Result, Result.driver_id == Driver.id)
        .join(Race, Result.race_id == Race.id)
        .distinct()
    ).all()
    by_driver: dict[str, set[int]] = {}
    for ref, year in raced:
        by_driver.setdefault(ref, set()).add(year)
    for ref, years in by_driver.items():
        write(f"drivers/{ref}.json", insights.driver_profile(db, ref))
        for year in years:
            write(f"drivers/{ref}/{year}.json", insights.driver_profile(db, ref, year))
