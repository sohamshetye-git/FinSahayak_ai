import pytest
from app.services.finance.calculator import calculate_emi, evaluate_affordability, compare_loan_scenarios
from app.services.ai.rule_fallback import RuleBasedFallbackService

def test_calculate_emi_normal():
    # Principal: 5,00,000, 10% rate, 36 months
    res = calculate_emi(principal=500000, annual_interest_rate=10.0, tenure_months=36)
    assert res["principal"] == 500000.0
    assert res["monthly_emi"] > 0
    assert round(res["monthly_emi"]) == 16134
    assert res["total_payment"] > res["principal"]

def test_calculate_emi_zero_interest():
    res = calculate_emi(principal=120000, annual_interest_rate=0.0, tenure_months=12)
    assert res["monthly_emi"] == 10000.0
    assert res["total_interest"] == 0.0
    assert res["total_payment"] == 120000.0

def test_calculate_emi_invalid_inputs():
    with pytest.raises(ValueError):
        calculate_emi(principal=-100, annual_interest_rate=10, tenure_months=12)
    with pytest.raises(ValueError):
        calculate_emi(principal=10000, annual_interest_rate=10, tenure_months=0)

def test_evaluate_affordability():
    res = evaluate_affordability(monthly_income=45000, monthly_emi=12000, existing_obligations=3000)
    assert res["total_monthly_debt"] == 15000.0
    assert res["dti_percentage"] == round((15000 / 45000) * 100, 2)
    assert res["is_affordable"] is True # 15k is <= 40% of 45k (18k)

def test_goal_interpreter_rule_fallback():
    msg = "I want to buy a car. I have ₹2 lakh saved, earn ₹45,000 monthly, and can afford ₹12,000 monthly."
    goal = RuleBasedFallbackService.interpret_goal(msg)
    assert goal.domain == "lending"
    assert goal.savings == 200000.0
    assert goal.monthly_income == 45000.0
    assert goal.monthly_affordability == 12000.0

def test_adaptive_replanning_preserves_steps():
    original_steps = [
        {"title": "Confirm Financial Context", "description": "Verified", "status": "completed", "step_type": "review"},
        {"title": "Compare Financing Scenarios", "description": "Pending", "status": "pending", "step_type": "calculation"},
        {"title": "Upload Proof of Income", "description": "Pending", "status": "pending", "step_type": "document"}
    ]
    replan = RuleBasedFallbackService.replan_journey(
        original_steps=original_steps,
        old_affordability=12000,
        new_affordability=8000,
        context={"income": 45000}
    )
    assert replan.preserved_steps_count == 1
    assert replan.updated_steps[0].title == "Confirm Financial Context"
    assert "8,000" in replan.updated_steps[1].title
