from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.driver import DriverResponse
from app.schemas.insights import DriverProfile, SeasonDriver
from app.services.insights import driver_profile, latest_season, season_drivers
from app.services.drivers import DriverService

router = APIRouter(prefix="/drivers", tags=["drivers"])


@router.get("", response_model=list[DriverResponse])
def get_drivers(
    nationality: str | None = Query(None, description="Filter drivers by nationality"),
    limit: int = Query(100, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> list[DriverResponse]:
    service = DriverService(db)
    return service.list_drivers(nationality=nationality, limit=limit, offset=offset)


@router.get("/season", response_model=list[SeasonDriver])
def get_season_drivers(
    year: int | None = Query(None, description="Season year (defaults to latest)"),
    db: Session = Depends(get_db),
) -> list[SeasonDriver]:
    """Everyone who started a race that season, with team and season stats."""
    target_year = year or latest_season(db)
    return season_drivers(db, target_year) if target_year else []


@router.get("/{driver_ref}/profile", response_model=DriverProfile)
def get_driver_profile(
    driver_ref: str,
    year: int | None = Query(None, description="Season for the race-by-race list (defaults to their latest)"),
    db: Session = Depends(get_db),
) -> DriverProfile:
    profile = driver_profile(db, driver_ref, year)
    if not profile:
        raise HTTPException(status_code=404, detail=f"Driver '{driver_ref}' not found")
    return profile


@router.get("/{driver_ref}", response_model=DriverResponse)
def get_driver_by_ref(driver_ref: str, db: Session = Depends(get_db)) -> DriverResponse:
    service = DriverService(db)
    driver = service.get_driver_by_ref(driver_ref)
    if not driver:
        raise HTTPException(status_code=404, detail=f"Driver '{driver_ref}' not found")
    return driver
