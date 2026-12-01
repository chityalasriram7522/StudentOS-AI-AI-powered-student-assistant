from typing import List, Optional
from pydantic import BaseModel, Field


class OpportunitySearchRequest(BaseModel):
    category: str = Field(default="all")  # all | internship | hackathon | scholarship
    skills: List[str] = Field(default_factory=list)
    interests: List[str] = Field(default_factory=lambda: ["Software Engineering", "AI"])
    branch: Optional[str] = None
    year: Optional[str] = None
    location_preference: str = Field(default="Remote or India/Global")


class OpportunityItem(BaseModel):
    title: str
    category: str  # internship | hackathon | scholarship
    organization: str
    fit_score: int = Field(ge=0, le=100)
    typical_timeline: str
    eligibility: str
    why_good_fit: str
    prep_checklist: List[str]
    search_keywords: str


class OpportunityMatchResponse(BaseModel):
    summary: str
    opportunities: List[OpportunityItem]
