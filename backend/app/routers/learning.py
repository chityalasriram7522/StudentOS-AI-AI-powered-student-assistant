from typing import List

from fastapi import APIRouter, Depends, File, Request, UploadFile, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.security import get_current_user
from app.db import get_db
from app.models import User
from app.schemas.learning import (
    AskDocumentRequest,
    AskDocumentResponse,
    DocumentOut,
    ExplainConceptRequest,
    ExplainConceptResponse,
    FlashcardOut,
    GenerateFlashcardsRequest,
    GenerateQuizRequest,
    QuizAttemptRequest,
    QuizAttemptResponse,
    QuizOut,
    SummaryRequest,
    SummaryResponse,
)
from app.services import learning_service

router = APIRouter(prefix="/learning", tags=["learning"])
settings = get_settings()
limiter = Limiter(key_func=get_remote_address)


@router.post("/documents", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentOut:
    return await learning_service.ingest_pdf(db, current_user.id, file)


@router.get("/documents", response_model=List[DocumentOut])
def get_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[DocumentOut]:
    return learning_service.list_documents(db, current_user.id)


@router.post("/ask", response_model=AskDocumentResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def ask_materials(
    request: Request,
    payload: AskDocumentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AskDocumentResponse:
    return learning_service.ask_documents(
        db=db,
        user_id=current_user.id,
        question=payload.question,
        document_id=payload.document_id,
        top_k=payload.top_k,
    )


@router.post("/quiz", response_model=QuizOut, status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.RATE_LIMIT_LLM)
def create_quiz(
    request: Request,
    payload: GenerateQuizRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QuizOut:
    return learning_service.generate_quiz(
        db=db,
        user_id=current_user.id,
        document_id=payload.document_id,
        topic_name=payload.topic_name,
        num_questions=payload.num_questions,
    )


@router.post("/quiz/{quiz_id}/attempt", response_model=QuizAttemptResponse)
def attempt_quiz(
    quiz_id: int,
    payload: QuizAttemptRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QuizAttemptResponse:
    return learning_service.submit_quiz_attempt(db, current_user.id, quiz_id, payload)


@router.post("/flashcards", response_model=List[FlashcardOut], status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.RATE_LIMIT_LLM)
def create_flashcards(
    request: Request,
    payload: GenerateFlashcardsRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[FlashcardOut]:
    return learning_service.generate_flashcards(
        db=db,
        user_id=current_user.id,
        document_id=payload.document_id,
        topic_name=payload.topic_name,
        count=payload.count,
    )


@router.post("/summary", response_model=SummaryResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def create_summary(
    request: Request,
    payload: SummaryRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SummaryResponse:
    return learning_service.generate_summary(
        db=db,
        user_id=current_user.id,
        document_id=payload.document_id,
        mode=payload.mode,
        chapter=payload.chapter,
    )


@router.post("/explain", response_model=ExplainConceptResponse)
@limiter.limit(settings.RATE_LIMIT_LLM)
def explain_concept_endpoint(
    request: Request,
    payload: ExplainConceptRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExplainConceptResponse:
    return learning_service.explain_topic(
        db=db,
        user_id=current_user.id,
        topic=payload.topic,
        document_id=payload.document_id,
        level=payload.level,
    )
