"""Compatibility alias for the single database source of truth.

Do not declare a second SQLAlchemy Base here. Import everything from
app.core.database so legacy imports keep using the same Base, engine and session.
"""
from app.core.database import Base, SessionLocal, engine, get_db

__all__ = ["Base", "SessionLocal", "engine", "get_db"]
