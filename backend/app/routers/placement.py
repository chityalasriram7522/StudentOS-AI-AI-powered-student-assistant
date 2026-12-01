from typing import List

from fastapi import APIRouter, Depends, Request, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.security import get_current_user
from app.db import get_db
from app.models import User
from app.schemas.placement import (
    InterviewSessionOut,
    MockAnswerRequest,
    MockAnswerResponse,
    MockInterviewStartRequest,
    RoadmapRequest,
    RoadmapResponse,
    SkillGapOut,
)
from app.services import placement_service

router = APIRouter(prefix="/placement", tags=["placement"])
settings = get_settings()
limiter = Limiter(key_func=get_remote_address)


@router.post("/roadmap", response_model=RoadmapResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def generate_roadmap(
    request: Request,
    payload: RoadmapRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RoadmapResponse:
    return placement_service.create_roadmap(db, current_user.id, payload)


@router.post("/mock/start", response_model=InterviewSessionOut, status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.RATE_LIMIT_LLM)
def start_mock(
    request: Request,
    payload: MockInterviewStartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewSessionOut:
    return placement_service.start_mock_interview(db, current_user.id, payload)


@router.post("/mock/{session_id}/answer", response_model=MockAnswerResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def answer_mock(
    request: Request,
    session_id: int,
    payload: MockAnswerRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MockAnswerResponse:
    return placement_service.submit_mock_answer(db, current_user.id, session_id, payload.answer)


@router.post("/mock/{session_id}/finish", response_model=InterviewSessionOut)
@limiter.limit(settings.RATE_LIMIT_LLM)
def finish_mock(
    request: Request,
    session_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterviewSessionOut:
    return placement_service.finish_mock_interview(db, current_user.id, session_id)


@router.get("/mock", response_model=List[InterviewSessionOut])
def get_mock_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[InterviewSessionOut]:
    return placement_service.list_sessions(db, current_user.id)


@router.get("/skill-gaps", response_model=List[SkillGapOut])
def get_skill_gaps(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[SkillGapOut]:
    return placement_service.list_skill_gaps(db, current_user.id)
