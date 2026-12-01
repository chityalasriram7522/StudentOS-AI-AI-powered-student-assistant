from datetime import datetime, timezone
from typing import Any, Dict

from sqlalchemy.orm import Session

from app.models import MemoryItem, StudentProfile


def load_memory(db: Session, user_id: int) -> Dict[str, str]:
    items = db.query(MemoryItem).filter(MemoryItem.user_id == user_id).all()
    memory: Dict[str, str] = {item.key: item.value for item in items}

    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    if profile:
        if profile.branch:
            memory.setdefault("branch", profile.branch)
        if profile.year:
            memory.setdefault("year", profile.year)
        if profile.daily_study_hours:
            memory.setdefault("preferred_study_hours", str(profile.daily_study_hours))
        if profile.goals:
            memory.setdefault("goals", profile.goals)
    return memory


def upsert_memory_items(db: Session, user_id: int, updates: Dict[str, Any]) -> None:
    now = datetime.now(timezone.utc)
    for key, raw_val in updates.items():
        if raw_val is None or str(raw_val).strip() == "":
            continue
        val = str(raw_val).strip()
        existing = (
            db.query(MemoryItem)
            .filter(MemoryItem.user_id == user_id, MemoryItem.key == key)
            .first()
        )
        if existing:
            existing.value = val
            existing.updated_at = now
        else:
            db.add(MemoryItem(user_id=user_id, key=key, value=val, updated_at=now))
    db.commit()


def extract_and_save_memory(
    db: Session,
    user_id: int,
    extracted_params: Dict[str, Any],
    agent_results: Dict[str, Any],
) -> None:
    updates: Dict[str, Any] = {}
    if extracted_params.get("weak_area"):
        updates["weak_topics"] = extracted_params["weak_area"]
    if extracted_params.get("hours_per_day"):
        updates["preferred_study_hours"] = extracted_params["hours_per_day"]
    if extracted_params.get("days"):
        updates["exam_days"] = extracted_params["days"]
    if extracted_params.get("target_role"):
        updates["target_role"] = extracted_params["target_role"]
    if extracted_params.get("topic"):
        updates["current_focus_topic"] = extracted_params["topic"]

    planner_res = agent_results.get("planner") or {}
    if isinstance(planner_res, dict) and planner_res.get("plan"):
        plan = planner_res["plan"]
        if plan.get("exam_date"):
            updates["exam_date"] = plan["exam_date"]

    if updates:
        upsert_memory_items(db, user_id, updates)
