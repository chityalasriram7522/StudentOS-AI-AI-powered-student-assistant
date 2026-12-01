from unittest.mock import patch

from app.agents.registry import get_enabled_agents
from app.schemas.career import (
    CareerGuidanceLLMOutput,
    CertificationRecommendation,
    ProjectRecommendation,
    RoadmapStepItem,
    RoleComparisonItem,
)
from app.schemas.coding import (
    CodeExplainResponse,
    CodeReviewResponse,
    CodingProblemItem,
    CodingProblemsResponse,
    ErrorDetail,
    HintResponse,
    LineExplanation,
    RecommendedExercise,
)
from app.schemas.opportunities import (
    AIRecommendationItem,
    OpportunityMatchResponse,
    VerifiedOpportunityItem,
)
from app.tools.learning_tools import GeneratedQuizSchema, QuizQuestionSchema


def _auth_headers(client, email="ext@uni.edu"):
    r = client.post("/auth/register", json={"email": email, "full_name": "Ext User", "password": "password123"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_dropin_agent_registry_discovers_all_six_agents():
    agents = get_enabled_agents()
    for expected in ("placement", "planner", "learning", "coding_mentor", "career_guidance", "opportunity_finder"):
        assert expected in agents


def test_coding_mentor_full_module4_and_other_extensions(client):
    headers = _auth_headers(client)

    mock_problems = CodingProblemsResponse(
        topic="Trees",
        language="Java",
        problems=[
            CodingProblemItem(
                title="Invert Binary Tree",
                difficulty="beginner",
                pattern="DFS",
                problem_statement="Invert a binary tree.",
                example_io="[4,2,7] -> [4,7,2]",
                hints=["Swap left and right recursively", "Handle null base case"],
                expected_complexity="O(n) time, O(h) space",
                solution_code="class Solution {}",
            )
        ],
    )
    mock_review = CodeReviewResponse(
        score=5.5,
        passed=False,
        time_complexity="O(n)",
        space_complexity="O(n)",
        syntax_errors=[ErrorDetail(issue="Missing declaration for complement", why_it_occurred="Variable was used before int complement = ...")],
        logical_errors=[],
        bugs_and_edge_cases=["Missing complement declaration"],
        line_by_line=[LineExplanation(line_number=1, code_snippet="class Solution {", explanation="Declares Solution class")],
        expected_output_trace="nums=[2,7], target=9 -> [0,1]",
        improvements=["Declare int complement = target - nums[i];"],
        weakness_tag="Variable Scope",
        refactored_code="class Solution {\n  // fixed\n}",
    )
    mock_explain = CodeExplainResponse(
        overview="Selects department headcounts.",
        line_by_line=[LineExplanation(line_number=1, code_snippet="SELECT ...", explanation="Selects columns")],
        example_walkthrough="Returns Engineering: 5",
    )
    mock_hint = HintResponse(
        hint="Store previously seen numbers in a HashMap.",
        mini_example="seen = {2: 0}; target - 7 = 2 -> found!",
        guiding_question="What key lets you check if the needed pair exists in O(1)?",
    )
    mock_quiz = GeneratedQuizSchema(
        title="SQL Joins Quiz",
        questions=[
            QuizQuestionSchema(question="What does LEFT JOIN keep?", options=["Left rows", "Right only", "None", "Duplicates"], correct_option=0, explanation="Keeps all left rows.")
            for _ in range(3)
        ],
    )
    mock_recs = [
        RecommendedExercise(
            title="Variable Scope Warmup",
            language="Java",
            difficulty="beginner",
            target_weakness="Variable Scope",
            reason="Strengthens declaration rules.",
        )
    ]
    mock_career = CareerGuidanceLLMOutput(
        recommended_path="Java Developer",
        reasoning="Matches your Java, SQL, and CSE background.",
        background_analysis="3rd Year CSE coursework in DBMS and OS aligns well.",
        strengths=["Java", "SQL"],
        skill_gaps=["Spring Boot", "Docker"],
        role_comparisons=[
            RoleComparisonItem(
                role="Java Developer",
                fit_score=90,
                reasoning="Strong Java foundation.",
                key_skills_needed=["Java", "Spring Boot", "SQL"],
                pros=["High enterprise demand"],
                challenges=["System design"],
            )
        ],
        roadmap_steps=[
            RoadmapStepItem(phase="Weeks 1-2", title="Spring Boot REST APIs", details="Build CRUD APIs with JPA", done=False),
            RoadmapStepItem(phase="Weeks 3-4", title="Docker & Testing", details="Containerize and test services", done=False),
        ],
        recommended_projects=[
            ProjectRecommendation(title="Campus API Gateway", skills_practiced=["Java", "Spring Boot"], description="Build a rate-limited REST backend.")
        ],
        recommended_certifications=[
            CertificationRecommendation(name="Oracle Java SE Programmer", provider="Oracle", level="Associate", why_relevant="Validates core Java mastery.")
        ],
    )
    mock_opps = OpportunityMatchResponse(
        summary="Found 1 verified portal and 1 AI recommendation.",
        live_search_available=False,
        limitation_notice="Live opportunity search API is not configured; showing verified portals.",
        verified_opportunities=[
            VerifiedOpportunityItem(
                title="Google Summer of Code (GSoC)",
                category="internship",
                organization="Google Open Source",
                source_url="https://summerofcode.withgoogle.com/",
                verification_status="verified_portal",
                deadline="Check official portal for current cycle dates",
                eligibility="18+ students and open-source beginners",
                eligibility_match_summary="Matches Java & Python skills",
                fit_score=88,
                application_checklist=["Pick org", "Submit PR", "Draft proposal"],
            )
        ],
        ai_recommendations=[
            AIRecommendationItem(
                title="AI Backend Intern Search Strategy",
                category="internship",
                target_organizations="Cloud & Developer Tooling Startups",
                search_query="Java OR Python software intern remote 2026",
                why_good_fit="Aligns with Java and Python experience.",
                prep_checklist=["Update resume", "Prepare 2 projects", "Apply via company careers"],
            )
        ],
    )

    with patch("app.tools.coding_tools.generate_practice_problems", return_value=mock_problems), \
         patch("app.tools.coding_tools.review_code", return_value=mock_review), \
         patch("app.tools.coding_tools.explain_code_line_by_line", return_value=mock_explain), \
         patch("app.tools.coding_tools.get_teacher_hint", return_value=mock_hint), \
         patch("app.tools.learning_tools.generate_quiz_questions", return_value=mock_quiz), \
         patch("app.tools.coding_tools.recommend_exercises_for_weaknesses", return_value=mock_recs), \
         patch("app.tools.career_tools.generate_career_guidance", return_value=mock_career), \
         patch("app.tools.opportunity_tools.find_opportunities", return_value=mock_opps):
        r1 = client.post("/coding/problems", json={"topic": "Trees", "language": "Java", "difficulty": "beginner"}, headers=headers)
        assert r1.status_code == 200 and r1.json()["problems"][0]["title"] == "Invert Binary Tree"

        r2 = client.post("/coding/review", json={"language": "Java", "problem_title": "Two Sum", "code": "class Solution {}"}, headers=headers)
        assert r2.status_code == 200 and r2.json()["score"] == 5.5 and len(r2.json()["syntax_errors"]) == 1

        # Second mistake on same weakness triggers repeated_mistakes + targeted_exercises
        r2_repeat = client.post("/coding/review", json={"language": "Java", "problem_title": "Three Sum", "code": "class Solution {}"}, headers=headers)
        assert r2_repeat.status_code == 200
        assert r2_repeat.json()["repeated_mistakes"][0]["weakness"] == "Variable Scope"
        assert r2_repeat.json()["repeated_mistakes"][0]["count"] == 2
        assert len(r2_repeat.json()["targeted_exercises"]) == 1

        r_exp = client.post("/coding/explain", json={"language": "SQL", "code": "SELECT * FROM users;"}, headers=headers)
        assert r_exp.status_code == 200 and len(r_exp.json()["line_by_line"]) == 1

        r_hint = client.post("/coding/hint", json={"language": "Java", "problem_title": "Two Sum", "hint_level": 1}, headers=headers)
        assert r_hint.status_code == 200 and "HashMap" in r_hint.json()["hint"]

        r_quiz = client.post("/coding/quiz", json={"language": "SQL", "topic": "Joins", "num_questions": 3}, headers=headers)
        assert r_quiz.status_code == 200 and r_quiz.json()["title"] == "SQL Joins Quiz"

        r_hist = client.get("/coding/history?language=Java", headers=headers)
        assert r_hist.status_code == 200
        hist = r_hist.json()
        assert len(hist["submissions"]) == 2
        assert hist["repeated_mistakes"][0]["weakness"] == "Variable Scope"
        assert "Variable Scope" in hist["weaknesses"]
        assert hist["recommendations"][0]["title"] == "Variable Scope Warmup"

        r3 = client.post("/career/advise", json={"interests": ["Backend"], "roles_to_compare": ["Java Developer", "Cloud Engineer"]}, headers=headers)
        assert r3.status_code == 200
        career_body = r3.json()
        assert career_body["recommended_path"] == "Java Developer"
        assert "not guarantee employment" in career_body["disclaimer"].lower()
        assert career_body["progress_pct"] == 0.0

        r3_step = client.patch(f"/career/plan/{career_body['id']}/steps/0", json={"done": True}, headers=headers)
        assert r3_step.status_code == 200 and r3_step.json()["progress_pct"] == 50.0

        r4 = client.post("/opportunities/match", json={"category": "internship"}, headers=headers)
        assert r4.status_code == 200
        opp_body = r4.json()
        assert opp_body["live_search_available"] is False
        assert len(opp_body["verified_opportunities"]) == 1
        assert opp_body["ai_recommendations"][0]["verification_status"] == "ai_recommendation"

        # Save opportunity and mark pending -> applied -> rejected
        save_r = client.post(
            "/opportunities/saved",
            json={
                "title": "Google Summer of Code (GSoC)",
                "category": "internship",
                "organization": "Google Open Source",
                "source_url": "https://summerofcode.withgoogle.com/",
                "verification_status": "verified_portal",
                "deadline": "Check official portal",
                "checklist": ["Pick org"],
                "status": "pending",
            },
            headers=headers,
        )
        assert save_r.status_code == 201 and save_r.json()["status"] == "pending"
        saved_id = save_r.json()["id"]

        upd_r = client.patch(f"/opportunities/saved/{saved_id}", json={"status": "applied"}, headers=headers)
        assert upd_r.status_code == 200 and upd_r.json()["status"] == "applied"

        list_r = client.get("/opportunities/saved", headers=headers)
        assert list_r.status_code == 200 and len(list_r.json()) == 1
