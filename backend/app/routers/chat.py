from typing import List

from fastapi import APIRouter, Depends, Request
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.security import get_current_user
from app.db import get_db
from app.models import User
from app.schemas.chat import ChatMessageOut, ChatRequest, ChatResponse
from app.services import chat_service

router = APIRouter(prefix="/chat", tags=["chat"])
settings = get_settings()
limiter = Limiter(key_func=get_remote_address)


@router.post("", response_model=ChatResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def post_chat(
    request: Request,
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatResponse:
    return chat_service.handle_chat(db, current_user.id, payload.session_id, payload.message)


@router.get("/history", response_model=List[ChatMessageOut])
def get_chat_history(
    session_id: str = "default",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ChatMessageOut]:
    return chat_service.get_history(db, current_user.id, session_id=session_id)
