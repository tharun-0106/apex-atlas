from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.insights import Overview
from app.services.insights import overview

router = APIRouter(prefix="/overview", tags=["overview"])


@router.get("", response_model=Overview)
def get_overview(
    year: int | None = Query(None, description="Season year (defaults to the latest synced season)"),
    db: Session = Depends(get_db),
) -> Overview:
    """Everything the home page needs: next race, last podium, top of both championships."""
    result = overview(db, year)
    if not result:
        raise HTTPException(status_code=404, detail="No season data yet. Run `python -m app.cli sync`.")
    return result
