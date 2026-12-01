from app.core.llm import generate_structured
from app.schemas.career import CareerGuidanceRequest, CareerGuidanceResponse


def generate_career_guidance(payload: CareerGuidanceRequest) -> CareerGuidanceResponse:
    prompt = (
        "You are a senior Career Guidance Counselor for university STEM students.\n"
        f"Student Branch/Year: {payload.branch or 'CS/Engineering'}, {payload.year or 'Undergrad'}\n"
        f"Interests: {payload.interests}\n"
        f"Current Skills: {payload.current_skills}\n"
        f"Preferred Goal Type: {payload.goal_type}\n"
        f"Roles to Compare: {payload.roles_to_compare}\n\n"
        "Compare the roles objectively with fit_score (0-100), key_skills_needed, pros, challenges, "
        "and portfolio entry_projects. Provide a recommended_path, clear rationale, "
        "a concrete 90-day action plan, and a higher_studies_vs_job_note."
    )
    return generate_structured(prompt, CareerGuidanceResponse)
