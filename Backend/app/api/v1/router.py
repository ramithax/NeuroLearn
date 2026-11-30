from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.subjects import router as subjects_router
from app.api.v1.papers import router as papers_router
from app.api.v1.classroom import router as classroom_router
from app.api.v1.tuition import router as tuition_router
from app.api.v1.companion import router as companion_router

api_v1_router = APIRouter()
api_v1_router.include_router(auth_router, prefix="/auth", tags=["Authentication"])
api_v1_router.include_router(subjects_router, prefix="/subjects", tags=["Subjects"])
api_v1_router.include_router(papers_router, prefix="/papers", tags=["Papers"])
api_v1_router.include_router(classroom_router, prefix="/classroom", tags=["Classroom"])
api_v1_router.include_router(tuition_router, prefix="/tuition", tags=["Tuition classes"])
api_v1_router.include_router(companion_router, prefix="/companion", tags=["AI Personal Learning Companion"])
