from fastapi import APIRouter

from app.api import applications, jobs, personas, settings

api = APIRouter(prefix="/api")
api.include_router(personas.router)
api.include_router(jobs.router)
api.include_router(applications.router)
api.include_router(settings.router)
