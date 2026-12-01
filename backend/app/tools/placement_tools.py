from typing import List, Protocol
from pydantic import BaseModel, Field

from app.core.llm import generate_structured
from app.schemas.placement import RoadmapResponse


class DSAPracticeProvider(Protocol):
    """Interface that a future Coding Mentor agent can replace."""

    def suggest_problems(self, topic: str, weak_areas: List[str], count: int = 5) -> List[str]:
        ...


class DefaultDSAPracticeProvider:
    def suggest_problems(self, topic: str, weak_areas: List[str], count: int = 5) -> List[str]:
        class ProblemList(BaseModel):
            problems: List[str] = Field(description="List of DSA problem titles with difficulty and key pattern")

        prompt = (
            f"Suggest {count} curated DSA coding practice problems tailored for '{topic}' "
            f"with weak areas: {weak_areas or ['General DSA']}. "
            "Format each as: '<Title> (<Difficulty>) - <Core Pattern>'."
        )
        res = generate_structured(prompt, ProblemList)
        return res.problems


_dsa_provider: DSAPracticeProvider = DefaultDSAPracticeProvider()


def get_dsa_provider() -> DSAPracticeProvider:
    return _dsa_provider


class QuestionListSchema(BaseModel):
    questions: List[str]


class EvaluatedTurnSchema(BaseModel):
    score: float = Field(ge=0.0, le=10.0)
    feedback: str
    ideal_answer: str
    followup_question: str


class IdentifiedGapSchema(BaseModel):
    skill: str
    severity: str = Field(description="low, medium, or high")


class InterviewReportSchema(BaseModel):
    strengths: List[str]
    weaknesses: List[str]
    skill_gaps: List[IdentifiedGapSchema]
    summary: str


def generate_roadmap(
    target_role: str,
    current_skills: List[str],
    weak_areas: List[str],
    days: int,
) -> RoadmapResponse:
    prompt = (
        f"Create a crisp {days}-day placement preparation roadmap for '{target_role}'.\n"
        f"Current skills: {current_skills}\n"
        f"Weak areas: {weak_areas}\n"
        "Include 3-4 sequential milestones, max 3 short tasks per milestone, 2-3 specific DSA practice_problems per milestone, "
        "and a concise list of identified skill gaps."
    )
    roadmap = generate_structured(prompt, RoadmapResponse, temperature=0.15)
    if roadmap.milestones and not roadmap.milestones[0].practice_problems:
        try:
            problems = get_dsa_provider().suggest_problems(target_role, weak_areas, count=4)
            roadmap.milestones[0].practice_problems = problems
        except Exception:
            pass
    return roadmap


def generate_questions(topic: str, difficulty: str = "medium", count: int = 5, q_type: str = "technical") -> List[str]:
    prompt = (
        f"Generate {count} {difficulty}-difficulty {q_type} interview questions on '{topic}'. "
        "Make them realistic for software engineering campus/tech interviews."
    )
    return generate_structured(prompt, QuestionListSchema).questions


def generate_first_question(role: str, topic: str, difficulty: str) -> str:
    questions = generate_questions(f"{role} - {topic}", difficulty=difficulty, count=1)
    return questions[0] if questions else f"Explain a core concept in {topic} and its real-world trade-offs."


def evaluate_answer(
    role: str,
    topic: str,
    question: str,
    answer: str,
    turn_number: int,
) -> EvaluatedTurnSchema:
    prompt = (
        f"You are a technical interviewer for '{role}' focusing on '{topic}'.\n"
        f"Question #{turn_number}: {question}\n"
        f"Candidate Answer: {answer}\n\n"
        "Score 0-10 accurately. Keep feedback (max 2 sentences), ideal_answer (max 3 sentences), "
        "and ONE targeted followup_question crisp and direct."
    )
    return generate_structured(prompt, EvaluatedTurnSchema, temperature=0.15)


def generate_interview_report(role: str, topic: str, turns: List[dict]) -> InterviewReportSchema:
    transcript = "\n".join(
        f"Q{t['turn_number']}: {t['question']}\nA: {t.get('answer') or '(unanswered)'}\nScore: {t.get('score')}"
        for t in turns
    )
    prompt = (
        f"Summarize this mock interview for '{role}' on '{topic}' concisely.\n"
        "Keep summary to 2 sentences, strengths/weaknesses to max 3 short items each, "
        "and skill_gaps with severity (low, medium, or high).\n\n"
        f"Transcript:\n{transcript}"
    )
    return generate_structured(prompt, InterviewReportSchema, temperature=0.15)
