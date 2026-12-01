from fastapi import APIRouter, Depends, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.security import get_current_user
from app.db import get_db
from app.models import StudentProfile, User
from app.schemas.career import CareerGuidanceRequest, CareerGuidanceResponse
from app.tools import career_tools

router = APIRouter(prefix="/career", tags=["career-guidance"])
settings = get_settings()
limiter = Limiter(key_func=get_remote_address)


@router.post("/advise", response_model=CareerGuidanceResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def get_career_advice(
    request: Request,
    payload: CareerGuidanceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CareerGuidanceResponse:
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == current_user.id).first()
    if profile:
        if not payload.branch:
            payload.branch = profile.branch
        if not payload.year:
            payload.year = profile.year
        if not payload.current_skills and profile.skills:
            payload.current_skills = profile.skills
    return career_tools.generate_career_guidance(payload)
