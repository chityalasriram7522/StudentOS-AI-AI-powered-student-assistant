from typing import List

from sqlalchemy.orm import Session

from app.agents.orchestrator import run_orchestrator
from app.models import ChatMessage
from app.schemas.chat import ChatMessageOut, ChatResponse


def handle_chat(db: Session, user_id: int, session_id: str, message: str) -> ChatResponse:
    final_state = run_orchestrator(db=db, user_id=user_id, session_id=session_id, message=message)
    return ChatResponse(
        session_id=session_id,
        reply=final_state.get("final_response", ""),
        intent=final_state.get("intent", ""),
        agents_used=final_state.get("selected_agents", []),
        needs_clarification=bool(final_state.get("needs_clarification", False)),
        artifacts=final_state.get("agent_results", {}),
    )


def get_history(db: Session, user_id: int, session_id: str = "default", limit: int = 50) -> List[ChatMessageOut]:
    msgs = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == user_id, ChatMessage.session_id == session_id)
        .order_by(ChatMessage.created_at.asc())
        .limit(limit)
        .all()
    )
    return [ChatMessageOut.model_validate(m) for m in msgs]
