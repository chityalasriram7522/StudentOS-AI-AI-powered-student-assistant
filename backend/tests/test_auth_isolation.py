from unittest.mock import patch
from app.rag import pipeline


def _register_and_headers(client, email: str):
    resp = client.post(
        "/auth/register",
        json={"email": email, "full_name": email.split("@")[0], "password": "password123"},
    )
    assert resp.status_code == 201
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_jwt_auth_and_protected_routes(client):
    assert client.get("/auth/me").status_code == 401
    assert client.get("/dashboard/summary").status_code == 401

    headers = _register_and_headers(client, "alice@uni.edu")
    me = client.get("/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "alice@uni.edu"

    login = client.post("/auth/login", json={"email": "alice@uni.edu", "password": "password123"})
    assert login.status_code == 200
    assert "access_token" in login.json()


def test_user_isolation_across_endpoints_and_vectors(client):
    h_a = _register_and_headers(client, "usera@uni.edu")
    h_b = _register_and_headers(client, "userb@uni.edu")

    # User A creates a syllabus & plan (mocking parse_syllabus)
    from app.schemas.planner import ParsedSyllabusOutput, ParsedTopicItem

    parsed = ParsedSyllabusOutput(
        title="CS",
        topics=[ParsedTopicItem(subject="OS", name="Paging", importance=4, estimated_hours=2.0)],
    )
    with patch("app.tools.planner_tools.parse_syllabus", return_value=parsed):
        t_resp = client.post("/planner/syllabus", json={"title": "CS", "raw_text": "OS: Paging and segmentation"}, headers=h_a)
        assert t_resp.status_code == 201

    p_resp = client.post("/planner/generate", json={"title": "Plan A", "exam_date": "2026-12-20", "daily_hours": 4.0}, headers=h_a)
    assert p_resp.status_code == 201
    task_id = p_resp.json()["tasks"][0]["id"]

    # User B cannot see User A's plan or update User A's task
    assert client.get("/planner/plan", headers=h_b).json() is None
    assert client.patch(f"/planner/tasks/{task_id}", json={"status": "done"}, headers=h_b).status_code == 404

    # Vector isolation
    with patch("app.rag.pipeline.embed_texts", side_effect=lambda texts: [[0.9, 0.1, 0.0] for _ in texts]):
        pipeline.index_document(
            user_id=1,
            document_id=99,
            filename="secret.pdf",
            chunks=[{"chunk_index": 0, "page": 1, "text": "Confidential notes"}],
        )
        assert len(pipeline.retrieve_chunks(user_id=1, query="Confidential", min_similarity=0.5)) == 1
        assert len(pipeline.retrieve_chunks(user_id=2, query="Confidential", min_similarity=0.5)) == 0
