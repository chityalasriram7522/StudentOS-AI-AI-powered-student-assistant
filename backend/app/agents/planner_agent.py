from datetime import date, timedelta
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.models import Topic
from app.schemas.planner import GeneratePlanRequest
from app.services import planner_service


def run_planner_agent(db: Session, user_id: int, state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Study Planner Agent node:
    - Uses extracted_params (days, hours_per_day, topic, weak_area) and upstream placement roadmap if present.
    - Creates/selects topics and persists a deterministic StudyPlan + StudyTasks to MySQL.
    - If user has no syllabus and no actionable topic/roadmap in state, asks for the syllabus.
    """
    params = state.get("extracted_params", {})
    days = int(params.get("days") or 7)
    daily_hours = float(params.get("hours_per_day") or state.get("memory_context", {}).get("preferred_study_hours") or 4.0)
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
                f"I'm ready to build your {days}-day study plan at {daily_hours} hours/day. "
                "Please upload or paste your syllabus (subjects & topics) in the Study Planner page or reply with your topics."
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
