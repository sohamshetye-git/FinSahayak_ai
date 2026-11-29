import pytest
from app.services.finance.calculator import (
    calculate_emi,
    evaluate_affordability,
    run_financial_stress_test,
    calculate_safer_loan_alternatives,
    compute_financial_health_status
)
from app.services.ai.coordinator import ai_coordinator

# 1. EMI Calculation
def test_emi_calculation_deterministic():
    calc = calculate_emi(principal=450000, annual_interest_rate=9.5, tenure_months=48)
    assert calc["monthly_emi"] > 11000 and calc["monthly_emi"] < 12000
    assert calc["total_payment"] > 450000
    assert calc["total_interest"] == round(calc["total_payment"] - 450000, 2)

# 2. Zero Interest
def test_zero_interest_rate():
    calc = calculate_emi(principal=120000, annual_interest_rate=0.0, tenure_months=12)
    assert calc["monthly_emi"] == 10000.0
    assert calc["total_interest"] == 0.0
    assert calc["total_payment"] == 120000.0

# 3. Invalid Inputs
def test_invalid_calculator_inputs():
    with pytest.raises(ValueError, match="Principal must be greater than zero"):
        calculate_emi(principal=-50000, annual_interest_rate=10, tenure_months=24)

    with pytest.raises(ValueError, match="Tenure in months must be greater than zero"):
        calculate_emi(principal=100000, annual_interest_rate=10, tenure_months=0)

    with pytest.raises(ValueError, match="Interest rate cannot be negative"):
        calculate_emi(principal=100000, annual_interest_rate=-5, tenure_months=24)

# 4. Zero Income Handling
def test_zero_income_health_assessment():
    health = compute_financial_health_status(dti=100.0, monthly_surplus=-15000, monthly_income=0)
    assert health["status"] == "HIGH_RISK"
    assert "Zero or negative income" in health["reason"]

# 5. DTI Calculation
def test_dti_calculation_accuracy():
    aff = evaluate_affordability(monthly_income=50000, monthly_emi=15000, existing_obligations=5000)
    assert aff["total_monthly_debt"] == 20000.0
    assert aff["dti_percentage"] == 40.0
    assert aff["remaining_disposable"] == 30000.0

# 6. Monthly Surplus
def test_monthly_surplus_and_ratios():
    res = run_financial_stress_test(
        monthly_income=45000,
        additional_income=5000,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=450000,
        annual_interest_rate=9.5,
        loan_tenure_months=48,
        scenario_type="none"
    )
    b = res["baseline"]
    assert b["monthly_net_income"] == 50000.0
    assert b["total_existing_debt"] == 5000.0
    # surplus = 50000 - 15000 - (5000 + proposed_emi)
    expected_surplus = round(50000 - 15000 - (5000 + b["proposed_emi"]), 2)
    assert b["monthly_surplus"] == expected_surplus
    assert b["savings_buffer_ratio"] > 0

# 7. 10% Income Reduction
def test_10_percent_income_reduction():
    res = run_financial_stress_test(
        monthly_income=45000,
        additional_income=0,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=450000,
        annual_interest_rate=9.5,
        loan_tenure_months=48,
        scenario_type="income_reduction",
        scenario_params={"reduction_percentage": 10}
    )
    assert res["scenario"]["monthly_net_income"] == 40500.0
    assert res["scenario"]["comparison_with_baseline"]["surplus_change"] == -4500.0

# 8. 20% Income Reduction
def test_20_percent_income_reduction():
    res = run_financial_stress_test(
        monthly_income=45000,
        additional_income=0,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=450000,
        annual_interest_rate=9.5,
        loan_tenure_months=48,
        scenario_type="income_reduction",
        scenario_params={"reduction_percentage": 20}
    )
    assert res["scenario"]["monthly_net_income"] == 36000.0
    assert res["scenario"]["comparison_with_baseline"]["surplus_change"] == -9000.0
    assert res["scenario"]["dti_percentage"] > res["baseline"]["dti_percentage"]

# 9. 30% Income Reduction
def test_30_percent_income_reduction():
    res = run_financial_stress_test(
        monthly_income=45000,
        additional_income=0,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=450000,
        annual_interest_rate=9.5,
        loan_tenure_months=48,
        scenario_type="income_reduction",
        scenario_params={"reduction_percentage": 30}
    )
    assert res["scenario"]["monthly_net_income"] == 31500.0
    assert res["scenario"]["comparison_with_baseline"]["surplus_change"] == -13500.0

# 10. Custom Income Reduction
def test_custom_income_reduction():
    res = run_financial_stress_test(
        monthly_income=60000,
        additional_income=0,
        household_expenses=20000,
        existing_emis=0,
        other_commitments=0,
        loan_principal=300000,
        annual_interest_rate=9.0,
        loan_tenure_months=36,
        scenario_type="income_reduction",
        scenario_params={"reduction_percentage": 25.5}
    )
    expected_income = round(60000 * (1 - 0.255), 2)
    assert res["scenario"]["monthly_net_income"] == expected_income

