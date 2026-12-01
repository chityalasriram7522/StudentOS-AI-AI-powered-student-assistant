from typing import Any, Dict
from sqlalchemy.orm import Session

from app.agents.registry import AgentSpec
from app.tools import coding_tools


def run_coding_mentor_agent(db: Session, user_id: int, state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Drop-in Coding Mentor Agent node:
    - Generates targeted DSA coding drills & complexity hints for the student's topic/weak area.
    """
    params = state.get("extracted_params", {})
    topic = str(params.get("weak_area") or params.get("topic") or "DSA & Algorithms")
    language = str(params.get("topic") or "Java")
    result = coding_tools.generate_practice_problems(
        topic=topic,
        difficulty="medium",
        language=language,
        count=3,
    )
    return {
        "summary": f"Generated {len(result.problems)} coding practice drills for '{topic}' in {language}.",
        "coding_problems": result.model_dump(mode="json"),
    }


AGENT_SPEC = AgentSpec(
    name="coding_mentor",
    description=(
        "Coding Mentor Agent: generates targeted DSA coding drills with hints/complexity targets "
        "and reviews code for bugs, edge cases, and Big-O complexity."
    ),
    handler=run_coding_mentor_agent,
    enabled=True,
)
