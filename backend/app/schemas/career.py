from typing import List, Optional
from pydantic import BaseModel, Field


class CareerGuidanceRequest(BaseModel):
    interests: List[str] = Field(default_factory=lambda: ["Backend Engineering", "AI/ML"])
    current_skills: List[str] = Field(default_factory=list)
    goal_type: str = Field(default="industry_job")  # industry_job | higher_studies | startup
    roles_to_compare: List[str] = Field(default_factory=lambda: ["Backend Engineer", "ML Engineer"])
    branch: Optional[str] = None
    year: Optional[str] = None


class RoleComparisonItem(BaseModel):
    role: str
    fit_score: int = Field(ge=0, le=100)
    key_skills_needed: List[str]
    pros: List[str]
    challenges: List[str]
    entry_projects: List[str]


class CareerGuidanceResponse(BaseModel):
    recommended_path: str
    rationale: str
    role_comparisons: List[RoleComparisonItem]
    action_plan_90_days: List[str]
    higher_studies_vs_job_note: str
