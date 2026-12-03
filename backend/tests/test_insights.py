"""Read models (calendar, progression, drivers, tracks) against an in-memory database."""
from datetime import date, timedelta

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.database import Base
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
from app.services import insights


@pytest.fixture()
def db():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with Session(engine) as session:
        _seed(session)
        yield session


def _seed(s: Session) -> None:
    today = date.today()
    s.add(Season(year=2025))
    monaco = Circuit(id=1, circuit_ref="monaco", name="Circuit de Monaco", location="Monte Carlo", country="Monaco")
    monza = Circuit(id=2, circuit_ref="monza", name="Autodromo Nazionale di Monza", location="Monza", country="Italy")
    ver = Driver(id=1, driver_ref="max_verstappen", code="VER", forename="Max", surname="Verstappen")
    nor = Driver(id=2, driver_ref="norris", code="NOR", forename="Lando", surname="Norris")
    lec = Driver(id=3, driver_ref="leclerc", code="LEC", forename="Charles", surname="Leclerc")
    rbr = Constructor(id=1, constructor_ref="red_bull", name="Red Bull")
    mcl = Constructor(id=2, constructor_ref="mclaren", name="McLaren")
    fer = Constructor(id=3, constructor_ref="ferrari", name="Ferrari")
    s.add_all([monaco, monza, ver, nor, lec, rbr, mcl, fer])
    s.add_all(
        [
            Race(id=1, season_year=2025, round=1, circuit_id=1, name="Monaco Grand Prix", date=today - timedelta(days=20)),
            Race(id=2, season_year=2025, round=2, circuit_id=2, name="Italian Grand Prix", date=today - timedelta(days=6)),
            Race(id=3, season_year=2025, round=3, circuit_id=1, name="Second Monaco", date=today + timedelta(days=3)),
            Race(id=4, season_year=2025, round=4, circuit_id=2, name="Finale", date=today + timedelta(days=10)),
        ]
    )

    def res(race, drv, con, pos, pts, grid, fl_rank=None, fl=None, text=None):
        return Result(
            race_id=race, driver_id=drv, constructor_id=con, position=pos, position_text=text or str(pos),
            points=pts, grid=grid, laps=78, status="Finished", fastest_lap_rank=fl_rank, fastest_lap_time=fl,
        )

    s.add_all(
        [
            res(1, 3, 3, 1, 25, 1, 2, "1:13.000"),
            res(1, 2, 2, 2, 18, 4, 1, "1:12.500"),
            res(1, 1, 1, 3, 15, 2),
            res(2, 1, 1, 1, 25, 7, 1, "1:21.000"),
            res(2, 2, 2, 2, 18, 1),
            res(2, 3, 3, 15, 0, 3, text="R"),
            SprintResult(race_id=2, driver_id=2, constructor_id=2, position=1, position_text="1", points=8, laps=17),
            SprintResult(race_id=2, driver_id=1, constructor_id=1, position=2, position_text="2", points=7, laps=17),
        ]
    )
    s.add_all(
        [
            DriverStanding(season_year=2025, driver_id=2, round=0, points=44, position=1, wins=0),
            DriverStanding(season_year=2025, driver_id=1, round=0, points=47, position=2, wins=1),
            DriverStanding(season_year=2025, driver_id=3, round=0, points=25, position=3, wins=1),
            ConstructorStanding(season_year=2025, constructor_id=2, round=0, points=44, position=1, wins=0),
        ]
    )
    s.commit()


def test_calendar_statuses_and_podiums(db):
    races = insights.calendar(db, 2025)
    assert [r.status for r in races] == ["completed", "completed", "next", "upcoming"]
    assert [p.driver.code for p in races[0].podium] == ["LEC", "NOR", "VER"]
    assert races[1].has_sprint and not races[0].has_sprint


def test_overview_points_at_next_and_last_race(db):
    ov = insights.overview(db)
    assert ov.season_year == 2025
    assert ov.next_race.round == 3
    assert ov.last_race.round == 2
    assert ov.completed_races == 2
    assert ov.drivers[0].driver.code == "NOR" and ov.drivers[0].team.constructor_ref == "mclaren"


def test_progression_adds_sprint_points_cumulatively(db):
    prog = insights.progression(db, 2025)
    assert [r.round for r in prog.rounds] == [1, 2]
    series = {s.code: s.points for s in prog.drivers}
    assert series["VER"] == [15, 47]  # 15, then 25 + 7 sprint
    assert series["NOR"] == [18, 44]  # 18, then 18 + 8 sprint
    assert series["LEC"] == [25, 25]
    assert prog.drivers[0].code == "VER"


def test_season_drivers_stats(db):
    rows = {d.driver.code: d for d in insights.season_drivers(db, 2025)}
    assert rows["VER"].wins == 1 and rows["VER"].podiums == 2 and rows["VER"].best_finish == 1
    assert rows["LEC"].dnfs == 1
    assert rows["NOR"].position == 1


def test_driver_profile(db):
    profile = insights.driver_profile(db, "max_verstappen")
    assert profile.totals["starts"] == 2 and profile.totals["wins"] == 1
    assert [r.round for r in profile.races] == [1, 2]
    assert profile.races[1].sprint_points == 7
    assert insights.driver_profile(db, "nobody") is None


def test_track_detail_history_and_records(db):
    detail = insights.track_detail(db, "monaco")
    assert detail.database == "up"
    assert detail.corner_count > 10 and detail.corners[0].number == 1
    assert [r.season_year for r in detail.races] == [2025, 2025]
    labels = {r.label: r for r in detail.records}
    assert labels["Fastest race lap"].value == "1:12.500"
    assert labels["Fastest race lap"].driver.code == "NOR"
    # A single win each is no record: only an outright leader with 2+ wins is shown
    assert "Most wins" not in labels


def test_track_detail_without_database():
    detail = insights.track_detail(None, "monza")
    assert detail.database == "down" and detail.races == [] and detail.path
    assert insights.track_detail(None, "not_a_track") is None


def test_lap_time_parsing():
    assert insights.lap_time_ms("1:12.500") == 72500
    assert insights.lap_time_ms("59.1") == 59100
    assert insights.lap_time_ms(None) is None
