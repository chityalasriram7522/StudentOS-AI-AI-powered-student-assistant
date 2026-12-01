from typing import Any, Dict
from sqlalchemy.orm import Session

from app.agents.registry import AgentSpec
from app.models import StudentProfile
from app.schemas.opportunities import OpportunitySearchRequest
from app.tools import opportunity_tools


def run_opportunity_finder_agent(db: Session, user_id: int, state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Drop-in Opportunity Finder Agent node:
    - Matches student's branch, year, and skills to curated internships, hackathons, and scholarships.
    """
    params = state.get("extracted_params", {})
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    topic = str(params.get("topic") or "Software Engineering")

    req = OpportunitySearchRequest(
        category="all",
        skills=profile.skills if profile and profile.skills else [topic],
        interests=[topic],
        branch=profile.branch if profile else None,
        year=profile.year if profile else None,
    )
    matches = opportunity_tools.find_opportunities(req)
    return {
        "summary": f"Matched {len(matches.opportunities)} internships, hackathons, and scholarships.",
        "opportunities": matches.model_dump(mode="json"),
    }


AGENT_SPEC = AgentSpec(
    name="opportunity_finder",
    description=(
        "Opportunity Finder Agent: matches students to curated internships, hackathons, fellowships, "
        "and scholarships with fit scores and preparation checklists."
    ),
    handler=run_opportunity_finder_agent,
    enabled=True,
)
