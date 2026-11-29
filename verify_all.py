import sys
import os
import httpx
import json

BASE_URL = "http://localhost:8000"

def test_scenario(name, condition, details=""):
    if condition:
        print(f" [PASS] {name} {details}")
    else:
        print(f" [FAIL] {name} {details}")
        sys.exit(1)

print("=" * 60)
print("FINSAHAYAK COMPREHENSIVE END-TO-END AUTOMATED TEST SUITE")
print("=" * 60)

with httpx.Client(timeout=10.0) as client:
    # 1. Health & Core
    try:
        r = client.get(f"{BASE_URL}/api/health")
        test_scenario("API Health Check", r.status_code == 200 and r.json().get("status") == "healthy")
    except Exception as e:
        test_scenario("API Health Check", False, f"Server unreachable: {e}")

    # 2. Financial Calculator (Deterministic EMI & Affordability)
    calc_payload = {"principal": 450000, "annual_interest_rate": 9.5, "tenure_months": 48}
    r = client.post(f"{BASE_URL}/api/calculator/emi", json=calc_payload)
    calc_data = r.json()
    test_scenario(
        "EMI Calculation Formula",
        r.status_code == 200 and round(calc_data["monthly_emi"]) == 11305,
        f"(EMI: Rs. {calc_data.get('monthly_emi')})"
    )

    aff_payload = {"monthly_income": 45000, "monthly_emi": 11305, "existing_obligations": 3000}
    r = client.post(f"{BASE_URL}/api/calculator/affordability", json=aff_payload)
    aff_data = r.json()
    test_scenario(
        "Debt-to-Income (DTI) Scoring",
        r.status_code == 200 and aff_data["is_affordable"] is True and aff_data["affordability_status"] in ["comfortable", "moderate"],
        f"(DTI: {aff_data.get('dti_percentage')}%, Status: {aff_data.get('affordability_status')})"
    )

    # 3. AI Goal Understanding (Natural language prompt)
    goal_text = "I want to buy a car. I have 2 lakh saved, earn 45000 monthly, and can afford 12000 monthly."
    r = client.post(f"{BASE_URL}/api/ai/understand-goal", json={"message": goal_text})
    goal_data = r.json()
    test_scenario(
        "AI Goal Interpreter",
        r.status_code == 200 and goal_data["domain"] == "lending" and goal_data["savings"] == 200000 and goal_data["monthly_income"] == 45000,
        f"(Domain: {goal_data.get('domain')}, Income: Rs. {goal_data.get('monthly_income')})"
    )

    # 4. Lending Journey Lifecycle & Seed
    r = client.post(f"{BASE_URL}/api/demo/seed/lending")
    seed_data = r.json()
    journey_id = seed_data.get("journey_id")
    test_scenario("Lending Scenario Seed", r.status_code == 200 and journey_id is not None)

    # Fetch workspace
    r = client.get(f"{BASE_URL}/api/journeys/{journey_id}")
    ws = r.json()
    test_scenario("Fetch Journey Workspace", r.status_code == 200 and len(ws["steps"]) >= 4, f"({len(ws['steps'])} steps found)")

    # Step Completion
    step_to_complete = ws["steps"][1]["id"]
    r = client.post(f"{BASE_URL}/api/journeys/{journey_id}/steps/{step_to_complete}/complete")
    test_scenario("Step Completion & Dynamic Progress Update", r.status_code == 200 and r.json()["new_progress"] > ws["journey"]["progress"])

    # 5. Core Differentiator: Adaptive Replanning
    replan_payload = {"new_affordability": 8000.0}
    r = client.post(f"{BASE_URL}/api/journeys/{journey_id}/replan", json=replan_payload)
    replan_res = r.json()
    test_scenario(
        "Adaptive Replanning Trigger",
        r.status_code == 200 and replan_res["preserved_steps_count"] >= 1,
        f"(Preserved {replan_res.get('preserved_steps_count')} completed steps safely)"
    )

    # Verify step preservation after replan
    r = client.get(f"{BASE_URL}/api/journeys/{journey_id}")
    ws_after = r.json()
    completed_steps = [s for s in ws_after["steps"] if s["status"] == "completed"]
    test_scenario(
        "Immutable Step Preservation Rule",
        len(completed_steps) >= 1,
        f"({len(completed_steps)} completed milestones retained)"
    )

    # 6. Insurance Scenario Seed
    r = client.post(f"{BASE_URL}/api/demo/seed/insurance")
    ins_data = r.json()
    test_scenario("Insurance Demo Seed", r.status_code == 200 and ins_data.get("journey_id") is not None)

    # 7. Fintech Dispute Scenario Seed
    r = client.post(f"{BASE_URL}/api/demo/seed/fintech")
    fin_data = r.json()
    test_scenario("Fintech Failed UPI Seed", r.status_code == 200 and fin_data.get("journey_id") is not None)

    # 8. Action Studio Artifact Generation
    artifact_payload = {
        "journey_id": journey_id,
        "artifact_type": "complaint_draft",
        "title": "UPI Grievance Ticket"
    }
    r = client.post(f"{BASE_URL}/api/artifacts/generate", json=artifact_payload)
    art_data = r.json()
    test_scenario("Action Studio Artifact Generation", r.status_code == 200 and "UTR" in art_data["content"])

    # 9. Friction Radar Resolution
    if ws_after["frictions"]:
        fric_id = ws_after["frictions"][0]["id"]
        r = client.post(f"{BASE_URL}/api/frictions/{fric_id}/resolve")
        test_scenario("Friction Radar Resolution", r.status_code == 200 and r.json()["message"] == "Friction resolved")

    # 10. Sarvam AI Translation
    r = client.post(f"{BASE_URL}/api/voice/translate", json={"text": "FinSahayak helps you plan", "target_language_code": "hi-IN"})
    trans_data = r.json()
    test_scenario("Sarvam AI Translation Endpoint", r.status_code == 200 and len(trans_data.get("translated", "")) > 0, f"(Translated: {trans_data.get('translated')})")

    # 11. Dashboard Overview
    r = client.get(f"{BASE_URL}/api/dashboard")
    dash_data = r.json()
    test_scenario(
        "Dashboard Summary Aggregation",
        r.status_code == 200 and dash_data["total_journeys"] >= 3,
        f"({dash_data.get('total_journeys')} active journeys in DB)"
    )

print("=" * 60)
print("ALL 11 END-TO-END VERIFICATION CHECKS PASSED PERFECTLY!")
print("=" * 60)

