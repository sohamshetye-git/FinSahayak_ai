import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_api_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"

def test_root_endpoint():
    res = client.get("/")
    assert res.status_code == 200
    assert res.json()["product"] == "FinSahayak"

def test_lending_demo_scenario_seed_and_lifecycle():
    # 1. Seed lending demo
    seed_res = client.post("/api/demo/seed/lending")
    assert seed_res.status_code == 200
    journey_id = seed_res.json()["journey_id"]
    assert journey_id is not None

    # 2. Fetch Journey Workspace
    w_res = client.get(f"/api/journeys/{journey_id}")
    assert w_res.status_code == 200
    data = w_res.json()
    assert data["journey"]["id"] == journey_id
    assert len(data["steps"]) >= 4
    assert len(data["frictions"]) >= 1

    # 3. Complete a Step
    step_id = data["steps"][1]["id"] # Step 2
    comp_res = client.post(f"/api/journeys/{journey_id}/steps/{step_id}/complete")
    assert comp_res.status_code == 200
    assert comp_res.json()["new_progress"] > data["journey"]["progress"]

    # 4. Adaptive Replanning Trigger (Affordability change from 12000 to 8000)
    replan_res = client.post(f"/api/journeys/{journey_id}/replan", json={
        "new_affordability": 8000.0
    })
    assert replan_res.status_code == 200
    replan_data = replan_res.json()
    assert replan_data["preserved_steps_count"] >= 1
    assert "8,000" in replan_data["explanation"]

    # 5. Verify Workspace after replan: completed steps are strictly preserved!
    w_after = client.get(f"/api/journeys/{journey_id}").json()
    completed_steps = [s for s in w_after["steps"] if s["status"] == "completed"]
    assert len(completed_steps) >= 1 # Step 1 & 2 are preserved

def test_insurance_demo_seed():
    seed_res = client.post("/api/demo/seed/insurance")
    assert seed_res.status_code == 200
    journey_id = seed_res.json()["journey_id"]
    w_res = client.get(f"/api/journeys/{journey_id}")
    assert w_res.status_code == 200
    assert "Health Insurance" in w_res.json()["journey"]["title"]

def test_fintech_demo_seed():
    seed_res = client.post("/api/demo/seed/fintech")
    assert seed_res.status_code == 200
    journey_id = seed_res.json()["journey_id"]
    w_res = client.get(f"/api/journeys/{journey_id}")
    assert w_res.status_code == 200
    assert "UPI Payment" in w_res.json()["journey"]["title"]
