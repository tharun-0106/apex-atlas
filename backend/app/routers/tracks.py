from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_optional_db
from app.schemas.insights import TrackDetail, TrackSummary
from app.services.insights import track_detail, track_summaries

router = APIRouter(prefix="/tracks", tags=["tracks"])


@router.get("", response_model=list[TrackSummary])
def list_tracks(db: Session | None = Depends(get_optional_db)) -> list[TrackSummary]:
    """Every circuit with its map outline. Works without the database."""
    return track_summaries(db)


@router.get("/{circuit_ref}", response_model=TrackDetail)
def get_track(circuit_ref: str, db: Session | None = Depends(get_optional_db)) -> TrackDetail:
    """Map, analysed corners and, when the database is up, race history and records."""
    detail = track_detail(db, circuit_ref)
    if not detail:
        raise HTTPException(status_code=404, detail=f"Track '{circuit_ref}' not found")
    return detail
