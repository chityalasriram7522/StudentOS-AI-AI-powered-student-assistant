from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=6, max_length=128)
    branch: Optional[str] = None
    year: Optional[str] = None
    daily_study_hours: float = Field(default=4.0, ge=0.5, le=16.0)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class StudentProfileOut(BaseModel):
    branch: Optional[str] = None
    year: Optional[str] = None
    skills: List[str] = Field(default_factory=list)
    goals: Optional[str] = None
    daily_study_hours: float = 4.0

    model_config = {"from_attributes": True}


class StudentProfileUpdate(BaseModel):
    branch: Optional[str] = None
    year: Optional[str] = None
    skills: Optional[List[str]] = None
    goals: Optional[str] = None
    daily_study_hours: Optional[float] = Field(default=None, ge=0.5, le=16.0)


class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    is_active: bool
    created_at: datetime
    profile: Optional[StudentProfileOut] = None

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
