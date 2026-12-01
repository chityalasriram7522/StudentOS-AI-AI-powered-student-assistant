from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field


class RoadmapRequest(BaseModel):
    target_role: str = Field(min_length=2, max_length=150)
    current_skills: List[str] = Field(default_factory=list)
    weak_areas: List[str] = Field(default_factory=list)
    days: int = Field(default=14, ge=3, le=180)


class RoadmapMilestone(BaseModel):
    phase: str
    focus: str
    tasks: List[str]
    practice_problems: List[str] = Field(default_factory=list)


class RoadmapResponse(BaseModel):
    target_role: str
    milestones: List[RoadmapMilestone]
    identified_gaps: List[str]
    practice_questions: List[str] = Field(default_factory=list)


class MockInterviewStartRequest(BaseModel):
    role: str = Field(default="Software Engineer", min_length=2, max_length=150)
    topic: str = Field(default="Java & DSA", min_length=2, max_length=150)
    difficulty: str = Field(default="medium")


class InterviewTurnOut(BaseModel):
    id: int
    turn_number: int
    question: str
    answer: Optional[str] = None
    score: Optional[float] = None
    feedback: Optional[str] = None
    ideal_answer: Optional[str] = None

    model_config = {"from_attributes": True}


class InterviewSessionOut(BaseModel):
    id: int
    role: str
    topic: str
    difficulty: str
    status: str
    overall_score: Optional[float] = None
    report: Optional[dict] = None
    created_at: datetime
    turns: List[InterviewTurnOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class MockAnswerRequest(BaseModel):
    answer: str = Field(min_length=2, max_length=5000)


class MockAnswerResponse(BaseModel):
    evaluated_turn: InterviewTurnOut
    next_turn: Optional[InterviewTurnOut] = None


class SkillGapOut(BaseModel):
    id: int
    skill: str
    severity: str
    source: str
    resolved: bool
    created_at: datetime

    model_config = {"from_attributes": True}
