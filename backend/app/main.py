import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.database.session import engine, Base
from app.api.routes import router as api_router
from app.api.requirement_routes import router as requirement_router
from app.api.incident_routes import router as incident_router

# Ensure tables are created
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="FinSahayak — AI-Powered Financial Journey Companion API"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api")
app.include_router(requirement_router, prefix="/api")
app.include_router(incident_router, prefix="/api")

@app.get("/")
def root():
    return {
        "product": "FinSahayak",
        "tagline": "From financial confusion to confident action",
        "status": "operational",
        "demo_mode": settings.DEMO_MODE,
        "docs_url": "/docs"
    }

@app.get("/api/health")
def health():
    return {"status": "healthy", "version": settings.VERSION}
