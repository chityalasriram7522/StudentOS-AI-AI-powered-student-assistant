from datetime import date, timedelta
from app.tools.planner_tools import generate_deterministic_schedule, reschedule_missed_tasks


def test_schedule_generator_respects_capacity_and_revision_window():
    start = date(2026, 12, 1)
    exam = start + timedelta(days=9)  # 10 days total -> last 2 days (20%) revision
    topics = [
        {"id": 1, "subject": "OS", "name": "Deadlocks", "importance": 5, "estimated_hours": 4.0, "mastery_score": 10.0},
        {"id": 2, "subject": "DBMS", "name": "B+ Trees", "importance": 4, "estimated_hours": 3.0, "mastery_score": 50.0},
        {"id": 3, "subject": "CN", "name": "TCP/IP", "importance": 3, "estimated_hours": 3.0, "mastery_score": 20.0},
    ]
    tasks = generate_deterministic_schedule(topics, start, exam, daily_hours=3.0)
    assert len(tasks) > 0

    study_tasks = [t for t in tasks if t["task_type"] == "study"]
    rev_tasks = [t for t in tasks if t["task_type"] == "revision"]
    assert len(study_tasks) > 0
    assert len(rev_tasks) > 0

    # Revision tasks must fall in the last 20% (days 9 and 10)
    rev_cutoff = start + timedelta(days=8)
    assert all(t["date"] >= rev_cutoff for t in rev_tasks)

    # No day exceeds daily capacity (180 min)
    by_day = {}
    for t in tasks:
        by_day[t["date"]] = by_day.get(t["date"], 0) + t["duration_min"]
    assert all(mins <= 180 for mins in by_day.values())


def test_reschedule_missed_redistributes_and_flags_capacity():
    today = date(2026, 12, 5)
    exam = date(2026, 12, 6)  # 2 days left, 2 hrs/day = 240 min total capacity
    existing = [
        {"id": 1, "topic_id": 1, "title": "Study: Graphs", "subject": "DSA", "date": date(2026, 12, 4), "duration_min": 180, "task_type": "study", "status": "missed"},
        {"id": 2, "topic_id": 2, "title": "Study: Trees", "subject": "DSA", "date": today, "duration_min": 120, "task_type": "study", "status": "pending"},
    ]
    new_tasks, count, exceeded, warning = reschedule_missed_tasks(existing, today=today, exam_date=exam, daily_hours=2.0)
    assert count == 1
    assert len(new_tasks) == 1
    assert new_tasks[0]["date"] >= today
    assert exceeded is True
    assert warning is not None
