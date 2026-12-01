from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict
from sqlalchemy.orm import Session

from app.agents.registry import AgentSpec
from app.models import Quiz, QuizQuestion
from app.schemas.learning import QuizOut
from app.tools import learning_tools


def run_learning_agent(db: Session, user_id: int, state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Learning Assistant Agent node:
    - Runs concept explanation and quiz generation in parallel to halve latency.
    - Persists the generated quiz in DB.
    """
    params = state.get("extracted_params", {})
    weak_area = params.get("weak_area") or params.get("topic") or state.get("message", "")
    memory_context = state.get("memory_context", {})
    topic_label = str(weak_area)[:100]

    with ThreadPoolExecutor(max_workers=2) as pool:
        exp_fut = pool.submit(learning_tools.explain_concept, weak_area, memory_context)
        quiz_fut = pool.submit(learning_tools.generate_quiz_questions, f"Topic: {topic_label}", 5)
        explanation = exp_fut.result()
        generated_quiz = quiz_fut.result()

    quiz = Quiz(
        user_id=user_id,
        document_id=None,
        topic_name=topic_label,
        title=generated_quiz.title,
    )
    db.add(quiz)
    db.flush()
    for q in generated_quiz.questions:
        db.add(
            QuizQuestion(
                quiz_id=quiz.id,
                question=q.question,
                options=q.options,
                correct_option=q.correct_option,
                explanation=q.explanation,
            )
        )
    db.commit()
    db.refresh(quiz)
    quiz_out = QuizOut.model_validate(quiz)

    return {
        "summary": f"Explained '{weak_area}' and created quiz '{quiz_out.title}' ({len(quiz_out.questions)} questions).",
        "explanation": explanation,
        "quiz": quiz_out.model_dump(mode="json"),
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
