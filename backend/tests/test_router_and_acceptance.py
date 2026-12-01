from datetime import date, timedelta
from unittest.mock import MagicMock, patch

from app.agents.orchestrator import ExtractedParamsSchema, RouterDecisionSchema
from app.core.llm import generate_structured
from app.schemas.placement import RoadmapMilestone, RoadmapResponse
from app.schemas.planner import ParsedSyllabusOutput, ParsedTopicItem
from app.tools.learning_tools import GeneratedQuizSchema, QuizQuestionSchema


def _auth_headers(client, email="demo@uni.edu"):
    r = client.post("/auth/register", json={"email": email, "full_name": "Demo Student", "password": "password123"})
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_router_json_repair_on_invalid_json():
    bad_resp = MagicMock(text="{not valid json")
    good_resp = MagicMock(
        text='{"intent": "study", "agents": ["planner"], "extracted_params": {"days": 7}, "needs_clarification": false, "clarification_question": null}'
    )
    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = [bad_resp, good_resp]

    with patch("app.core.llm._get_client", return_value=mock_client):
        parsed = generate_structured("Route this", RouterDecisionSchema)
        assert parsed.intent == "study"
        assert parsed.agents == ["planner"]
        assert parsed.extracted_params.days == 7


def test_acceptance_a_java_interview_flow(client):
    headers = _auth_headers(client, "java@uni.edu")
    decision = RouterDecisionSchema(
        intent="interview_prep",
        agents=["placement", "planner", "learning"],
        extracted_params=ExtractedParamsSchema(days=7, topic="Java", weak_area="DSA", hours_per_day=3.0),
    )
    roadmap = RoadmapResponse(
        target_role="Java Software Engineer",
        milestones=[
            RoadmapMilestone(
                phase="Days 1-3",
                focus="DSA Core",
                tasks=["Arrays & Hashing", "Trees & Graphs"],
                practice_problems=["Two Sum (Easy)", "Binary Tree Level Order (Medium)"],
            )
        ],
        identified_gaps=["DSA", "Dynamic Programming"],
    )
    quiz = GeneratedQuizSchema(
        title="Java & DSA Diagnostic Quiz",
        questions=[
            QuizQuestionSchema(
                question=f"DSA Question {i}?",
                options=["O(1)", "O(n)", "O(log n)", "O(n^2)"],
                correct_option=0,
                explanation="HashMap lookup is O(1) average.",
            )
            for i in range(5)
        ],
    )

    with patch("app.agents.orchestrator._parse_router_decision", return_value=decision), \
         patch("app.tools.placement_tools.generate_roadmap", return_value=roadmap), \
         patch("app.tools.placement_tools.generate_questions", return_value=["What is HashMap collision handling?"]), \
         patch("app.tools.learning_tools.explain_concept", return_value="DSA fundamentals explained."), \
         patch("app.tools.learning_tools.generate_quiz_questions", return_value=quiz), \
         patch("app.agents.orchestrator.generate_text", return_value="7-Day Java & DSA Interview Plan with daily tasks and quiz."):
        resp = client.post(
            "/chat",
            json={"message": "I have a Java interview next week. I know basic Java but I am weak in DSA. Prepare me."},
            headers=headers,
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["agents_used"] == ["placement", "planner", "learning"]
        assert "plan" in body["artifacts"]["planner"]
        assert len(body["artifacts"]["placement"]["practice_questions"]) >= 1
        assert "quiz" in body["artifacts"]["learning"]

    # Verify plan & skill gaps persisted in DB
    plan = client.get("/planner/plan", headers=headers).json()
    assert plan is not None and len(plan["tasks"]) > 0
    gaps = client.get("/placement/skill-gaps", headers=headers).json()
    assert len(gaps) >= 1


def test_acceptance_b_five_subjects_twenty_days_reschedule(client):
    headers = _auth_headers(client, "sem@uni.edu")
    parsed = ParsedSyllabusOutput(
        title="5 Subjects Semester",
        topics=[
            ParsedTopicItem(subject=f"Subject {i}", name=f"Core Module {i}", importance=5 - (i % 3), estimated_hours=6.0)
            for i in range(1, 6)
        ],
    )
    with patch("app.tools.planner_tools.parse_syllabus", return_value=parsed):
        s_resp = client.post(
            "/planner/syllabus",
            json={"title": "5 Subjects", "raw_text": "S1, S2, S3, S4, S5 full syllabus topics"},
            headers=headers,
        )
        assert s_resp.status_code == 201
        assert len(s_resp.json()) == 5

    exam_date = (date.today() + timedelta(days=19)).isoformat()
    p_resp = client.post(
        "/planner/generate",
        json={"title": "20-Day Semester Plan", "exam_date": exam_date, "daily_hours": 4.0},
        headers=headers,
    )
    assert p_resp.status_code == 201
    tasks = p_resp.json()["tasks"]
    assert len(tasks) > 0

    # Mark one task missed and reschedule
    first_id = tasks[0]["id"]
    m_resp = client.patch(f"/planner/tasks/{first_id}", json={"status": "missed"}, headers=headers)
    assert m_resp.status_code == 200 and m_resp.json()["status"] == "missed"

    r_resp = client.post("/planner/reschedule", headers=headers)
    assert r_resp.status_code == 200
    assert r_resp.json()["rescheduled_count"] == 1


def test_acceptance_c_pdf_rag_cited_and_not_found(client):
    headers = _auth_headers(client, "rag@uni.edu")

    with patch("app.services.learning_service.extract_pdf_pages", return_value=[(1, "B+ Trees maintain sorted data and allow O(log n) searches.")]), \
         patch("app.rag.pipeline.embed_texts", side_effect=lambda texts: [[1.0, 0.0, 0.0] for _ in texts]):
        up = client.post(
            "/learning/documents",
            files={"file": ("dbms.pdf", b"%PDF-1.4 mock content", "application/pdf")},
            headers=headers,
        )
        assert up.status_code == 201
        doc_id = up.json()["id"]

        with patch("app.tools.learning_tools.answer_from_context", return_value="B+ Trees allow O(log n) searches [dbms.pdf, p.1]."):
            ask_ok = client.post(
                "/learning/ask",
                json={"question": "What is the search complexity of B+ Trees?", "document_id": doc_id},
                headers=headers,
            )
            assert ask_ok.status_code == 200
            assert ask_ok.json()["found"] is True
            assert len(ask_ok.json()["citations"]) >= 1

    # Weak retrieval (orthogonal embedding) -> "not found in your materials"
    with patch("app.rag.pipeline.embed_texts", return_value=[[0.0, 1.0, 0.0]]):
        ask_miss = client.post(
            "/learning/ask",
            json={"question": "What is quantum chromodynamics?", "document_id": doc_id},
            headers=headers,
        )
        assert ask_miss.status_code == 200
        assert ask_miss.json()["found"] is False
        assert "not found in your materials" in ask_miss.json()["answer"].lower()


def test_learning_txt_docx_and_explain_endpoint(client):
    headers = _auth_headers(client, "txtuser@uni.edu")

    with patch("app.rag.pipeline.embed_texts", side_effect=lambda texts: [[1.0, 0.0, 0.0] for _ in texts]):
        up_txt = client.post(
            "/learning/documents",
            files={"file": ("notes.txt", b"Merge Sort divides an array in half and takes O(n log n) time.", "text/plain")},
            headers=headers,
        )
        assert up_txt.status_code == 201
        doc_id = up_txt.json()["id"]

        with patch("app.tools.learning_tools.explain_concept", return_value="Merge Sort splits and merges sorted halves."):
            exp = client.post(
                "/learning/explain",
                json={"topic": "Merge Sort", "document_id": doc_id, "level": "beginner"},
                headers=headers,
            )
            assert exp.status_code == 200
            assert exp.json()["grounded_in_document"] is True
            assert len(exp.json()["citations"]) >= 1
