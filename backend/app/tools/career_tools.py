from app.core.cache import make_cache_key, ttl_cache_get, ttl_cache_set
from app.core.llm import generate_structured
from app.schemas.career import CareerGuidanceRequest, CareerGuidanceResponse


def generate_career_guidance(payload: CareerGuidanceRequest) -> CareerGuidanceResponse:
    cache_key = make_cache_key("career_guidance", payload.model_dump())
    cached = ttl_cache_get(cache_key)
    if cached is not None:
        return cached

    prompt = (
        "You are a senior Career Guidance Counselor for university STEM students.\n"
        f"Student Branch/Year: {payload.branch or 'CS/Engineering'}, {payload.year or 'Undergrad'}\n"
        f"Interests: {payload.interests}\n"
        f"Current Skills: {payload.current_skills}\n"
        f"Preferred Goal Type: {payload.goal_type}\n"
        f"Roles to Compare: {payload.roles_to_compare}\n\n"
        "KEEP OUTPUT CRISP, REALISTIC & SCANNABLE:\n"
        "- rationale: max 2 sentences\n"
        "- higher_studies_vs_job_note: max 2 sentences\n"
        "- per role: realistic fit_score (0-100), max 4 key_skills_needed, max 2 short pros, max 2 short challenges, max 2 concrete entry_projects\n"
        "- action_plan_90_days: exactly 3 concise steps (Days 1-30, 31-60, 61-90)."
    )
    res = generate_structured(prompt, CareerGuidanceResponse, temperature=0.15)
    ttl_cache_set(cache_key, res, ttl_seconds=300)
    return res
