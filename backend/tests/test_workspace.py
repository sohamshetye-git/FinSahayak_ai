"""Integration tests for account isolation and persistent document workflows."""
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.api import workspace_routes as routes
from app.services.workspace import store
from app.core.config import settings


@pytest.fixture
def clients(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    monkeypatch.setattr(store, "ROOT", tmp_path)
    monkeypatch.setattr(routes, "ROOT", tmp_path)
    with store.database() as db:
        db.executescript("""
          CREATE TABLE accounts(id TEXT PRIMARY KEY,email TEXT UNIQUE,name TEXT,password TEXT);
          CREATE TABLE sessions(token TEXT PRIMARY KEY,owner TEXT,expires REAL);
          CREATE TABLE cases(id TEXT PRIMARY KEY,owner TEXT,data TEXT);
          CREATE TABLE attempts(identity TEXT PRIMARY KEY,count INTEGER,started REAL);
        """)
    app = FastAPI()
    app.include_router(routes.router, prefix="/api")
    return TestClient(app), TestClient(app)


def register(client, email):
    result = client.post("/api/workspace/signup", json={"name": "Test User", "email": email, "password": "sample-password-123"})
    assert result.status_code == 200, result.text


def create(client, request, kind="lending"):
    response = client.post("/api/workspace/cases", data={"kind": kind, "providerRequest": request})
    assert response.status_code == 200, response.text
    return response.json()


def upload(client, case, text, filename="document.txt"):
    return client.post(f"/api/workspace/cases/{case['id']}/requirements/{case['requirements'][0]['id']}/evidence",
                       files={"file": (filename, text.encode(), "text/plain")})


def test_lending_submission_replacement_and_isolation(clients):
    alice, bob = clients
    register(alice, "alice@example.test")
    register(bob, "bob@example.test")
    case = create(alice, "Bank statements from January to March 2026")
    assert len(case["requirements"]) == 1
    for month in ["January", "February"]:
        response = upload(alice, case, f"Bank statement\nStatement period: {month} 2026\nAccount: DEMO")
        assert response.status_code == 200, response.text
    result = response.json()
    assert "March" in result["requirements"][0]["missingInformation"]
    assert len(result["requirements"][0]["matchedEvidence"]) == 2
    assert alice.post(f"/api/workspace/cases/{case['id']}/submit").status_code == 409
    rejected = upload(alice, case, "Discharge summary\nAdmission date: 1 January 2026")
    assert rejected.status_code == 422
    assert len(alice.get(f"/api/workspace/cases/{case['id']}").json()["requirements"][0]["matchedEvidence"]) == 2
    response = upload(alice, case, "Bank statement\nStatement period: March 2026\nAccount: DEMO")
    assert response.json()["preflight"]["readiness"] == "READY", response.text
    submitted = alice.post(f"/api/workspace/cases/{case['id']}/submit").json()
    assert submitted["submittedAt"]
    assert alice.post(f"/api/workspace/cases/{case['id']}/submit").json()["timeline"] == submitted["timeline"]
    url = submitted["requirements"][0]["matchedEvidence"][0]["url"]
    assert alice.get(url).status_code == 200
    assert bob.get(url).status_code == 404
    assert bob.get(f"/api/workspace/cases/{case['id']}").status_code == 404
    assert bob.get("/api/workspace/cases").json() == []
    replaced = upload(alice, case, "Bank statement\nStatement period: March 2026\nAccount: REVISED").json()
    assert replaced["submittedAt"] is None
    assert len(replaced["requirements"][0]["matchedEvidence"]) == 3
    assert alice.post("/api/workspace/logout").status_code == 200
    assert alice.get("/api/workspace/cases").status_code == 401
    assert alice.post("/api/workspace/login", json={"email":"alice@example.test","password":"sample-password-123"}).status_code == 200
    assert len(alice.get("/api/workspace/cases").json()) == 1
    assert alice.get("/api/workspace/export").status_code == 200


def test_insurance_and_assistant(clients):
    client, _ = clients
    register(client, "claim@example.test")
    case = create(client, "Final bill, discharge summary and signed claim form", "insurance")
    assert len(case["requirements"]) == 3
    texts = {"hospital_bill": "Final bill\nTotal: 1000", "discharge_summary": "Discharge summary\nAdmission date: 01 Jan 2026", "claim_form": "Claim form\nSigned by: Demo"}
    for item in case["requirements"]:
        text = texts[item["requiredEvidence"]]
        result = client.post(f"/api/workspace/cases/{case['id']}/requirements/{item['id']}/evidence",
                             files={"file": ("sample.txt", text.encode(), "text/plain")})
        assert result.status_code == 200, result.text
    assert result.json()["preflight"]["readiness"] == "READY"
    response = client.post("/api/workspace/copilot", json={"caseId":case["id"],"message":"What next?"})
    assert response.json()["mode"] == "Checklist guidance"


def test_bad_login_and_unsupported_file(clients):
    client, _ = clients
    register(client, "retry@example.test")
    client.post("/api/workspace/logout")
    response = client.post("/api/workspace/login", json={"email":"retry@example.test","password":"wrong-password"})
    assert response.status_code == 401
    assert client.get("/api/workspace/me").status_code == 401
    client.post("/api/workspace/login", json={"email":"retry@example.test","password":"sample-password-123"})
    case = create(client, "Please send my bank statement")
    response = upload(client, case, "bad", "program.exe")
    assert response.status_code == 400
