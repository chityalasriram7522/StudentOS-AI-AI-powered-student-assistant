from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.security import get_current_user
from app.db import get_db
from app.models import SavedOpportunity, StudentProfile, User
from app.schemas.opportunities import (
    OpportunityMatchResponse,
    OpportunitySearchRequest,
    SaveOpportunityRequest,
    SavedOpportunityOut,
    UpdateOpportunityStatusRequest,
)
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


@router.post("/saved", response_model=SavedOpportunityOut, status_code=status.HTTP_201_CREATED)
def save_opportunity(
    payload: SaveOpportunityRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavedOpportunityOut:
    existing = (
        db.query(SavedOpportunity)
        .filter(SavedOpportunity.user_id == current_user.id, SavedOpportunity.title == payload.title)
        .first()
    )
    if existing:
        existing.status = payload.status
        existing.notes = payload.notes if payload.notes is not None else existing.notes
        db.commit()
        db.refresh(existing)
        return SavedOpportunityOut.model_validate(existing)

    item = SavedOpportunity(
        user_id=current_user.id,
        title=payload.title,
        category=payload.category,
        organization=payload.organization,
        source_url=payload.source_url,
        verification_status=payload.verification_status,
        deadline=payload.deadline,
        eligibility=payload.eligibility,
        checklist=payload.checklist,
        status=payload.status,
        notes=payload.notes,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return SavedOpportunityOut.model_validate(item)


@router.get("/saved", response_model=List[SavedOpportunityOut])
def list_saved_opportunities(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[SavedOpportunityOut]:
    items = (
        db.query(SavedOpportunity)
        .filter(SavedOpportunity.user_id == current_user.id)
        .order_by(SavedOpportunity.created_at.desc())
        .all()
    )
    return [SavedOpportunityOut.model_validate(i) for i in items]


@router.patch("/saved/{opp_id}", response_model=SavedOpportunityOut)
def update_saved_opportunity_status(
    opp_id: int,
    payload: UpdateOpportunityStatusRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavedOpportunityOut:
    item = (
        db.query(SavedOpportunity)
        .filter(SavedOpportunity.id == opp_id, SavedOpportunity.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Saved opportunity not found")
    item.status = payload.status
    if payload.notes is not None:
        item.notes = payload.notes
    db.commit()
    db.refresh(item)
    return SavedOpportunityOut.model_validate(item)


@router.delete("/saved/{opp_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved_opportunity(
    opp_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    item = (
        db.query(SavedOpportunity)
        .filter(SavedOpportunity.id == opp_id, SavedOpportunity.user_id == current_user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Saved opportunity not found")
    db.delete(item)
    db.commit()
