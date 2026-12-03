"""SQLAlchemy engine, session factory and declarative base.

The engine is created lazily and with pool_pre_ping so the API can start even
when PostgreSQL is not reachable yet; the health endpoint reports DB status.
"""
import logging
from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings


logger = logging.getLogger("apex_atlas.database")


class Base(DeclarativeBase):
    """Declarative base for all ORM models."""


@lru_cache
def get_engine() -> Engine:
    url = get_settings().database_url
    return create_engine(
        url,
        connect_args={"connect_timeout": 2} if url.startswith("postgresql") else {},
        pool_pre_ping=True,
        future=True,
    )


@lru_cache
def get_session_factory() -> sessionmaker[Session]:
    return sessionmaker(bind=get_engine(), autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = get_session_factory()()
    try:
        yield db
    finally:
        db.close()


def get_optional_db() -> Generator[Session | None, None, None]:
    """Yield a session, or None if one cannot be constructed.

    For endpoints that still have something useful to say without PostgreSQL
    (health, circuit maps); queries on the session can still fail and must be caught.
    """
    try:
        db = get_session_factory()()
    except Exception as exc:  # noqa: BLE001
        logger.warning("Could not create DB session: %s", exc)
        yield None
        return
    try:
        yield db
    finally:
        db.close()