# 11. One-Time Emergency Expense
def test_one_time_emergency_expense():
    res = run_financial_stress_test(
        monthly_income=45000,
        additional_income=0,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=450000,
        annual_interest_rate=9.5,
        loan_tenure_months=48,
        emergency_savings=50000,
        scenario_type="unexpected_expense",
        scenario_params={"expense_amount": 10000, "is_recurring": False}
    )
    s = res["scenario"]
    assert s["is_one_time_expense"] is True
    # Household expenses remain same for one-time
    assert s["household_expenses"] == 15000.0
    assert s["emergency_savings_remaining"] == 40000.0
    assert s["comparison_with_baseline"]["surplus_change"] == -10000.0

# 12. Recurring Expense
def test_recurring_expense():
    res = run_financial_stress_test(
        monthly_income=45000,
        additional_income=0,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=450000,
        annual_interest_rate=9.5,
        loan_tenure_months=48,
        scenario_type="unexpected_expense",
        scenario_params={"expense_amount": 5000, "is_recurring": True}
    )
    s = res["scenario"]
    assert s["is_one_time_expense"] is False
    assert s["household_expenses"] == 20000.0

# 13. Existing EMI Increase
def test_existing_emi_increase():
    res = run_financial_stress_test(
        monthly_income=45000,
        additional_income=0,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=450000,
        annual_interest_rate=9.5,
        loan_tenure_months=48,
        scenario_type="increased_existing_emi",
        scenario_params={"emi_increase": 3000}
    )
    s = res["scenario"]
    assert s["existing_debt"] == 8000.0
    assert s["comparison_with_baseline"]["surplus_change"] == -3000.0

# 14. Income Interruption & Runway
def test_income_interruption_runway():
    # Emergency savings provided
    res1 = run_financial_stress_test(
        monthly_income=45000,
        additional_income=0,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=450000,
        annual_interest_rate=9.5,
        loan_tenure_months=48,
        emergency_savings=60000,
        scenario_type="income_interruption",
        scenario_params={"interruption_months": 2}
    )
    assert res1["scenario"]["monthly_net_income"] == 0.0
    assert res1["scenario"]["runway_months"] > 0
    assert res1["scenario"]["emergency_savings_provided"] is True

    # Emergency savings NOT provided
    res2 = run_financial_stress_test(
        monthly_income=45000,
        additional_income=0,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=450000,
        annual_interest_rate=9.5,
        loan_tenure_months=48,
        emergency_savings=0,
        scenario_type="income_interruption",
        scenario_params={"interruption_months": 2}
    )
    assert res2["scenario"]["runway_months"] == 0.0
    assert res2["scenario"]["emergency_savings_provided"] is False

# 15. Baseline vs Scenario Comparison
def test_baseline_vs_scenario_comparison_integrity():
    res = run_financial_stress_test(
        monthly_income=50000,
        additional_income=0,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=400000,
        annual_interest_rate=10.0,
        loan_tenure_months=48,
        scenario_type="income_reduction",
        scenario_params={"reduction_percentage": 20}
    )
    comp = res["scenario"]["comparison_with_baseline"]
    assert "surplus_change" in comp
    assert "dti_change" in comp
    assert "health_shift" in comp

# 16. Safer Alternative Calculations
def test_safer_loan_alternative_calculations():
    alts = calculate_safer_loan_alternatives(
        monthly_income=45000,
        household_expenses=15000,
        existing_debt=5000,
        current_principal=450000,
        current_rate=9.5,
        current_tenure=48
    )
    assert len(alts) == 3
    # Check that each alternative achieves lower EMI
    for alt in alts:
        assert alt["monthly_emi"] < 11316.0
        assert alt["emi_reduction"] > 0
        assert "trade_off" in alt

# 17 & 18. Grounded AI Explanation with Fallback
def test_ai_explanation_grounded_in_results():
    res = run_financial_stress_test(
        monthly_income=45000,
        additional_income=0,
        household_expenses=15000,
        existing_emis=5000,
        other_commitments=0,
        loan_principal=450000,
        annual_interest_rate=9.5,
        loan_tenure_months=48,
        scenario_type="income_reduction",
        scenario_params={"reduction_percentage": 20}
    )
    ai_out = ai_coordinator.explain_stress_test(res)
    assert "explanation" in ai_out
    assert "provider" in ai_out
    # Verify exact numbers exist in grounded explanation text
    assert "₹36,000" in ai_out["explanation"] or "36000" in ai_out["explanation"]
    assert "₹45,000" in ai_out["explanation"] or "45000" in ai_out["explanation"]
