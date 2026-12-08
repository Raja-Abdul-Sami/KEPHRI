from fastapi import APIRouter
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.db.session import engine


router = APIRouter(tags=["System Health"])


@router.get("/health")
def health_check():
    return {
        "status": "online",
        "application": "KEPHRI",
        "message": "Backend is running."
    }


@router.get("/health/database")
def database_health_check():
    try:
        with engine.connect() as connection:
            result = connection.execute(text("SELECT 1")).scalar_one()

        return {
            "status": "connected",
            "database": "kephri_db",
            "database_engine": "PostgreSQL",
            "version": 18,
            "test_query": result
        }

    except SQLAlchemyError:
        return {
            "status": "error",
            "database": "kephri_db",
            "message": "Database connection failed."
        }
