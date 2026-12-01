from fastapi import APIRouter, Depends, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.security import get_current_user
from app.db import get_db
from app.models import StudentProfile, User
from app.schemas.opportunities import OpportunityMatchResponse, OpportunitySearchRequest
from app.tools import opportunity_tools

router = APIRouter(prefix="/opportunities", tags=["opportunity-finder"])
settings = get_settings()
limiter = Limiter(key_func=get_remote_address)


@router.post("/match", response_model=OpportunityMatchResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def match_opportunities(
    request: Request,
    payload: OpportunitySearchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> OpportunityMatchResponse:
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == current_user.id).first()
    if profile:
        if not payload.branch:
            payload.branch = profile.branch
        if not payload.year:
            payload.year = profile.year
        if not payload.skills and profile.skills:
            payload.skills = profile.skills
    return opportunity_tools.find_opportunities(payload)
