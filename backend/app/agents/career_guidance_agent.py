from typing import Any, Dict
from sqlalchemy.orm import Session

from app.agents.registry import AgentSpec
from app.models import StudentProfile
from app.schemas.career import CareerGuidanceRequest
from app.tools import career_tools


def run_career_guidance_agent(db: Session, user_id: int, state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Drop-in Career Guidance Agent node:
    - Advises on career paths, role comparisons, and higher-studies vs industry decisions.
    """
    params = state.get("extracted_params", {})
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    target = str(params.get("target_role") or params.get("topic") or "Software Engineer")

    req = CareerGuidanceRequest(
        interests=[target],
        current_skills=profile.skills if profile and profile.skills else [],
        roles_to_compare=[target, "Software Developer", "Full Stack Developer", "Generative AI Developer"],
        branch=profile.branch if profile else None,
        year=profile.year if profile else None,
    )
    guidance = career_tools.generate_career_guidance(req)
    return {
        "summary": (
            f"Recommended path: {guidance.recommended_path} — {guidance.reasoning} "
            "(Advisory guidance only; does not guarantee employment.)"
        ),
        "career_guidance": guidance.model_dump(mode="json"),
    }


AGENT_SPEC = AgentSpec(
    name="career_guidance",
    description=(
        "AI Career Guidance Agent: analyzes interests, skills, and educational background; compares paths "
        "(Software/Java/Frontend/Full Stack/Data Analyst/AI-ML/GenAI/Cloud); and suggests roadmaps, projects, and certifications."
    ),
    handler=run_career_guidance_agent,
    enabled=True,
)
