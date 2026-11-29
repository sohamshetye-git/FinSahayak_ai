import os
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from app.api.workspace_routes import router as workspace_router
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
    allow_origins=[
        "https://finsahayakai.vercel.app",
        "https://finsahayak.vercel.app",
        "http://localhost:5173",
        "http://localhost:3000"
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(workspace_router, prefix="/api")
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

@app.middleware("http")
async def check_workspace_origin(request: Request, call_next):
    if request.url.path.startswith("/api/workspace") and request.method in {"POST", "PUT", "DELETE", "PATCH"}:
        origin = request.headers.get("origin")
        allowed = {value for value in settings.CORS_ORIGINS if value != "*"}
        allowed.add(str(request.base_url).rstrip("/"))
        if origin and origin not in allowed:
            return JSONResponse(status_code=403, content={"detail": "This site is not allowed to change your workspace."})
    return await call_next(request)