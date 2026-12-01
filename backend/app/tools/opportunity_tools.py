from app.core.cache import make_cache_key, ttl_cache_get, ttl_cache_set
from app.core.llm import generate_structured
from app.schemas.opportunities import OpportunityMatchResponse, OpportunitySearchRequest


def find_opportunities(payload: OpportunitySearchRequest) -> OpportunityMatchResponse:
    cache_key = make_cache_key("opportunities", payload.model_dump())
    cached = ttl_cache_get(cache_key)
    if cached is not None:
        return cached

    prompt = (
        "You are an Opportunity Finder Agent for college students.\n"
        f"Category filter: {payload.category}\n"
        f"Student Branch/Year: {payload.branch or 'Computer Science'}, {payload.year or '3rd Year'}\n"
        f"Skills: {payload.skills or ['Python', 'Java', 'Web Dev']}\n"
        f"Interests: {payload.interests}\n"
        f"Location Preference: {payload.location_preference}\n\n"
        "Recommend 4-5 real, well-known recurring internships, hackathons, fellowships, or scholarships "
        "matched to this student's profile. Be strictly accurate and concise:\n"
        "- summary: 1 crisp sentence\n"
        "- Do NOT invent fake URLs; give exact search_keywords, typical_timeline, short eligibility (1 line), "
        "why_good_fit (1 sentence), realistic fit_score (0-100), and 3 short 1-line prep_checklist steps."
    )
    res = generate_structured(prompt, OpportunityMatchResponse, temperature=0.15)
    ttl_cache_set(cache_key, res, ttl_seconds=300)
    return res
