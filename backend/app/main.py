from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import settings
from .database import Base, SessionLocal, engine
from .routers import admin, analytics, incidents, reports
from .seed import seed_initial_data


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_initial_data(db)
    yield


app = FastAPI(
    title=settings.app_name,
    description="Intelligent, location-based civic infrastructure monitoring and issue resolution platform.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(settings.upload_dir)), name="uploads")

app.include_router(reports.router)
app.include_router(incidents.router)
app.include_router(admin.router)
app.include_router(analytics.router)


@app.get("/api/health")
def health_check():
    db_backend = "postgresql" if "postgresql" in settings.effective_database_url else "sqlite"
    return {
        "status": "ok",
        "service": "aftersignal",
        "database_backend": db_backend,
        "duplicate_radius_meters": settings.duplicate_radius_meters,
    }
