from datetime import date
from typing import List, Optional

from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.models import StudyPlan, StudyTask, Syllabus, Topic
from app.rag.pipeline import extract_pdf_pages
from app.schemas.planner import (
    GeneratePlanRequest,
    RescheduleResponse,
    StudyPlanOut,
    StudyTaskOut,
    TopicOut,
)
from app.tools import planner_tools


def upload_syllabus_text(db: Session, user_id: int, title: str, raw_text: str) -> List[TopicOut]:
    parsed = planner_tools.parse_syllabus(raw_text, title=title)
    syllabus = Syllabus(user_id=user_id, title=parsed.title or title, raw_text=raw_text)
    db.add(syllabus)
    db.flush()

    created_topics: List[Topic] = []
    for item in parsed.topics:
        t = Topic(
            user_id=user_id,
            syllabus_id=syllabus.id,
            subject=item.subject,
            name=item.name,
            importance=item.importance,
            estimated_hours=item.estimated_hours,
            status="pending",
        )
        db.add(t)
        created_topics.append(t)

    db.commit()
    for t in created_topics:
        db.refresh(t)
    return [TopicOut.model_validate(t) for t in created_topics]


async def upload_syllabus_pdf(db: Session, user_id: int, file: UploadFile, title: str) -> List[TopicOut]:
    import os
    import uuid
    from app.config import get_settings

    settings = get_settings()
    if not (file.filename or "").lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")
    content = await file.read()
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    tmp_path = os.path.join(settings.UPLOAD_DIR, f"syl_{user_id}_{uuid.uuid4().hex}.pdf")
    with open(tmp_path, "wb") as f:
        f.write(content)
    pages = extract_pdf_pages(tmp_path)
    raw_text = "\n\n".join(txt for _, txt in pages)
    if not raw_text.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from syllabus PDF.")
    return upload_syllabus_text(db, user_id, title or file.filename or "Syllabus", raw_text)


def list_topics(db: Session, user_id: int) -> List[TopicOut]:
    topics = db.query(Topic).filter(Topic.user_id == user_id).order_by(Topic.importance.desc()).all()
    return [TopicOut.model_validate(t) for t in topics]


def generate_plan(db: Session, user_id: int, payload: GeneratePlanRequest) -> StudyPlanOut:
    query = db.query(Topic).filter(Topic.user_id == user_id)
    if payload.syllabus_id is not None:
        query = query.filter(Topic.syllabus_id == payload.syllabus_id)
    if payload.topic_ids:
        query = query.filter(Topic.id.in_(payload.topic_ids))
    topics = query.all()

    if not topics:
        raise HTTPException(
            status_code=400,
            detail="No topics found. Please upload a syllabus first.",
        )

    start_date = date.today()
    exam_date = payload.exam_date if payload.exam_date >= start_date else start_date

    topic_dicts = [
        {
            "id": t.id,
            "subject": t.subject,
            "name": t.name,
            "importance": t.importance,
            "estimated_hours": t.estimated_hours,
            "mastery_score": t.mastery_score,
        }
        for t in topics
    ]

    scheduled = planner_tools.generate_deterministic_schedule(
        topics=topic_dicts,
        start_date=start_date,
        exam_date=exam_date,
        daily_hours=payload.daily_hours,
    )

    plan = StudyPlan(
        user_id=user_id,
        title=payload.title,
        exam_date=exam_date,
        daily_hours=payload.daily_hours,
        start_date=start_date,
        end_date=exam_date,
        status="active",
    )
    db.add(plan)
    db.flush()

    for item in scheduled:
        db.add(
            StudyTask(
                user_id=user_id,
                plan_id=plan.id,
                topic_id=item["topic_id"],
                title=item["title"],
                subject=item["subject"],
                date=item["date"],
                duration_min=item["duration_min"],
                task_type=item["task_type"],
                status=item["status"],
                reminder_note=item["reminder_note"],
            )
        )

    db.commit()
    db.refresh(plan)
    return StudyPlanOut.model_validate(plan)


def get_active_plan(db: Session, user_id: int) -> Optional[StudyPlanOut]:
    plan = (
        db.query(StudyPlan)
        .filter(StudyPlan.user_id == user_id)
        .order_by(StudyPlan.created_at.desc())
        .first()
    )
    if not plan:
        return None
    plan.tasks.sort(key=lambda t: (t.date, t.id))
    return StudyPlanOut.model_validate(plan)


def update_task_status(db: Session, user_id: int, task_id: int, new_status: str) -> StudyTaskOut:
    task = db.query(StudyTask).filter(StudyTask.id == task_id, StudyTask.user_id == user_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Study task not found")
    task.status = new_status
    if new_status == "done" and task.topic_id:
        topic = db.query(Topic).filter(Topic.id == task.topic_id, Topic.user_id == user_id).first()
        if topic:
            topic.status = "done"
    db.commit()
    db.refresh(task)
    return StudyTaskOut.model_validate(task)


def reschedule_missed(db: Session, user_id: int, plan_id: Optional[int] = None) -> RescheduleResponse:
    query = db.query(StudyPlan).filter(StudyPlan.user_id == user_id)
    if plan_id is not None:
        query = query.filter(StudyPlan.id == plan_id)
    plan = query.order_by(StudyPlan.created_at.desc()).first()
    if not plan:
        raise HTTPException(status_code=404, detail="No study plan found")

    existing_dicts = [
        {
            "id": t.id,
            "topic_id": t.topic_id,
            "title": t.title,
            "subject": t.subject,
            "date": t.date,
            "duration_min": t.duration_min,
            "task_type": t.task_type,
            "status": t.status,
        }
        for t in plan.tasks
    ]

    new_tasks, rescheduled_count, capacity_exceeded, warning = planner_tools.reschedule_missed_tasks(
        existing_tasks=existing_dicts,
        today=date.today(),
        exam_date=plan.exam_date,
        daily_hours=plan.daily_hours,
    )

    for t in plan.tasks:
        if t.status == "missed":
            t.status = "rescheduled"

    created: List[StudyTask] = []
    for item in new_tasks:
        st = StudyTask(
            user_id=user_id,
            plan_id=plan.id,
            topic_id=item["topic_id"],
            title=item["title"],
            subject=item["subject"],
            date=item["date"],
            duration_min=item["duration_min"],
            task_type=item["task_type"],
            status=item["status"],
            reminder_note=item["reminder_note"],
        )
        db.add(st)
        created.append(st)

    db.commit()
    db.refresh(plan)
    plan.tasks.sort(key=lambda t: (t.date, t.id))
    return RescheduleResponse(
        plan_id=plan.id,
        rescheduled_count=rescheduled_count,
        capacity_exceeded=capacity_exceeded,
        warning=warning,
        tasks=[StudyTaskOut.model_validate(t) for t in plan.tasks],
    )
