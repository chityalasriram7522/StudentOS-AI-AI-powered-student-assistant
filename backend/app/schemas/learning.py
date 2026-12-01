from datetime import datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class DocumentOut(BaseModel):
    id: int
    filename: str
    page_count: int
    chunk_count: int
    summary: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AskDocumentRequest(BaseModel):
    question: str = Field(min_length=2, max_length=2000)
    document_id: Optional[int] = None
    top_k: int = Field(default=4, ge=1, le=10)


class CitationItem(BaseModel):
    document_id: int
    filename: str
    page: int
    section: str = ""
    chunk_index: int
    score: float
    excerpt: str


class AskDocumentResponse(BaseModel):
    answer: str
    found: bool
    citations: List[CitationItem] = Field(default_factory=list)


class GenerateQuizRequest(BaseModel):
    document_id: Optional[int] = None
    topic_name: Optional[str] = None
    num_questions: int = Field(default=5, ge=1, le=15)


class QuizQuestionOut(BaseModel):
    id: int
    question: str
    options: List[str]
    correct_option: int
    explanation: str

    model_config = {"from_attributes": True}


class QuizOut(BaseModel):
    id: int
    document_id: Optional[int] = None
    topic_name: str
    title: str
    created_at: datetime
    questions: List[QuizQuestionOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class QuizAttemptRequest(BaseModel):
    answers: Dict[str, int]  # question_id (str) -> chosen option index


class QuizAttemptResponse(BaseModel):
    attempt_id: int
    quiz_id: int
    score: float
    correct_count: int
    total_questions: int
    results: List[dict]


class GenerateFlashcardsRequest(BaseModel):
    document_id: Optional[int] = None
    topic_name: Optional[str] = None
    count: int = Field(default=8, ge=2, le=20)


class FlashcardOut(BaseModel):
    id: int
    document_id: Optional[int] = None
    topic_name: str
    front: str
    back: str
    created_at: datetime

    model_config = {"from_attributes": True}


class SummaryRequest(BaseModel):
    document_id: int
    mode: str = Field(default="both")  # summary | notes | both
    chapter: Optional[str] = None


class SummaryResponse(BaseModel):
    document_id: int
    summary: Optional[str] = None
    notes: Optional[str] = None


class ExplainConceptRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=300)
    document_id: Optional[int] = None
    level: str = Field(default="beginner")


class ExplainConceptResponse(BaseModel):
    topic: str
    explanation: str
    grounded_in_document: bool = False
    citations: List[CitationItem] = Field(default_factory=list)
