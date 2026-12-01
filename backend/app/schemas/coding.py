from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field

SupportedLanguage = Literal["Java", "Python", "JavaScript", "SQL"]


class CodingProblemRequest(BaseModel):
    topic: str = Field(default="Arrays & Hashing", min_length=2, max_length=120)
    difficulty: str = Field(default="beginner")  # beginner | intermediate | advanced
    language: SupportedLanguage = Field(default="Java")
    count: int = Field(default=3, ge=1, le=6)


class CodingProblemItem(BaseModel):
    title: str
    difficulty: str
    pattern: str
    problem_statement: str
    example_io: str
    hints: List[str] = Field(default_factory=list)
    expected_complexity: str
    solution_code: str = ""


class CodingProblemsResponse(BaseModel):
    topic: str
    language: str
    problems: List[CodingProblemItem]


class CodeReviewRequest(BaseModel):
    language: SupportedLanguage = Field(default="Java")
    problem_title: Optional[str] = None
    topic: str = Field(default="General")
    difficulty: str = Field(default="beginner")
    code: str = Field(min_length=5, max_length=15000)


class ErrorDetail(BaseModel):
    issue: str
    why_it_occurred: str


class LineExplanation(BaseModel):
    line_number: int
    code_snippet: str
    explanation: str


class RecommendedExercise(BaseModel):
    title: str
    language: str
    difficulty: str
    target_weakness: str
    reason: str


class RepeatedMistake(BaseModel):
    weakness: str
    count: int


class CodeReviewResponse(BaseModel):
    score: float = Field(ge=0.0, le=10.0)
    passed: bool = False
    time_complexity: str
    space_complexity: str
    syntax_errors: List[ErrorDetail] = Field(default_factory=list)
    logical_errors: List[ErrorDetail] = Field(default_factory=list)
    bugs_and_edge_cases: List[str] = Field(default_factory=list)
    line_by_line: List[LineExplanation] = Field(default_factory=list)
    expected_output_trace: str = ""
    improvements: List[str] = Field(default_factory=list)
    weakness_tag: Optional[str] = None
    refactored_code: str
    repeated_mistakes: List[RepeatedMistake] = Field(default_factory=list)
    targeted_exercises: List[RecommendedExercise] = Field(default_factory=list)


class CodeExplainRequest(BaseModel):
    language: SupportedLanguage = Field(default="Python")
    code: str = Field(min_length=3, max_length=15000)


class CodeExplainResponse(BaseModel):
    overview: str
    line_by_line: List[LineExplanation]
    example_walkthrough: str


class HintRequest(BaseModel):
    language: SupportedLanguage = Field(default="Java")
    problem_title: str = Field(min_length=2, max_length=200)
    current_code: str = Field(default="")
    hint_level: int = Field(default=1, ge=1, le=3)


class HintResponse(BaseModel):
    hint: str
    mini_example: str
    guiding_question: str


class CodingQuizRequest(BaseModel):
    language: SupportedLanguage = Field(default="Java")
    topic: str = Field(default="Core Fundamentals", min_length=2, max_length=120)
    difficulty: str = Field(default="beginner")
    num_questions: int = Field(default=5, ge=1, le=10)


class CodingSubmissionOut(BaseModel):
    id: int
    language: str
    problem_title: str
    topic: str
    difficulty: str
    score: float
    passed: bool
    weakness_tag: Optional[str] = None
    feedback_summary: str
    created_at: datetime

    model_config = {"from_attributes": True}


class CodingHistoryResponse(BaseModel):
    submissions: List[CodingSubmissionOut]
    weaknesses: List[str]
    repeated_mistakes: List[RepeatedMistake] = Field(default_factory=list)
    recommendations: List[RecommendedExercise]
