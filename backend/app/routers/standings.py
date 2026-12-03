from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.insights import Progression, StandingRow
from app.schemas.standing import ConstructorStandingResponse, DriverStandingResponse
from app.services.insights import latest_season, progression, standings
from app.services.seasons import SeasonService
from app.services.standings import StandingsService

router = APIRouter(prefix="/standings", tags=["standings"])


@router.get("", response_model=dict[str, list[StandingRow]])
def get_standings(
    year: int | None = Query(None, description="Season year (defaults to latest)"),
    db: Session = Depends(get_db),
) -> dict[str, list[StandingRow]]:
    """Both championships; driver rows carry the driver's current team."""
    target_year = year or latest_season(db)
    return standings(db, target_year) if target_year else {"drivers": [], "constructors": []}


@router.get("/progression", response_model=Progression)
def get_progression(
    year: int | None = Query(None, description="Season year (defaults to latest)"),
    db: Session = Depends(get_db),
) -> Progression:
    """Cumulative points after each completed round (Grand Prix plus sprint points)."""
    target_year = year or latest_season(db)
    if not target_year:
        return Progression(season_year=0, rounds=[], drivers=[], constructors=[])
    return progression(db, target_year)


@router.get("/drivers", response_model=list[DriverStandingResponse])
def get_driver_standings(
    year: int | None = Query(None, description="Season year (defaults to latest)"),
    round: int = Query(0, description="Round number (0 for final/current standings)"),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[DriverStandingResponse]:
    target_year = year or SeasonService(db).get_summary()["year"]
    service = StandingsService(db)
    return service.get_driver_standings(season_year=target_year, round_number=round, limit=limit)


@router.get("/constructors", response_model=list[ConstructorStandingResponse])
def get_constructor_standings(
    year: int | None = Query(None, description="Season year (defaults to latest)"),
    round: int = Query(0, description="Round number (0 for final/current standings)"),
    limit: int = Query(20, ge=1, le=50),
    db: Session = Depends(get_db),
) -> list[ConstructorStandingResponse]:
    target_year = year or SeasonService(db).get_summary()["year"]
    service = StandingsService(db)
    return service.get_constructor_standings(season_year=target_year, round_number=round, limit=limit)
