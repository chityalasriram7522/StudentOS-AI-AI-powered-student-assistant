from typing import List, Optional
from pydantic import BaseModel, Field

from app.core.llm import generate_structured, generate_text


class QuizQuestionSchema(BaseModel):
    question: str
    options: List[str] = Field(min_length=4, max_length=4)
    correct_option: int = Field(ge=0, le=3)
    explanation: str


class GeneratedQuizSchema(BaseModel):
    title: str
    questions: List[QuizQuestionSchema]


class FlashcardSchema(BaseModel):
    front: str
    back: str


class GeneratedFlashcardsSchema(BaseModel):
    cards: List[FlashcardSchema]


class SummaryNotesSchema(BaseModel):
    summary: str
    notes: str


def summarize_text(content: str, mode: str = "both", chapter: Optional[str] = None) -> SummaryNotesSchema:
    focus = f"Focus specifically on chapter/topic: '{chapter}'.\n" if chapter else ""
    prompt = (
        f"You are an expert academic tutor. Mode: {mode}.\n"
        f"{focus}"
        "Produce a crisp chapter/document summary (max 150 words) and concise bullet-point study notes "
        "(max 8 high-yield bullets) grounded ONLY in the material.\n\n"
        f"Material:\n{content[:20000]}"
    )
    return generate_structured(prompt, SummaryNotesSchema, temperature=0.15)


def generate_quiz_questions(topic_or_text: str, num_questions: int = 5) -> GeneratedQuizSchema:
    prompt = (
        f"Generate {num_questions} multiple-choice questions (4 options each, 0-based correct_option index, "
        "and a brief explanation) for a college student studying the following topic/material:\n\n"
        f"{topic_or_text[:18000]}"
    )
    return generate_structured(prompt, GeneratedQuizSchema)


def generate_flashcards_from_text(topic_or_text: str, count: int = 8) -> GeneratedFlashcardsSchema:
    prompt = (
        f"Generate {count} high-yield study flashcards (concise front question/term, clear back answer) "
        f"from the following topic/material:\n\n{topic_or_text[:18000]}"
    )
    return generate_structured(prompt, GeneratedFlashcardsSchema)


def answer_from_context(question: str, chunks: List[dict]) -> str:
    context_blocks = []
    for c in chunks:
        context_blocks.append(
            f"[Source: {c['filename']}, Page {c['page']}, Chunk {c['chunk_index']}]\n{c['text']}"
        )
    context_str = "\n\n---\n\n".join(context_blocks)
    prompt = (
        "Answer the student's question directly and concisely (under 150 words) using ONLY the provided source excerpts. "
        "Cite the source filename and page/chunk inline (e.g. [filename, p.2]). "
        "If the excerpts do not contain enough information to answer, say: "
        "\"not found in your materials\".\n\n"
        f"Excerpts:\n{context_str}\n\n"
        f"Question: {question}"
    )
    return generate_text(prompt, temperature=0.2)


def explain_concept(
    concept: str,
    memory_context: Optional[dict] = None,
    level: str = "beginner",
    context_chunks: Optional[List[dict]] = None,
) -> str:
    mem_str = f"Student profile & memory context: {memory_context}\n" if memory_context else ""
    ctx_str = ""
    if context_chunks:
        lines = []
        for c in context_chunks:
            loc = c.get("section") or f"Page {c['page']}"
            lines.append(f"[{c['filename']}, {loc}]: {c['text'][:600]}")
        ctx_str = "\nRelevant Study Material Excerpts:\n" + "\n".join(lines)
    prompt = (
        f"{mem_str}"
        f"Explain '{concept}' in clear, {level}-friendly language (max 160 words). "
        "Use a simple real-world analogy, 2 key takeaways, 1 short concrete example, and 1 common pitfall."
        f"{ctx_str}"
    )
    return generate_text(prompt, temperature=0.2)
