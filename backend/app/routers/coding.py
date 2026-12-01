from fastapi import APIRouter, Depends, Request
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.config import get_settings
from app.core.security import get_current_user
from app.models import User
from app.schemas.coding import (
    CodeReviewRequest,
    CodeReviewResponse,
    CodingProblemRequest,
    CodingProblemsResponse,
)
from app.tools import coding_tools

router = APIRouter(prefix="/coding", tags=["coding-mentor"])
settings = get_settings()
limiter = Limiter(key_func=get_remote_address)


@router.post("/problems", response_model=CodingProblemsResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def get_coding_problems(
    request: Request,
    payload: CodingProblemRequest,
    current_user: User = Depends(get_current_user),
) -> CodingProblemsResponse:
    return coding_tools.generate_practice_problems(
        topic=payload.topic,
        difficulty=payload.difficulty,
        language=payload.language,
        count=payload.count,
    )


@router.post("/review", response_model=CodeReviewResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def review_student_code(
    request: Request,
    payload: CodeReviewRequest,
    current_user: User = Depends(get_current_user),
) -> CodeReviewResponse:
    return coding_tools.review_code(
        language=payload.language,
        code=payload.code,
        problem_title=payload.problem_title,
    )
