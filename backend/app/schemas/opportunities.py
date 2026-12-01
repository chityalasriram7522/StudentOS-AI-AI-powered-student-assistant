from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field

ApplicationStatus = Literal["pending", "applied", "rejected"]


class OpportunitySearchRequest(BaseModel):
    category: str = Field(default="all")  # all | internship | hackathon | scholarship | fellowship
    skills: List[str] = Field(default_factory=list)
    interests: List[str] = Field(default_factory=lambda: ["Software Engineering", "AI"])
    qualifications: Optional[str] = None
    branch: Optional[str] = None
    year: Optional[str] = None
    location_preference: str = Field(default="Remote or India/Global")


class VerifiedOpportunityItem(BaseModel):
    title: str
    category: str
    organization: str
    source_url: str
    verification_status: str  # verified_live | verified_portal
    deadline: str
    eligibility: str
    eligibility_match_summary: str
    fit_score: int = Field(ge=0, le=100)
    application_checklist: List[str] = Field(default_factory=list)


class AIRecommendationItem(BaseModel):
    title: str
    category: str
    verification_status: str = "ai_recommendation"
    target_organizations: str
    search_query: str
    why_good_fit: str
    prep_checklist: List[str] = Field(default_factory=list)


class OpportunityMatchResponse(BaseModel):
    summary: str
    live_search_available: bool
    limitation_notice: Optional[str] = None
    verified_opportunities: List[VerifiedOpportunityItem] = Field(default_factory=list)
    ai_recommendations: List[AIRecommendationItem] = Field(default_factory=list)


class SaveOpportunityRequest(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    category: str = Field(default="internship")
    organization: str = Field(default="")
    source_url: str = Field(default="")
    verification_status: str = Field(default="verified_portal")
    deadline: str = Field(default="Check official portal")
    eligibility: str = Field(default="")
    checklist: List[str] = Field(default_factory=list)
    status: ApplicationStatus = Field(default="pending")
    notes: Optional[str] = None


class UpdateOpportunityStatusRequest(BaseModel):
    status: ApplicationStatus
    notes: Optional[str] = None


class SavedOpportunityOut(BaseModel):
    id: int
    title: str
    category: str
    organization: str
    source_url: str
    verification_status: str
    deadline: str
    eligibility: str
    checklist: List[str] = Field(default_factory=list)
    status: str
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
