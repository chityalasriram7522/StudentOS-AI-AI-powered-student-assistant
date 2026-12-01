from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field

SUPPORTED_CAREER_PATHS = [
    "Software Developer",
    "Java Developer",
    "Frontend Developer",
    "Full Stack Developer",
    "Data Analyst",
    "AI/ML Engineer",
    "Generative AI Developer",
    "Cloud Engineer",
]

EMPLOYMENT_DISCLAIMER = (
    "Advisory guidance only: these recommendations are based on your skills, interests, and "
    "background and do not guarantee employment or placement."
)


class CareerGuidanceRequest(BaseModel):
    interests: List[str] = Field(default_factory=lambda: ["Backend Systems", "Generative AI"])
    current_skills: List[str] = Field(default_factory=list)
    goal_type: str = Field(default="industry_job")
    roles_to_compare: List[str] = Field(
        default_factory=lambda: ["Software Developer", "Java Developer", "Full Stack Developer", "Generative AI Developer"]
    )
    branch: Optional[str] = None
    year: Optional[str] = None
    education_background: Optional[str] = None


class RoleComparisonItem(BaseModel):
    role: str
    fit_score: int = Field(ge=0, le=100)
    reasoning: str = ""
    key_skills_needed: List[str] = Field(default_factory=list)
    pros: List[str] = Field(default_factory=list)
    challenges: List[str] = Field(default_factory=list)


class RoadmapStepItem(BaseModel):
    phase: str
    title: str
    details: str
    done: bool = False


class ProjectRecommendation(BaseModel):
    title: str
    skills_practiced: List[str] = Field(default_factory=list)
    description: str


class CertificationRecommendation(BaseModel):
    name: str
    provider: str
    level: str
    why_relevant: str


class CareerGuidanceLLMOutput(BaseModel):
    recommended_path: str
    reasoning: str
    background_analysis: str
    strengths: List[str]
    skill_gaps: List[str]
    role_comparisons: List[RoleComparisonItem]
    roadmap_steps: List[RoadmapStepItem]
    recommended_projects: List[ProjectRecommendation]
    recommended_certifications: List[CertificationRecommendation]


class CareerPlanOut(BaseModel):
    id: int
    recommended_path: str
    reasoning: str
    background_analysis: str
    strengths: List[str]
    skill_gaps: List[str]
    role_comparisons: List[RoleComparisonItem]
    roadmap_steps: List[RoadmapStepItem]
    recommended_projects: List[ProjectRecommendation]
    recommended_certifications: List[CertificationRecommendation]
    progress_pct: float
    disclaimer: str = EMPLOYMENT_DISCLAIMER
    created_at: datetime


class ToggleCareerStepRequest(BaseModel):
    done: bool
