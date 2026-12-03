"""The saved seasons the static export relies on must stay loadable."""
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

import app.models  # noqa: F401 - registers every table
from app.core.database import Base
from app.services import snapshots
from app.services.sync import SyncService


def test_saved_seasons_load_into_an_empty_database():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    for year in range(2017, 2026):
        data = snapshots.load(year)
        assert data, f"missing snapshot for {year}"
        with Session(engine) as db:
            summary = SyncService(db).write_season(year, data)
        assert summary["races"] >= 17 and summary["results"] >= summary["races"] * 19
