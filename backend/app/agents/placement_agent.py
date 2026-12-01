from typing import Any, Dict

from sqlalchemy.orm import Session

from app.agents.registry import AgentSpec
from app.schemas.placement import RoadmapRequest
from app.services import placement_service
from app.tools import placement_tools


def run_placement_agent(db: Session, user_id: int, state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Placement Preparation Agent node:
    - Builds a targeted roadmap & persists skill gaps.
    - Generates practice interview questions & DSA problem suggestions.
    """
    params = state.get("extracted_params", {})
    topic = str(params.get("topic") or "Java")
    weak_area = params.get("weak_area")
    days = int(params.get("days") or 7)
    target_role = str(params.get("target_role") or f"{topic} Software Engineer")

    weak_areas = [str(weak_area)] if weak_area else []
    current_skills = [topic] if topic else []

    roadmap = placement_service.create_roadmap(
        db=db,
        user_id=user_id,
        payload=RoadmapRequest(
            target_role=target_role,
            current_skills=current_skills,
            weak_areas=weak_areas,
            days=days,
        ),
    )

    practice_questions = roadmap.practice_questions
    if not practice_questions:
        practice_questions = placement_tools.generate_questions(
            topic=f"{topic} & {weak_area}" if weak_area else topic,
            difficulty="medium",
            count=4,
        )

    return {
        "summary": f"Built {days}-day placement roadmap for {target_role} and saved {len(roadmap.identified_gaps)} skill gaps.",
        "roadmap": roadmap.model_dump(mode="json"),
        "practice_questions": practice_questions,
    }


AGENT_SPEC = AgentSpec(
    name="placement",
    description=(
        "Placement Preparation Agent: generates interview roadmaps, identifies and saves skill gaps, "
        "suggests DSA practice problems, and generates technical/HR interview questions."
    ),
    handler=run_placement_agent,
    enabled=True,
)
