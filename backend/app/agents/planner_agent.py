from datetime import date, timedelta
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.agents.registry import AgentSpec
from app.models import Topic
from app.schemas.planner import GeneratePlanRequest
from app.services import planner_service


def _looks_like_syllabus_text(message: str) -> bool:
    if len(message) < 35:
        return False
    lower = message.lower()
    if "my syllabus" in lower or "subjects:" in lower or "topics:" in lower:
        return True
    return ("," in message or "\n" in message or ";" in message or ":" in message) and len(message.split()) >= 8


def run_planner_agent(db: Session, user_id: int, state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Study Planner Agent node:
    - Uses extracted_params (days, hours_per_day, topic, weak_area), memory_context, and upstream placement roadmap.
    - If the user pasted a syllabus in chat, parses it with parse_syllabus and schedules it.
    - If user has no syllabus and no actionable topic/roadmap in state, asks for the syllabus.
    """
    params = state.get("extracted_params", {})
    memory = state.get("memory_context", {})
    message = state.get("message", "")

    days = int(params.get("days") or memory.get("exam_days") or 7)
    daily_hours = float(
        params.get("hours_per_day")
        or memory.get("preferred_study_hours")
        or 4.0
    )
    placement_result = state.get("agent_results", {}).get("placement")

    existing_topics = db.query(Topic).filter(Topic.user_id == user_id).all()
    selected_topic_ids: List[int] = []

    if placement_result and placement_result.get("roadmap"):
        milestones = placement_result["roadmap"].get("milestones", [])
        for m in milestones:
            t = Topic(
                user_id=user_id,
                subject=str(params.get("topic") or "Interview Prep"),
                name=f"{m.get('phase', 'Phase')}: {m.get('focus', 'Core Practice')}"[:250],
                importance=4,
                estimated_hours=max(1.5, round((days * daily_hours) / max(1, len(milestones)), 1)),
                status="pending",
            )
            db.add(t)
            db.flush()
            selected_topic_ids.append(t.id)
        db.commit()
    elif _looks_like_syllabus_text(message) and not params.get("weak_area"):
        created = planner_service.upload_syllabus_text(
            db=db,
            user_id=user_id,
            title="Chat Syllabus",
            raw_text=message,
        )
        selected_topic_ids = [t.id for t in created]
    elif params.get("topic") or params.get("weak_area"):
        topics_to_add = [x for x in [params.get("weak_area"), params.get("topic")] if x]
        for idx, name in enumerate(topics_to_add):
            t = Topic(
                user_id=user_id,
                subject=str(params.get("topic") or "Study"),
                name=str(name)[:250],
                importance=5 if idx == 0 else 4,
                estimated_hours=max(2.0, round((days * daily_hours) / len(topics_to_add), 1)),
                status="pending",
            )
            db.add(t)
            db.flush()
            selected_topic_ids.append(t.id)
        db.commit()
    elif existing_topics:
        selected_topic_ids = [t.id for t in existing_topics]
    else:
        return {
            "needs_syllabus": True,
            "summary": (
                f"I've saved your target ({days} days, {daily_hours} hrs/day). "
                "Please paste your syllabus (subjects and topics) here or upload it in the Study Planner page so I can build and save your timetable."
            ),
        }

    exam_date = date.today() + timedelta(days=max(1, days - 1))
    title = f"{days}-Day {params.get('topic') or 'Study'} Plan"
    plan = planner_service.generate_plan(
        db=db,
        user_id=user_id,
        payload=GeneratePlanRequest(
            title=title,
            exam_date=exam_date,
            daily_hours=daily_hours,
            topic_ids=selected_topic_ids,
        ),
    )

    return {
        "summary": f"Created and saved '{plan.title}' ({len(plan.tasks)} scheduled tasks through {plan.exam_date}).",
        "plan": plan.model_dump(mode="json"),
    }


AGENT_SPEC = AgentSpec(
    name="planner",
    description=(
        "Study Planner Agent: parses syllabi, builds deterministic day-by-day study schedules "
        "with revision slots, and saves plans & tasks to the database."
    ),
    handler=run_planner_agent,
    enabled=True,
)
