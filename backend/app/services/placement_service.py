from typing import List

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models import InterviewSession, InterviewTurn, SkillGap
from app.schemas.placement import (
    InterviewSessionOut,
    InterviewTurnOut,
    MockAnswerResponse,
    MockInterviewStartRequest,
    RoadmapRequest,
    RoadmapResponse,
    SkillGapOut,
)
from app.tools import placement_tools


def save_skill_gap(db: Session, user_id: int, skill: str, severity: str = "medium", source: str = "placement") -> SkillGap:
    existing = (
        db.query(SkillGap)
        .filter(SkillGap.user_id == user_id, SkillGap.skill.ilike(skill.strip()), SkillGap.resolved.is_(False))
        .first()
    )
    if existing:
        existing.severity = severity
        db.commit()
        db.refresh(existing)
        return existing

    gap = SkillGap(user_id=user_id, skill=skill.strip(), severity=severity, source=source)
    db.add(gap)
    db.commit()
    db.refresh(gap)
    return gap


def create_roadmap(db: Session, user_id: int, payload: RoadmapRequest) -> RoadmapResponse:
    roadmap = placement_tools.generate_roadmap(
        target_role=payload.target_role,
        current_skills=payload.current_skills,
        weak_areas=payload.weak_areas,
        days=payload.days,
    )
    for gap_name in roadmap.identified_gaps:
        sev = "high" if any(w.lower() in gap_name.lower() for w in payload.weak_areas) else "medium"
        save_skill_gap(db, user_id, gap_name, severity=sev, source="roadmap")
    return roadmap


def start_mock_interview(db: Session, user_id: int, payload: MockInterviewStartRequest) -> InterviewSessionOut:
    first_q = placement_tools.generate_first_question(payload.role, payload.topic, payload.difficulty)
    session = InterviewSession(
        user_id=user_id,
        role=payload.role,
        topic=payload.topic,
        difficulty=payload.difficulty,
        status="active",
    )
    db.add(session)
    db.flush()

    turn1 = InterviewTurn(
        session_id=session.id,
        turn_number=1,
        question=first_q,
    )
    db.add(turn1)
    db.commit()
    db.refresh(session)
    return InterviewSessionOut.model_validate(session)


def submit_mock_answer(db: Session, user_id: int, session_id: int, answer: str) -> MockAnswerResponse:
    session = (
        db.query(InterviewSession)
        .filter(InterviewSession.id == session_id, InterviewSession.user_id == user_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found")
    if session.status != "active":
        raise HTTPException(status_code=400, detail="Interview session is already completed")

    current_turn = (
        db.query(InterviewTurn)
        .filter(InterviewTurn.session_id == session.id, InterviewTurn.answer.is_(None))
        .order_by(InterviewTurn.turn_number.desc())
        .first()
    )
    if not current_turn:
        raise HTTPException(status_code=400, detail="No pending question to answer")

    evaluated = placement_tools.evaluate_answer(
        role=session.role,
        topic=session.topic,
        question=current_turn.question,
        answer=answer,
        turn_number=current_turn.turn_number,
    )
    current_turn.answer = answer
    current_turn.score = evaluated.score
    current_turn.feedback = evaluated.feedback
    current_turn.ideal_answer = evaluated.ideal_answer

    next_turn = InterviewTurn(
        session_id=session.id,
        turn_number=current_turn.turn_number + 1,
        question=evaluated.followup_question,
    )
    db.add(next_turn)
    db.commit()
    db.refresh(current_turn)
    db.refresh(next_turn)

    return MockAnswerResponse(
        evaluated_turn=InterviewTurnOut.model_validate(current_turn),
        next_turn=InterviewTurnOut.model_validate(next_turn),
    )


def finish_mock_interview(db: Session, user_id: int, session_id: int) -> InterviewSessionOut:
    session = (
        db.query(InterviewSession)
        .filter(InterviewSession.id == session_id, InterviewSession.user_id == user_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found")

    answered_turns = [t for t in session.turns if t.score is not None]
    avg_score = round(sum(t.score for t in answered_turns) / len(answered_turns), 2) if answered_turns else 0.0

    turn_dicts = [
        {
            "turn_number": t.turn_number,
            "question": t.question,
            "answer": t.answer,
            "score": t.score,
        }
        for t in session.turns
        if t.answer is not None
    ]
    report = placement_tools.generate_interview_report(session.role, session.topic, turn_dicts)

    for g in report.skill_gaps:
        sev = g.severity if g.severity in ("low", "medium", "high") else "medium"
        save_skill_gap(db, user_id, g.skill, severity=sev, source="mock_interview")

    session.status = "completed"
    session.overall_score = avg_score
    session.report = report.model_dump()
    db.commit()
    db.refresh(session)
    return InterviewSessionOut.model_validate(session)


def list_skill_gaps(db: Session, user_id: int) -> List[SkillGapOut]:
    gaps = (
        db.query(SkillGap)
        .filter(SkillGap.user_id == user_id)
        .order_by(SkillGap.created_at.desc())
        .all()
    )
    return [SkillGapOut.model_validate(g) for g in gaps]


def list_sessions(db: Session, user_id: int) -> List[InterviewSessionOut]:
    sessions = (
        db.query(InterviewSession)
        .filter(InterviewSession.user_id == user_id)
        .order_by(InterviewSession.created_at.desc())
        .all()
    )
    return [InterviewSessionOut.model_validate(s) for s in sessions]
