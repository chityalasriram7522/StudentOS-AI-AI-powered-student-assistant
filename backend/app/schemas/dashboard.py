from datetime import date
from typing import List, Optional
from pydantic import BaseModel


class DashboardSummary(BaseModel):
    today_tasks: List[dict]
    streak_days: int
    completion_pct: float
    upcoming_exam: Optional[dict] = None
    weak_skills: List[dict]
    total_documents: int
    total_quizzes_taken: int


class ProgressResponse(BaseModel):
    study_hours_by_day: List[dict]
    quiz_scores_over_time: List[dict]
    skill_gaps: List[dict]
    topic_mastery: List[dict]
