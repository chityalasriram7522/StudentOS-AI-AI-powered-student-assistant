from datetime import date, timedelta
from typing import Dict, List

from sqlalchemy.orm import Session

from app.models import Document, QuizAttempt, SkillGap, StudyPlan, StudyTask, Topic
from app.schemas.dashboard import DashboardSummary, ProgressResponse


def _compute_streak(done_dates: set[date]) -> int:
    streak = 0
    cursor = date.today()
    while cursor in done_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def get_dashboard_summary(db: Session, user_id: int) -> DashboardSummary:
    today = date.today()
    all_tasks = db.query(StudyTask).filter(StudyTask.user_id == user_id).all()
    today_tasks = [
        {
            "id": t.id,
            "title": t.title,
            "subject": t.subject,
            "duration_min": t.duration_min,
            "status": t.status,
            "task_type": t.task_type,
        }
        for t in all_tasks
        if t.date == today
    ]

    done_tasks = [t for t in all_tasks if t.status == "done"]
    done_dates = {t.date for t in done_tasks}
    completion_pct = round((len(done_tasks) / len(all_tasks)) * 100.0, 1) if all_tasks else 0.0

    nearest_plan = (
        db.query(StudyPlan)
        .filter(StudyPlan.user_id == user_id, StudyPlan.exam_date >= today)
        .order_by(StudyPlan.exam_date.asc())
        .first()
    )
    upcoming_exam = None
    if nearest_plan:
        upcoming_exam = {
            "title": nearest_plan.title,
            "exam_date": nearest_plan.exam_date.isoformat(),
            "days_remaining": (nearest_plan.exam_date - today).days,
        }

    gaps = (
        db.query(SkillGap)
        .filter(SkillGap.user_id == user_id, SkillGap.resolved.is_(False))
        .order_by(SkillGap.created_at.desc())
        .limit(8)
        .all()
    )
    weak_skills = [{"id": g.id, "skill": g.skill, "severity": g.severity} for g in gaps]

    total_documents = db.query(Document).filter(Document.user_id == user_id).count()
    total_quizzes_taken = db.query(QuizAttempt).filter(QuizAttempt.user_id == user_id).count()

    return DashboardSummary(
        today_tasks=today_tasks,
        streak_days=_compute_streak(done_dates),
        completion_pct=completion_pct,
        upcoming_exam=upcoming_exam,
        weak_skills=weak_skills,
        total_documents=total_documents,
        total_quizzes_taken=total_quizzes_taken,
    )


def get_progress(db: Session, user_id: int) -> ProgressResponse:
    tasks = (
        db.query(StudyTask)
        .filter(StudyTask.user_id == user_id)
        .order_by(StudyTask.date.asc())
        .all()
    )
    hours_map: Dict[str, dict] = {}
    for t in tasks:
        key = t.date.isoformat()
        entry = hours_map.setdefault(
            key,
            {"date": key, "label": t.date.strftime("%b %d"), "hours": 0.0, "planned_hours": 0.0},
        )
        hrs = t.duration_min / 60.0
        entry["planned_hours"] = round(entry["planned_hours"] + hrs, 2)
        if t.status == "done":
            entry["hours"] = round(entry["hours"] + hrs, 2)

    study_hours_by_day = [v for _, v in sorted(hours_map.items())[-14:]]

    attempts = (
        db.query(QuizAttempt)
        .filter(QuizAttempt.user_id == user_id)
        .order_by(QuizAttempt.created_at.asc())
        .all()
    )
    quiz_scores_over_time = [
        {
            "attempt": idx + 1,
            "label": f"#{idx + 1} ({a.created_at.strftime('%b %d')})",
            "date": a.created_at.strftime("%Y-%m-%d"),
            "score": a.score,
        }
        for idx, a in enumerate(attempts)
    ]

    gaps = db.query(SkillGap).filter(SkillGap.user_id == user_id, SkillGap.resolved.is_(False)).all()
    skill_gaps = sorted(
        [
            {
                "skill": g.skill,
                "severity": g.severity,
                "weight": 3 if g.severity == "high" else (2 if g.severity == "medium" else 1),
            }
            for g in gaps
        ],
        key=lambda x: -x["weight"],
    )

    topics = db.query(Topic).filter(Topic.user_id == user_id).order_by(Topic.mastery_score.desc()).limit(15).all()
    topic_mastery = [
        {"topic": t.name, "subject": t.subject, "mastery": t.mastery_score}
        for t in topics
    ]

    return ProgressResponse(
        study_hours_by_day=study_hours_by_day,
        quiz_scores_over_time=quiz_scores_over_time,
        skill_gaps=skill_gaps,
        topic_mastery=topic_mastery,
    )
