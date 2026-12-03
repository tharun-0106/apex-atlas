from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_optional_db
from app.schemas.health import HealthResponse
from app.services.health import check_health

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health(
    db: Session | None = Depends(get_optional_db),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    return check_health(db, settings)
