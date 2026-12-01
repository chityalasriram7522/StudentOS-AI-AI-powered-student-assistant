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
from app.schemas.opportunities import OpportunityItem, OpportunityMatchResponse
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

        r_exp = client.post("/coding/explain", json={"language": "SQL", "code": "SELECT * FROM users;"}, headers=headers)
        assert r_exp.status_code == 200 and len(r_exp.json()["line_by_line"]) == 1

        r_hint = client.post("/coding/hint", json={"language": "Java", "problem_title": "Two Sum", "hint_level": 1}, headers=headers)
        assert r_hint.status_code == 200 and "HashMap" in r_hint.json()["hint"]

        r_quiz = client.post("/coding/quiz", json={"language": "SQL", "topic": "Joins", "num_questions": 3}, headers=headers)
        assert r_quiz.status_code == 200 and r_quiz.json()["title"] == "SQL Joins Quiz"

        r_hist = client.get("/coding/history?language=Java", headers=headers)
        assert r_hist.status_code == 200
        hist = r_hist.json()
        assert len(hist["submissions"]) == 1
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
        assert r4.status_code == 200 and r4.json()["opportunities"][0]["title"] == "Google Summer of Code"
