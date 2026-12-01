from app.core.cache import make_cache_key, ttl_cache_get, ttl_cache_set
from app.core.llm import generate_structured
from app.schemas.career import (
    CareerGuidanceLLMOutput,
    CareerGuidanceRequest,
    SUPPORTED_CAREER_PATHS,
)


def generate_career_guidance(payload: CareerGuidanceRequest) -> CareerGuidanceLLMOutput:
    cache_key = make_cache_key("career_guidance_v2", payload.model_dump())
    cached = ttl_cache_get(cache_key)
    if cached is not None:
        return cached

    roles = payload.roles_to_compare or SUPPORTED_CAREER_PATHS[:4]
    prompt = (
        "You are an objective AI Career Guidance Advisor for students.\n"
        f"Educational Background: Branch={payload.branch or 'CS/Engineering'}, Year={payload.year or 'Undergrad'}, "
        f"Notes={payload.education_background or 'Standard STEM curriculum'}\n"
        f"Interests: {payload.interests}\n"
        f"Current Skills: {payload.current_skills}\n"
        f"Goal Type: {payload.goal_type}\n"
        f"Canonical Career Paths Available: {SUPPORTED_CAREER_PATHS}\n"
        f"Roles to Compare: {roles}\n\n"
        "STRICT RULES:\n"
        "- NEVER guarantee employment or placement.\n"
        "- recommended_path: pick the strongest match from the roles/canonical paths.\n"
        "- reasoning: explain clearly in 2-3 sentences WHY it fits their background, skills, and interests.\n"
        "- background_analysis: 2 sentences analyzing how their branch/year/coursework supports this path.\n"
        "- strengths: 3-4 concrete strengths; skill_gaps: 3-4 missing skills.\n"
        "- role_comparisons: evaluate each requested role with fit_score (0-100), 1-sentence reasoning, max 4 key_skills_needed, max 2 pros, max 2 challenges.\n"
        "- roadmap_steps: 5 sequential learning milestones (phase, title, 1-sentence details, done=false).\n"
        "- recommended_projects: 3 practical portfolio projects (title, skills_practiced, 1-sentence description).\n"
        "- recommended_certifications: 3 relevant industry certifications (name, provider, level, 1-sentence why_relevant)."
    )
    res = generate_structured(prompt, CareerGuidanceLLMOutput, temperature=0.15, max_output_tokens=2200)
    ttl_cache_set(cache_key, res, ttl_seconds=300)
    return res
