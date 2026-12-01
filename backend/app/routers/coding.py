from collections import Counter

from fastapi import APIRouter, Depends, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.security import get_current_user
from app.db import get_db
from app.models import CodingSubmission, SkillGap, User
from app.schemas.coding import (
    CodeExplainRequest,
    CodeExplainResponse,
    CodeReviewRequest,
    CodeReviewResponse,
    CodingHistoryResponse,
    CodingProblemRequest,
    CodingProblemsResponse,
    CodingQuizRequest,
    CodingSubmissionOut,
    HintRequest,
    HintResponse,
    RepeatedMistake,
)
from app.schemas.learning import QuizOut
from app.services import learning_service, placement_service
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
    db: Session = Depends(get_db),
) -> CodeReviewResponse:
    res = coding_tools.review_code(
        language=payload.language,
        code=payload.code,
        problem_title=payload.problem_title,
    )
    summary_parts = [f"Score {res.score}/10"]
    if res.bugs_and_edge_cases:
        summary_parts.append(res.bugs_and_edge_cases[0])
    submission = CodingSubmission(
        user_id=current_user.id,
        language=payload.language,
        problem_title=payload.problem_title or "Custom Code Review",
        topic=payload.topic,
        difficulty=payload.difficulty,
        submitted_code=payload.code[:15000],
        score=res.score,
        passed=res.passed,
        weakness_tag=res.weakness_tag,
        feedback_summary=" — ".join(summary_parts),
    )
    db.add(submission)
    db.commit()

    if res.weakness_tag and res.score < 7.0:
        placement_service.save_skill_gap(
            db=db,
            user_id=current_user.id,
            skill=f"{payload.language}: {res.weakness_tag}",
            severity="high" if res.score < 4.0 else "medium",
            source="coding_mentor",
        )

    # Detect repeated mistakes (2+ occurrences) and generate targeted exercises
    all_subs = db.query(CodingSubmission).filter(CodingSubmission.user_id == current_user.id).all()
    counts = Counter(s.weakness_tag for s in all_subs if s.weakness_tag)
    repeated = [RepeatedMistake(weakness=w, count=c) for w, c in counts.most_common() if c >= 2]
    res.repeated_mistakes = repeated
    if repeated:
        res.targeted_exercises = coding_tools.recommend_exercises_for_weaknesses(
            [r.weakness for r in repeated],
            language=payload.language,
        )
    return res


@router.post("/explain", response_model=CodeExplainResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def explain_code(
    request: Request,
    payload: CodeExplainRequest,
    current_user: User = Depends(get_current_user),
) -> CodeExplainResponse:
    return coding_tools.explain_code_line_by_line(language=payload.language, code=payload.code)


@router.post("/hint", response_model=HintResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def get_hint(
    request: Request,
    payload: HintRequest,
    current_user: User = Depends(get_current_user),
) -> HintResponse:
    return coding_tools.get_teacher_hint(
        language=payload.language,
        problem_title=payload.problem_title,
        current_code=payload.current_code,
        hint_level=payload.hint_level,
    )


@router.post("/quiz", response_model=QuizOut)
@limiter.limit(settings.RATE_LIMIT_LLM)
def create_coding_quiz(
    request: Request,
    payload: CodingQuizRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QuizOut:
    topic_name = f"{payload.language} ({payload.difficulty}): {payload.topic}"
    return learning_service.generate_quiz(
        db=db,
        user_id=current_user.id,
        topic_name=topic_name,
        num_questions=payload.num_questions,
    )


@router.get("/history", response_model=CodingHistoryResponse)
def get_coding_history(
    language: str = "Java",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CodingHistoryResponse:
    subs = (
        db.query(CodingSubmission)
        .filter(CodingSubmission.user_id == current_user.id)
        .order_by(CodingSubmission.created_at.desc())
        .limit(20)
        .all()
    )
    weak_tags = list({s.weakness_tag for s in subs if s.weakness_tag})
    gaps = (
        db.query(SkillGap)
        .filter(SkillGap.user_id == current_user.id, SkillGap.resolved.is_(False))
        .limit(5)
        .all()
    )
    for g in gaps:
        if g.skill not in weak_tags:
            weak_tags.append(g.skill)

    all_subs = db.query(CodingSubmission).filter(CodingSubmission.user_id == current_user.id).all()
    counts = Counter(s.weakness_tag for s in all_subs if s.weakness_tag)
    repeated = [RepeatedMistake(weakness=w, count=c) for w, c in counts.most_common() if c >= 2]

    recs = coding_tools.recommend_exercises_for_weaknesses(weak_tags, language=language) if subs or weak_tags else []
    return CodingHistoryResponse(
        submissions=[CodingSubmissionOut.model_validate(s) for s in subs],
        weaknesses=weak_tags,
        repeated_mistakes=repeated,
        recommendations=recs,
    )
