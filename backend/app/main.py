
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.health import router as health_router
from app.api.v1.endpoints.documents import router as documents_router


app = FastAPI(
    title=settings.APP_NAME,
    description=(
        "Blockchain-Based Digital Document Integrity "
        "and Verification System"
    ),
    version="1.0.0",
    debug=settings.APP_DEBUG,
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(
    auth_router,
    prefix="/api/v1",
)

app.include_router(
    health_router,
    prefix="/api/v1",
)

app.include_router(
    documents_router,
    prefix="/api/v1",
)


@app.get("/")
def root():
    return {
        "application": "KEPHRI",
        "message": "Welcome to KEPHRI API",
        "documentation": "/docs",
        "version": "1.0.0",
    }
