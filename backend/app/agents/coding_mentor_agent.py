from typing import Any, Dict
from sqlalchemy.orm import Session

from app.agents.registry import AgentSpec
from app.tools import coding_tools


def run_coding_mentor_agent(db: Session, user_id: int, state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Drop-in Coding Mentor Agent node:
    - Generates targeted beginner/intermediate/advanced coding drills in Java, Python, JavaScript, or SQL
      with progressive hints (without spoiling the full solution upfront).
    """
    params = state.get("extracted_params", {})
    topic = str(params.get("weak_area") or params.get("topic") or "Programming Fundamentals")
    raw_lang = str(params.get("topic") or "Java")
    language = raw_lang if raw_lang in ("Java", "Python", "JavaScript", "SQL") else "Java"
    result = coding_tools.generate_practice_problems(
        topic=topic,
        difficulty="beginner",
        language=language,
        count=3,
    )
    return {
        "summary": f"Generated {len(result.problems)} {language} exercises for '{topic}' with hints.",
        "coding_problems": result.model_dump(mode="json"),
    }


AGENT_SPEC = AgentSpec(
    name="coding_mentor",
    description=(
        "AI Coding Mentor Agent: teaches Java, Python, JavaScript, and SQL; explains code line by line; "
        "diagnoses syntax/logical errors; gives progressive hints; runs coding quizzes; and tracks weaknesses."
    ),
    handler=run_coding_mentor_agent,
    enabled=True,
)
