from datetime import date, datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class ParsedTopicItem(BaseModel):
    subject: str
    name: str
    importance: int = Field(default=3, ge=1, le=5)
    estimated_hours: float = Field(default=2.0, ge=0.5, le=40.0)


class ParsedSyllabusOutput(BaseModel):
    title: str
    topics: List[ParsedTopicItem]


class SyllabusUploadRequest(BaseModel):
    title: str = Field(default="My Syllabus", min_length=1, max_length=255)
    raw_text: str = Field(min_length=10)


class TopicOut(BaseModel):
    id: int
    syllabus_id: Optional[int] = None
    subject: str
    name: str
    importance: int
    estimated_hours: float
    status: str
    mastery_score: float

    model_config = {"from_attributes": True}


class GeneratePlanRequest(BaseModel):
    title: str = Field(default="Study Plan", max_length=255)
    exam_date: date
    daily_hours: float = Field(default=4.0, ge=0.5, le=16.0)
    syllabus_id: Optional[int] = None
    topic_ids: Optional[List[int]] = None


class StudyTaskOut(BaseModel):
    id: int
    plan_id: int
    topic_id: Optional[int] = None
    title: str
    subject: str
    date: date
    duration_min: int
    task_type: str
    status: str
    reminder_note: Optional[str] = None

    model_config = {"from_attributes": True}


class StudyPlanOut(BaseModel):
    id: int
    title: str
    exam_date: date
    daily_hours: float
    start_date: date
    end_date: date
    status: str
    created_at: datetime
    tasks: List[StudyTaskOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class UpdateTaskRequest(BaseModel):
    status: Literal["pending", "done", "missed", "rescheduled"]


class RescheduleResponse(BaseModel):
    plan_id: int
    rescheduled_count: int
    capacity_exceeded: bool
    warning: Optional[str] = None
    tasks: List[StudyTaskOut]
