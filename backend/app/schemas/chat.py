from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    session_id: str = Field(default="default", max_length=100)


class ChatResponse(BaseModel):
    session_id: str
    reply: str
    intent: str
    agents_used: List[str] = Field(default_factory=list)
    needs_clarification: bool = False
    artifacts: Dict[str, Any] = Field(default_factory=dict)


class ChatMessageOut(BaseModel):
    id: int
    session_id: str
    role: str
    content: str
    agents_used: Optional[List[str]] = None
    created_at: datetime

    model_config = {"from_attributes": True}
