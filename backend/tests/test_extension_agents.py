from unittest.mock import patch

from app.agents.registry import get_enabled_agents
from app.schemas.career import CareerGuidanceResponse, RoleComparisonItem
from app.schemas.coding import CodeReviewResponse, CodingProblemItem, CodingProblemsResponse
from app.schemas.opportunities import OpportunityItem, OpportunityMatchResponse


def _auth_headers(client, email="ext@uni.edu"):
    r = client.post("/auth/register", json={"email": email, "full_name": "Ext User", "password": "password123"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_dropin_agent_registry_discovers_all_six_agents():
    agents = get_enabled_agents()
    for expected in ("placement", "planner", "learning", "coding_mentor", "career_guidance", "opportunity_finder"):
        assert expected in agents


def test_coding_career_and_opportunities_endpoints(client):
    headers = _auth_headers(client)

    mock_problems = CodingProblemsResponse(
        topic="Trees",
        language="Java",
        problems=[
            CodingProblemItem(
                title="Invert Binary Tree",
                difficulty="easy",
                pattern="DFS",
                problem_statement="Invert a binary tree.",
                example_io="[4,2,7] -> [4,7,2]",
                hints=["Swap left and right recursively"],
                expected_complexity="O(n) time, O(h) space",
            )
        ],
    )
    mock_review = CodeReviewResponse(
        score=9.0,
        time_complexity="O(n)",
        space_complexity="O(n)",
        bugs_and_edge_cases=[],
        improvements=["Add null check"],
        refactored_code="class Solution {}",
    )
    mock_career = CareerGuidanceResponse(
        recommended_path="Backend Software Engineer",
        rationale="Strong Java and SQL foundation.",
        role_comparisons=[
            RoleComparisonItem(
                role="Backend Engineer",
                fit_score=90,
                key_skills_needed=["Java", "Spring", "SQL"],
                pros=["High demand"],
                challenges=["System design"],
                entry_projects=["Distributed Cache"],
            )
        ],
        action_plan_90_days=["Month 1: DSA + Spring Boot"],
        higher_studies_vs_job_note="2 years industry experience boosts MS applications.",
    )
    mock_opps = OpportunityMatchResponse(
        summary="Matched 1 top program.",
        opportunities=[
            OpportunityItem(
                title="Google Summer of Code",
                category="internship",
                organization="Google Open Source",
                fit_score=88,
                typical_timeline="Feb-Aug",
                eligibility="University students & OSS contributors",
                why_good_fit="Matches Java & Python skills",
                prep_checklist=["Pick org", "Submit PR", "Draft proposal"],
                search_keywords="Google Summer of Code 2026 organizations",
            )
        ],
    )

    with patch("app.tools.coding_tools.generate_practice_problems", return_value=mock_problems), \
         patch("app.tools.coding_tools.review_code", return_value=mock_review), \
         patch("app.tools.career_tools.generate_career_guidance", return_value=mock_career), \
         patch("app.tools.opportunity_tools.find_opportunities", return_value=mock_opps):
        r1 = client.post("/coding/problems", json={"topic": "Trees", "language": "Java"}, headers=headers)
        assert r1.status_code == 200 and r1.json()["problems"][0]["title"] == "Invert Binary Tree"

        r2 = client.post("/coding/review", json={"language": "Java", "code": "class Solution {}"}, headers=headers)
        assert r2.status_code == 200 and r2.json()["score"] == 9.0

        r3 = client.post("/career/advise", json={"interests": ["Backend"]}, headers=headers)
        assert r3.status_code == 200 and r3.json()["recommended_path"] == "Backend Software Engineer"

        r4 = client.post("/opportunities/match", json={"category": "internship"}, headers=headers)
        assert r4.status_code == 200 and r4.json()["opportunities"][0]["title"] == "Google Summer of Code"
