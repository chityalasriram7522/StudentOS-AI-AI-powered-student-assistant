from datetime import date, timedelta
from typing import Any, List, Optional, Tuple

from app.core.llm import generate_structured
from app.schemas.planner import ParsedSyllabusOutput


def parse_syllabus(raw_text: str, title: str = "My Syllabus") -> ParsedSyllabusOutput:
    prompt = (
        f"Syllabus Title: {title}\n"
        "Extract all subjects and topics from the following syllabus text. "
        "Assign each topic an importance score from 1 (low) to 5 (critical) and realistic estimated_hours (0.5 to 20.0).\n\n"
        f"Syllabus:\n{raw_text[:20000]}"
    )
    return generate_structured(prompt, ParsedSyllabusOutput)


def generate_deterministic_schedule(
    topics: List[dict[str, Any]],
    start_date: date,
    exam_date: date,
    daily_hours: float,
) -> List[dict[str, Any]]:
    """
    Deterministic scheduling engine:
    - Respects days until exam and daily_hours capacity.
    - Reserves the last 20% of days for revision slots + reminders.
    - Prioritizes higher importance and lower mastery_score topics first.
    """
    if exam_date < start_date:
        exam_date = start_date

    total_days = (exam_date - start_date).days + 1
    daily_cap_min = max(30, int(round(daily_hours * 60)))

    if total_days >= 3:
        revision_days = max(1, int(round(total_days * 0.2)))
        study_days = total_days - revision_days
    elif total_days == 2:
        revision_days = 1
        study_days = 1
    else:
        revision_days = 0
        study_days = 1

    # Sort topics: highest importance first, lowest mastery first
    ordered_topics = sorted(
        topics,
        key=lambda t: (-int(t.get("importance", 3)), float(t.get("mastery_score", 0.0))),
    )

    tasks: List[dict[str, Any]] = []
    day_remaining = [daily_cap_min for _ in range(study_days)]
    current_day_idx = 0

    for topic in ordered_topics:
        remaining_min = max(30, int(round(float(topic.get("estimated_hours", 2.0)) * 60)))
        while remaining_min > 0 and current_day_idx < study_days:
            avail = day_remaining[current_day_idx]
            if avail < 20:
                current_day_idx += 1
                continue
            alloc = min(remaining_min, avail, 120)
            task_date = start_date + timedelta(days=current_day_idx)
            tasks.append(
                {
                    "topic_id": topic.get("id"),
                    "title": f"Study: {topic['name']}",
                    "subject": topic.get("subject", "General"),
                    "date": task_date,
                    "duration_min": alloc,
                    "task_type": "study",
                    "status": "pending",
                    "reminder_note": f"Focus on {topic['name']} (importance {topic.get('importance', 3)}/5)",
                }
            )
            day_remaining[current_day_idx] -= alloc
            remaining_min -= alloc
            if day_remaining[current_day_idx] < 20:
                current_day_idx += 1

    # Revision slots in the last 20% of timeline
    if revision_days > 0 and ordered_topics:
        for r_idx in range(revision_days):
            rev_date = start_date + timedelta(days=study_days + r_idx)
            used_min = 0
            topic_cursor = r_idx % len(ordered_topics)
            # Fill up to daily capacity with high-priority revision blocks
            while used_min < daily_cap_min:
                t = ordered_topics[topic_cursor % len(ordered_topics)]
                alloc = min(60, daily_cap_min - used_min)
                if alloc < 20:
                    break
                tasks.append(
                    {
                        "topic_id": t.get("id"),
                        "title": f"Revision: {t['name']}",
                        "subject": t.get("subject", "General"),
                        "date": rev_date,
                        "duration_min": alloc,
                        "task_type": "revision",
                        "status": "pending",
                        "reminder_note": f"Revision reminder: active recall & practice for {t['name']}",
                    }
                )
                used_min += alloc
                topic_cursor += 1
                if topic_cursor - (r_idx % len(ordered_topics)) >= len(ordered_topics):
                    break

    return tasks


def reschedule_missed_tasks(
    existing_tasks: List[dict[str, Any]],
    today: date,
    exam_date: date,
    daily_hours: float,
) -> Tuple[List[dict[str, Any]], int, bool, Optional[str]]:
    """
    Redistributes missed tasks across remaining days [today .. exam_date].
    Returns (new_tasks_to_create, rescheduled_count, capacity_exceeded, warning).
    """
    missed = [t for t in existing_tasks if t["status"] == "missed"]
    if not missed:
        return [], 0, False, None

    end_day = max(today, exam_date)
    num_days = (end_day - today).days + 1
    daily_cap_min = max(30, int(round(daily_hours * 60)))

    # Calculate already committed pending minutes per day
    committed: dict[date, int] = {}
    for t in existing_tasks:
        if t["status"] in ("pending", "done") and t["date"] >= today:
            committed[t["date"]] = committed.get(t["date"], 0) + int(t["duration_min"])

    day_dates = [today + timedelta(days=i) for i in range(num_days)]
    day_free = {d: max(0, daily_cap_min - committed.get(d, 0)) for d in day_dates}

    total_free = sum(day_free.values())
    total_missed_min = sum(int(t["duration_min"]) for t in missed)
    capacity_exceeded = total_missed_min > total_free

    new_tasks: List[dict[str, Any]] = []
    for idx, m in enumerate(missed):
        # Find first day with enough free capacity, else spread round-robin
        chosen_day: Optional[date] = None
        for d in day_dates:
            if day_free[d] >= int(m["duration_min"]):
                chosen_day = d
                day_free[d] -= int(m["duration_min"])
                break
        if chosen_day is None:
            # Spread onto day with most free capacity
            chosen_day = max(day_dates, key=lambda d: day_free[d])
            day_free[chosen_day] = max(0, day_free[chosen_day] - int(m["duration_min"]))

        new_tasks.append(
            {
                "topic_id": m.get("topic_id"),
                "title": f"[Rescheduled] {m['title'].replace('[Rescheduled] ', '')}",
                "subject": m.get("subject", "General"),
                "date": chosen_day,
                "duration_min": int(m["duration_min"]),
                "task_type": m.get("task_type", "study"),
                "status": "pending",
                "reminder_note": f"Rescheduled from {m['date']}",
            }
        )

    warning = None
    if capacity_exceeded:
        warning = (
            f"Daily capacity exceeded: {total_missed_min} missed minutes exceed "
            f"{total_free} remaining available minutes before {end_day}."
        )

    return new_tasks, len(missed), capacity_exceeded, warning
