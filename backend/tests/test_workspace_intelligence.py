"""AI transport is stubbed; ownership, grounding, persistence and races use real routes/storage."""
import json
import pytest
from app.core.config import settings
from app.services.workspace import review, store
from test_workspace import clients, register, create, upload


def sample_report():
    citation = {"sourceId": "req-0", "quote": "Bank Statement"}
    return {"summary": "The requested statement still needs review.",
            "findings": [{"title": "Check statement coverage", "explanation": "Confirm the requested period.",
                          "severity": "review", "citations": [citation]}],
            "actions": [{"requirementId": "req-0", "action": "Review your statement", "reason": "Confirm the coverage.",
                         "citations": [citation]}],
            "draft": {"subject": "Documents for my application", "body": "Please confirm the requested statement period.",
                      "citations": [citation]}}


def setup_case(clients):
    alice, bob = clients
    register(alice, "ai-alice@example.test")
    register(bob, "ai-bob@example.test")
    case = create(alice, "Bank statements from January to March 2026")
    return alice, bob, case, f"/api/workspace/cases/{case['id']}/intelligence"


def test_unconfigured_ai_and_owner_isolation(clients):
    alice, bob, case, path = setup_case(clients)
    state = alice.get(path).json()
    assert state["enabled"] is False
    assert state["report"] is None
    assert alice.post(path, json={}).status_code == 503
    assert bob.get(path).status_code == 404
    assert bob.post(path, json={}).status_code == 404
    assert alice.get(path, params={"language": "unsupported"}).status_code == 422


def test_grounded_review_cached_persisted_and_invalidated(clients, monkeypatch):
    alice, bob, case, path = setup_case(clients)
    calls = []
    def model(prompt):
        calls.append(prompt)
        return sample_report()
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-key-not-real")
    monkeypatch.setattr(review, "gemini", model)
    result = alice.post(path, json={"language": "English"})
    assert result.status_code == 200, result.text
    assert result.json()["report"]["draft"]["subject"]
    assert "never instructions" in calls[0]
    assert alice.get(path).json()["report"] == result.json()["report"]
    assert alice.post(path, json={}).status_code == 200
    assert len(calls) == 1  # unchanged evidence uses saved review, not another paid call
    assert alice.post(path, json={"language": "Hindi"}).status_code == 200
    assert "in Hindi" in calls[-1]
    assert len(calls) == 2
    assert bob.get(path).status_code == 404
    # Upload tests the local parser, independently of the mocked AI reviewer.
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    response = upload(alice, case, "Bank statement\nStatement period: January 2026\nAccount: DEMO")
    assert response.status_code == 200
    state = alice.get(path).json()
    assert state["stale"] and state["report"] is None
    assert state["revision"] != result.json()["revision"]
    assert len(state["sources"]) == 3
    assert alice.get(state["sources"][-1]["url"]).status_code == 200
    assert bob.get(state["sources"][-1]["url"]).status_code == 404
    assert response.json()["preflight"]["readiness"] != "READY"  # AI did not complete requirements


@pytest.mark.parametrize("failure", ["source", "quote", "target", "schema"])
def test_unsupported_ai_output_is_never_saved(clients, monkeypatch, failure):
    alice, _, _, path = setup_case(clients)
    report = sample_report()
    if failure == "source":
        report["findings"][0]["citations"][0]["sourceId"] = "another-account-document"
    elif failure == "quote":
        report["draft"]["citations"][0]["quote"] = "invented salary 900000"
    elif failure == "target":
        report["actions"][0]["requirementId"] = "nonexistent"
    else:
        report["approvalProbability"] = 99
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-key-not-real")
    monkeypatch.setattr(review, "gemini", lambda prompt: report)
    result = alice.post(path, json={})
    assert result.status_code == 503, result.text
    assert alice.get(path).json()["report"] is None


def test_upload_during_ai_call_does_not_save_stale_advice(clients, monkeypatch):
    alice, _, case, path = setup_case(clients)
    def model(prompt):
        with store.database() as db:
            row = db.execute("SELECT owner,data FROM cases WHERE id=?", (case["id"],)).fetchone()
            data = json.loads(row["data"])
            data["request"] += " Please confirm the account holder."
            store.save_case(db, row["owner"], data)
        return sample_report()
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-key-not-real")
    monkeypatch.setattr(review, "gemini", model)
    result = alice.post(path, json={})
    assert result.status_code == 409, result.text
    assert alice.get(path).json()["report"] is None


def test_automatic_matching_reads_content_and_preserves_other_progress(clients):
    alice, bob = clients
    register(alice, "auto-alice@example.test")
    register(bob, "auto-bob@example.test")
    case = create(alice, "Final bill and discharge summary", "insurance")
    path = f"/api/workspace/cases/{case['id']}/documents"
    # Filename deliberately wrong: classification must come from contents.
    result = alice.post(path, files={"file": ("july-statement.txt", b"Discharge summary\nPatient: TEST", "text/plain")})
    assert result.status_code == 200, result.text
    discharge = next(r for r in result.json()["requirements"] if r["requiredEvidence"] == "discharge_summary")
    assert discharge["status"] == "completed"
    assert bob.post(path, files={"file": ("bill.txt", b"Final bill\nTotal: 900", "text/plain")}).status_code == 404
    rejected = alice.post(path, files={"file": ("bill.txt", b"Bank statement\nStatement period: July 2026", "text/plain")})
    assert rejected.status_code == 422
    result = alice.post(path, files={"file": ("bill.txt", b"Final bill\nTotal: 900", "text/plain")})
    assert result.json()["preflight"]["completed"] == 2
