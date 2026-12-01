from typing import Any, Dict
from sqlalchemy.orm import Session

from app.agents.registry import AgentSpec
from app.services import learning_service
from app.tools import learning_tools


def run_learning_agent(db: Session, user_id: int, state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Learning Assistant Agent node:
    - Explains weak concepts / requested topics using memory_context
    - Generates a practice quiz when appropriate and persists it to DB
    """
    params = state.get("extracted_params", {})
    weak_area = params.get("weak_area") or params.get("topic") or state.get("message", "")
    memory_context = state.get("memory_context", {})

    explanation = learning_tools.explain_concept(weak_area, memory_context=memory_context)
    quiz = learning_service.generate_quiz(
        db=db,
        user_id=user_id,
        topic_name=str(weak_area)[:100],
        num_questions=5,
    )

    return {
        "summary": f"Explained key concepts for '{weak_area}' and generated a 5-question quiz ({quiz.title}).",
        "explanation": explanation,
        "quiz": quiz.model_dump(mode="json"),
    }


AGENT_SPEC = AgentSpec(
    name="learning",
    description=(
        "Learning Assistant Agent: explains weak concepts adapted to student level, "
        "generates quizzes/flashcards, and answers questions from uploaded PDFs."
    ),
    handler=run_learning_agent,
    enabled=True,
)
