from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.security import get_current_user
from app.db import get_db
from app.models import User
from app.schemas.planner import (
    GeneratePlanRequest,
    RescheduleResponse,
    StudyPlanOut,
    StudyTaskOut,
    SyllabusUploadRequest,
    TopicOut,
    UpdateTaskRequest,
)
from app.services import planner_service

router = APIRouter(prefix="/planner", tags=["planner"])
settings = get_settings()
limiter = Limiter(key_func=get_remote_address)


@router.post("/syllabus", response_model=List[TopicOut], status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.RATE_LIMIT_LLM)
def upload_syllabus(
    request: Request,
    payload: SyllabusUploadRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[TopicOut]:
    return planner_service.upload_syllabus_text(db, current_user.id, payload.title, payload.raw_text)


@router.post("/syllabus/pdf", response_model=List[TopicOut], status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.RATE_LIMIT_LLM)
async def upload_syllabus_pdf(
    request: Request,
    file: UploadFile = File(...),
    title: str = Form("My Syllabus"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[TopicOut]:
    return await planner_service.upload_syllabus_pdf(db, current_user.id, file, title)


@router.get("/topics", response_model=List[TopicOut])
def get_topics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[TopicOut]:
    return planner_service.list_topics(db, current_user.id)


@router.post("/generate", response_model=StudyPlanOut, status_code=status.HTTP_201_CREATED)
def generate_plan(
    payload: GeneratePlanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudyPlanOut:
    return planner_service.generate_plan(db, current_user.id, payload)


@router.get("/plan", response_model=Optional[StudyPlanOut])
def get_plan(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Optional[StudyPlanOut]:
    return planner_service.get_active_plan(db, current_user.id)


@router.patch("/tasks/{task_id}", response_model=StudyTaskOut)
def patch_task(
    task_id: int,
    payload: UpdateTaskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudyTaskOut:
    return planner_service.update_task_status(db, current_user.id, task_id, payload.status)


@router.post("/reschedule", response_model=RescheduleResponse)
def reschedule(
    plan_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RescheduleResponse:
    return planner_service.reschedule_missed(db, current_user.id, plan_id=plan_id)
