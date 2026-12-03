"""INSERT ... ON CONFLICT for whichever database the session is bound to.

PostgreSQL serves the API; SQLite (in memory) backs the static-site export.
Both accept `on_conflict_do_update(index_elements=[...])`.
"""
from typing import Any

from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session


def insert_for(db: Session, model: Any):
    dialect = db.get_bind().dialect.name
    return postgresql.insert(model) if dialect == "postgresql" else sqlite.insert(model)
