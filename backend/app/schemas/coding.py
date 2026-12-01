from typing import List, Optional
from pydantic import BaseModel, Field


class CodingProblemRequest(BaseModel):
    topic: str = Field(default="Arrays & Hashing", min_length=2, max_length=120)
    difficulty: str = Field(default="medium")
    language: str = Field(default="Java")
    count: int = Field(default=3, ge=1, le=8)


class CodingProblemItem(BaseModel):
    title: str
    difficulty: str
    pattern: str
    problem_statement: str
    example_io: str
    hints: List[str] = Field(default_factory=list)
    expected_complexity: str


class CodingProblemsResponse(BaseModel):
    topic: str
    language: str
    problems: List[CodingProblemItem]


class CodeReviewRequest(BaseModel):
    language: str = Field(default="Java", min_length=1, max_length=50)
    problem_title: Optional[str] = None
    code: str = Field(min_length=5, max_length=15000)


class CodeReviewResponse(BaseModel):
    score: float = Field(ge=0.0, le=10.0)
    time_complexity: str
    space_complexity: str
    bugs_and_edge_cases: List[str] = Field(default_factory=list)
    improvements: List[str] = Field(default_factory=list)
    refactored_code: str
