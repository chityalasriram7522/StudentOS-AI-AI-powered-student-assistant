import os
import uuid
from typing import List, Optional

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Document, Flashcard, Quiz, QuizAttempt, QuizQuestion, Topic
from app.rag.pipeline import chunk_pages, extract_pdf_pages, index_document, retrieve_chunks
from app.schemas.learning import (
    AskDocumentResponse,
    CitationItem,
    DocumentOut,
    FlashcardOut,
    QuizAttemptRequest,
    QuizAttemptResponse,
    QuizOut,
    SummaryResponse,
)
from app.tools import learning_tools


def _read_document_text(doc: Document) -> str:
    if not os.path.exists(doc.file_path):
        raise HTTPException(status_code=404, detail="Stored PDF file not found on disk")
    pages = extract_pdf_pages(doc.file_path)
    return "\n\n".join(text for _, text in pages)


async def ingest_pdf(db: Session, user_id: int, file: UploadFile) -> DocumentOut:
    settings = get_settings()
    filename = file.filename or "document.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only PDF files are supported.")

    content = await file.read()
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds {settings.MAX_UPLOAD_MB} MB limit.",
        )
    if len(content) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded PDF is empty.")

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    safe_name = f"u{user_id}_{uuid.uuid4().hex}_{os.path.basename(filename)}"
    file_path = os.path.join(settings.UPLOAD_DIR, safe_name)
    with open(file_path, "wb") as f:
        f.write(content)

    pages = extract_pdf_pages(file_path)
    if not pages:
        raise HTTPException(status_code=400, detail="Could not extract any text from the PDF.")

    chunks = chunk_pages(pages, chunk_tokens=800, overlap_tokens=100)

    doc = Document(
        user_id=user_id,
        filename=filename,
        file_path=file_path,
        page_count=len(pages),
        chunk_count=len(chunks),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    index_document(user_id=user_id, document_id=doc.id, filename=filename, chunks=chunks)
    return DocumentOut.model_validate(doc)


def list_documents(db: Session, user_id: int) -> List[DocumentOut]:
    docs = (
        db.query(Document)
        .filter(Document.user_id == user_id)
        .order_by(Document.created_at.desc())
        .all()
    )
    return [DocumentOut.model_validate(d) for d in docs]


def ask_documents(
    db: Session,
    user_id: int,
    question: str,
    document_id: Optional[int] = None,
    top_k: int = 4,
) -> AskDocumentResponse:
    if document_id is not None:
        doc = db.query(Document).filter(Document.id == document_id, Document.user_id == user_id).first()
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")

    chunks = retrieve_chunks(
        user_id=user_id,
        query=question,
        document_id=document_id,
        top_k=top_k,
    )
    if not chunks:
        return AskDocumentResponse(
            answer="This information was not found in your materials.",
            found=False,
            citations=[],
        )

    answer = learning_tools.answer_from_context(question, chunks)
    not_found = "not found in your materials" in answer.lower()
    citations = [
        CitationItem(
            document_id=c["document_id"],
            filename=c["filename"],
            page=c["page"],
            chunk_index=c["chunk_index"],
            score=c["score"],
            excerpt=c["text"][:220] + ("..." if len(c["text"]) > 220 else ""),
        )
        for c in chunks
    ]
    return AskDocumentResponse(
        answer=answer,
        found=not not_found,
        citations=[] if not_found else citations,
    )


def generate_summary(db: Session, user_id: int, document_id: int, mode: str = "both") -> SummaryResponse:
    doc = db.query(Document).filter(Document.id == document_id, Document.user_id == user_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    text = _read_document_text(doc)
    result = learning_tools.summarize_text(text, mode=mode)
    if mode in ("summary", "both"):
        doc.summary = result.summary
    if mode in ("notes", "both"):
        doc.notes = result.notes
    db.commit()
    db.refresh(doc)
    return SummaryResponse(document_id=doc.id, summary=doc.summary, notes=doc.notes)


def generate_quiz(
    db: Session,
    user_id: int,
    document_id: Optional[int] = None,
    topic_name: Optional[str] = None,
    num_questions: int = 5,
) -> QuizOut:
    source_text = ""
    resolved_topic = topic_name or "General Study"

    if document_id is not None:
        doc = db.query(Document).filter(Document.id == document_id, Document.user_id == user_id).first()
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        source_text = _read_document_text(doc)
        resolved_topic = topic_name or doc.filename
    elif topic_name:
        source_text = f"Topic: {topic_name}"
    else:
        raise HTTPException(status_code=400, detail="Provide either document_id or topic_name")

    generated = learning_tools.generate_quiz_questions(source_text, num_questions=num_questions)

    quiz = Quiz(
        user_id=user_id,
        document_id=document_id,
        topic_name=resolved_topic,
        title=generated.title,
    )
    db.add(quiz)
    db.flush()

    for q in generated.questions:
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
    return QuizOut.model_validate(quiz)


def submit_quiz_attempt(
    db: Session,
    user_id: int,
    quiz_id: int,
    payload: QuizAttemptRequest,
) -> QuizAttemptResponse:
    quiz = db.query(Quiz).filter(Quiz.id == quiz_id, Quiz.user_id == user_id).first()
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")

    questions = quiz.questions
    if not questions:
        raise HTTPException(status_code=400, detail="Quiz has no questions")

    correct_count = 0
    results = []
    for q in questions:
        chosen = payload.answers.get(str(q.id))
        is_correct = chosen is not None and int(chosen) == q.correct_option
        if is_correct:
            correct_count += 1
        results.append(
            {
                "question_id": q.id,
                "chosen_option": chosen,
                "correct_option": q.correct_option,
                "is_correct": is_correct,
                "explanation": q.explanation,
            }
        )

    score_pct = round((correct_count / len(questions)) * 100.0, 2)
    attempt = QuizAttempt(
        user_id=user_id,
        quiz_id=quiz.id,
        answers=payload.answers,
        score=score_pct,
        total_questions=len(questions),
    )
    db.add(attempt)

    # Update topic mastery if matching topic exists for this user
    matching_topics = (
        db.query(Topic)
        .filter(Topic.user_id == user_id, Topic.name.ilike(f"%{quiz.topic_name[:50]}%"))
        .all()
    )
    for t in matching_topics:
        t.mastery_score = score_pct

    db.commit()
    db.refresh(attempt)

    return QuizAttemptResponse(
        attempt_id=attempt.id,
        quiz_id=quiz.id,
        score=score_pct,
        correct_count=correct_count,
        total_questions=len(questions),
        results=results,
    )


def generate_flashcards(
    db: Session,
    user_id: int,
    document_id: Optional[int] = None,
    topic_name: Optional[str] = None,
    count: int = 8,
) -> List[FlashcardOut]:
    source_text = ""
    resolved_topic = topic_name or "General Study"

    if document_id is not None:
        doc = db.query(Document).filter(Document.id == document_id, Document.user_id == user_id).first()
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        source_text = _read_document_text(doc)
        resolved_topic = topic_name or doc.filename
    elif topic_name:
        source_text = f"Topic: {topic_name}"
    else:
        raise HTTPException(status_code=400, detail="Provide either document_id or topic_name")

    generated = learning_tools.generate_flashcards_from_text(source_text, count=count)
    created: List[Flashcard] = []
    for card in generated.cards:
        fc = Flashcard(
            user_id=user_id,
            document_id=document_id,
            topic_name=resolved_topic,
            front=card.front,
            back=card.back,
        )
        db.add(fc)
        created.append(fc)

    db.commit()
    for fc in created:
        db.refresh(fc)
    return [FlashcardOut.model_validate(fc) for fc in created]
