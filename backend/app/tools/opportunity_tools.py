from app.core.llm import generate_structured
from app.schemas.opportunities import OpportunityMatchResponse, OpportunitySearchRequest


def find_opportunities(payload: OpportunitySearchRequest) -> OpportunityMatchResponse:
    prompt = (
        "You are an Opportunity Finder Agent for college students.\n"
        f"Category filter: {payload.category}\n"
        f"Student Branch/Year: {payload.branch or 'Computer Science'}, {payload.year or '3rd Year'}\n"
        f"Skills: {payload.skills or ['Python', 'Java', 'Web Dev']}\n"
        f"Interests: {payload.interests}\n"
        f"Location Preference: {payload.location_preference}\n\n"
        "Recommend 6 real, well-known recurring internships, hackathons, fellowships, or scholarships "
        "(e.g., GSoC, MLH Fellowships, Amazon WOW / STEP, Smart India Hackathon, Adobe/Microsoft internships, "
        "Kaggle / IEEE / GitHub Campus programs) matched to this student's profile. "
        "Do NOT invent fake application URLs; instead provide accurate `search_keywords`, `typical_timeline`, "
        "`eligibility`, `why_good_fit`, `fit_score` (0-100), and a 3-step `prep_checklist`."
    )
    return generate_structured(prompt, OpportunityMatchResponse)
