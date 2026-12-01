from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.security import get_current_user
from app.db import get_db
from app.models import CareerPlan, StudentProfile, User
from app.schemas.career import (
    CareerGuidanceRequest,
    CareerPlanOut,
    EMPLOYMENT_DISCLAIMER,
    SUPPORTED_CAREER_PATHS,
    ToggleCareerStepRequest,
)
from app.services import placement_service
from app.tools import career_tools

router = APIRouter(prefix="/career", tags=["career-guidance"])
settings = get_settings()
limiter = Limiter(key_func=get_remote_address)


def _compute_progress(steps: list) -> float:
    if not steps:
        return 0.0
    done_count = sum(1 for s in steps if s.get("done"))
    return round((done_count / len(steps)) * 100.0, 1)


def _to_plan_out(plan: CareerPlan) -> CareerPlanOut:
    steps = plan.roadmap_steps or []
    return CareerPlanOut(
        id=plan.id,
        recommended_path=plan.recommended_path,
        reasoning=plan.reasoning,
        background_analysis=plan.background_analysis,
        strengths=plan.strengths or [],
        skill_gaps=plan.skill_gaps or [],
        role_comparisons=plan.role_comparisons or [],
        roadmap_steps=steps,
        recommended_projects=plan.recommended_projects or [],
        recommended_certifications=plan.recommended_certifications or [],
        progress_pct=_compute_progress(steps),
        disclaimer=EMPLOYMENT_DISCLAIMER,
        created_at=plan.created_at,
    )


@router.get("/paths")
def list_supported_paths() -> dict:
    return {"paths": SUPPORTED_CAREER_PATHS, "disclaimer": EMPLOYMENT_DISCLAIMER}


@router.post("/advise", response_model=CareerPlanOut)
@limiter.limit(settings.RATE_LIMIT_LLM)
def get_career_advice(
    request: Request,
    payload: CareerGuidanceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CareerPlanOut:
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == current_user.id).first()
    if profile:
        if payload.branch:
            profile.branch = payload.branch
        else:
            payload.branch = profile.branch
        if payload.year:
            profile.year = payload.year
        else:
            payload.year = profile.year
        if payload.current_skills:
            profile.skills = payload.current_skills
        elif profile.skills:
            payload.current_skills = profile.skills
        db.commit()

    advice = career_tools.generate_career_guidance(payload)

    plan = CareerPlan(
        user_id=current_user.id,
        recommended_path=advice.recommended_path,
        reasoning=advice.reasoning,
        background_analysis=advice.background_analysis,
        strengths=advice.strengths,
        skill_gaps=advice.skill_gaps,
        role_comparisons=[rc.model_dump() for rc in advice.role_comparisons],
        roadmap_steps=[s.model_dump() for s in advice.roadmap_steps],
        recommended_projects=[p.model_dump() for p in advice.recommended_projects],
        recommended_certifications=[c.model_dump() for c in advice.recommended_certifications],
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)

    for gap in advice.skill_gaps[:5]:
        placement_service.save_skill_gap(db, current_user.id, gap, severity="medium", source="career_guidance")

    return _to_plan_out(plan)


@router.get("/plan", response_model=Optional[CareerPlanOut])
def get_active_career_plan(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Optional[CareerPlanOut]:
    plan = (
        db.query(CareerPlan)
        .filter(CareerPlan.user_id == current_user.id)
        .order_by(CareerPlan.created_at.desc())
        .first()
    )
    if not plan:
        return None
    return _to_plan_out(plan)


@router.patch("/plan/{plan_id}/steps/{step_index}", response_model=CareerPlanOut)
def toggle_roadmap_step(
    plan_id: int,
    step_index: int,
    payload: ToggleCareerStepRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CareerPlanOut:
    plan = (
        db.query(CareerPlan)
        .filter(CareerPlan.id == plan_id, CareerPlan.user_id == current_user.id)
        .first()
    )
    if not plan:
        raise HTTPException(status_code=404, detail="Career plan not found")
    steps = list(plan.roadmap_steps or [])
    if step_index < 0 or step_index >= len(steps):
        raise HTTPException(status_code=400, detail="Invalid roadmap step index")

    updated_step = dict(steps[step_index])
    updated_step["done"] = payload.done
    steps[step_index] = updated_step
    plan.roadmap_steps = steps
    db.commit()
    db.refresh(plan)
    return _to_plan_out(plan)
