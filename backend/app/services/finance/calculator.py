from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, Any, List, Optional

def round_curr(val: float | Decimal) -> float:
    return float(Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))

def calculate_emi(
    principal: float,
    annual_interest_rate: float,
    tenure_months: int
) -> Dict[str, Any]:
    """
    Deterministic EMI Calculator
    E = P * r * (1 + r)^n / ((1 + r)^n - 1)
    Handles zero interest rate, validation, and returns detailed breakdown.
    """
    if principal <= 0:
        raise ValueError("Principal must be greater than zero")
    if tenure_months <= 0:
        raise ValueError("Tenure in months must be greater than zero")
    if annual_interest_rate < 0:
        raise ValueError("Interest rate cannot be negative")

    P = Decimal(str(principal))
    n = Decimal(str(tenure_months))

    if annual_interest_rate == 0:
        emi = P / n
        total_payment = P
        total_interest = Decimal("0")
        monthly_rate = Decimal("0")
    else:
        r = (Decimal(str(annual_interest_rate)) / Decimal("100")) / Decimal("12")
        monthly_rate = r
        # formula: P * r * (1 + r)^n / ((1 + r)^n - 1)
        factor = (Decimal("1") + r) ** n
        emi = (P * r * factor) / (factor - Decimal("1"))
        total_payment = emi * n
        total_interest = total_payment - P

    return {
        "principal": round_curr(P),
        "annual_interest_rate": float(annual_interest_rate),
        "tenure_months": int(tenure_months),
        "tenure_years": round_curr(tenure_months / 12),
        "monthly_emi": round_curr(emi),
        "total_interest": round_curr(total_interest),
        "total_payment": round_curr(total_payment),
        "interest_ratio": round_curr((total_interest / total_payment) * 100) if total_payment > 0 else 0
    }

def evaluate_affordability(
    monthly_income: float,
    monthly_emi: float,
    existing_obligations: float = 0.0,
    max_dti_ratio: float = 0.40 # 40% recommended DTI for healthy finances
) -> Dict[str, Any]:
    """
    Evaluates debt-to-income (DTI) and monthly affordability burden
    """
    if monthly_income <= 0:
        raise ValueError("Monthly income must be greater than zero")
    
    total_monthly_debt = monthly_emi + existing_obligations
    dti = (total_monthly_debt / monthly_income) * 100
    safe_max_emi = max(0.0, (monthly_income * max_dti_ratio) - existing_obligations)
    
    is_affordable = total_monthly_debt <= (monthly_income * max_dti_ratio)
    remaining_disposable = monthly_income - total_monthly_debt

    status = "comfortable"
    if dti > 50:
        status = "critical_risk"
    elif dti > 40:
        status = "stretched"
    elif dti > 30:
        status = "moderate"

    return {
        "monthly_income": round_curr(monthly_income),
        "monthly_emi": round_curr(monthly_emi),
        "existing_obligations": round_curr(existing_obligations),
        "total_monthly_debt": round_curr(total_monthly_debt),
        "dti_percentage": round_curr(dti),
        "safe_max_emi": round_curr(safe_max_emi),
        "remaining_disposable": round_curr(remaining_disposable),
        "is_affordable": is_affordable,
        "affordability_status": status
    }

def compare_loan_scenarios(
    scenarios: List[Dict[str, Any]],
    user_budget: float
) -> List[Dict[str, Any]]:
    """
    Compares multiple loan configurations deterministically with trade-off analysis
    """
    results = []
    for s in scenarios:
        calc = calculate_emi(
            principal=s["principal"],
            annual_interest_rate=s["annual_interest_rate"],
            tenure_months=s["tenure_months"]
        )
        fits_budget = calc["monthly_emi"] <= user_budget
        diff_from_budget = round_curr(user_budget - calc["monthly_emi"])
        
        results.append({
            "name": s.get("name", "Scenario"),
            **calc,
            "fits_user_budget": fits_budget,
            "budget_headroom": diff_from_budget,
            "trade_off_summary": (
                f"Saves ₹{abs(diff_from_budget)} monthly under budget." if diff_from_budget >= 0
                else f"Exceeds monthly budget by ₹{abs(diff_from_budget)}."
            )
        })
    return results

def compute_financial_health_status(
    dti: float,
    monthly_surplus: float,
    monthly_income: float
) -> Dict[str, Any]:
    """
    Evaluates explainable financial health status based on configurable, deterministic thresholds.
    Statuses: HEALTHY, MODERATE, STRESSED, HIGH_RISK
    """
    if monthly_income <= 0:
        return {
            "status": "HIGH_RISK",
            "label": "High Risk",
            "reason": "Zero or negative income leaves zero financial cushion for debt obligations."
        }
    
    surplus_ratio = (monthly_surplus / monthly_income) * 100

    if dti <= 35 and monthly_surplus > 0 and surplus_ratio >= 20:
        return {
            "status": "HEALTHY",
            "label": "Healthy",
            "reason": f"DTI is well-contained at {round_curr(dti)}% with a robust {round_curr(surplus_ratio)}% monthly savings cushion (₹{round_curr(monthly_surplus):,})."
        }
    elif dti <= 45 and monthly_surplus > 0:
        return {
            "status": "MODERATE",
            "label": "Moderate Risk",
            "reason": f"DTI is {round_curr(dti)}% (within standard 45% ceiling) with ₹{round_curr(monthly_surplus):,} remaining monthly cushion."
        }
    elif dti <= 55 or monthly_surplus >= 0:
        return {
            "status": "STRESSED",
            "label": "Stressed",
            "reason": f"DTI is elevated at {round_curr(dti)}% and monthly buffer is compressed to ₹{round_curr(monthly_surplus):,}."
        }
    else:
        return {
            "status": "HIGH_RISK",
            "label": "High Risk",
            "reason": f"Severe cash flow deficit! Monthly debt obligations and living costs exceed income by ₹{round_curr(abs(monthly_surplus)):,} (DTI: {round_curr(dti)}%)."
        }

def run_financial_stress_test(
    monthly_income: float,
    additional_income: float,
    household_expenses: float,
    existing_emis: float,
    other_commitments: float,
    loan_principal: float,
    annual_interest_rate: float,
    loan_tenure_months: int,
    emergency_savings: float = 0.0,
    scenario_type: str = "none",
    scenario_params: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Deterministic Financial Stress Test Engine
    Calculates Baseline + Scenario Stress Testing with complete math integrity.
    """
    if scenario_params is None:
        scenario_params = {}

    # Validation
    if monthly_income < 0:
        raise ValueError("Monthly income cannot be negative")
    if additional_income < 0:
        raise ValueError("Additional income cannot be negative")
    if household_expenses < 0:
        raise ValueError("Household expenses cannot be negative")
    if existing_emis < 0:
        raise ValueError("Existing EMIs cannot be negative")
    if other_commitments < 0:
        raise ValueError("Other commitments cannot be negative")
    if loan_principal <= 0:
        raise ValueError("Loan principal must be greater than zero")
    if annual_interest_rate < 0:
        raise ValueError("Interest rate cannot be negative")
    if loan_tenure_months <= 0:
        raise ValueError("Tenure must be greater than zero")

    # Baseline Loan Calculations
    loan_calc = calculate_emi(
        principal=loan_principal,
        annual_interest_rate=annual_interest_rate,
        tenure_months=loan_tenure_months
    )
    proposed_emi = loan_calc["monthly_emi"]

    # Baseline Financial Calculations
    total_net_income = round_curr(monthly_income + additional_income)
    total_existing_debt = round_curr(existing_emis + other_commitments)
    total_monthly_obligations = round_curr(total_existing_debt + proposed_emi)
    
    baseline_surplus = round_curr(total_net_income - household_expenses - total_monthly_obligations)
    baseline_dti = round_curr((total_monthly_obligations / total_net_income * 100)) if total_net_income > 0 else 100.0
    baseline_expense_ratio = round_curr((household_expenses / total_net_income * 100)) if total_net_income > 0 else 0.0
    baseline_savings_ratio = round_curr((baseline_surplus / total_net_income * 100)) if total_net_income > 0 else 0.0
    
    baseline_health = compute_financial_health_status(baseline_dti, baseline_surplus, total_net_income)

    baseline_metrics = {
        "monthly_net_income": total_net_income,
        "base_salary": round_curr(monthly_income),
        "additional_income": round_curr(additional_income),
        "household_expenses": round_curr(household_expenses),
        "existing_emis": round_curr(existing_emis),
        "other_commitments": round_curr(other_commitments),
        "total_existing_debt": total_existing_debt,
        "proposed_emi": proposed_emi,
        "total_monthly_obligations": total_monthly_obligations,
        "monthly_surplus": baseline_surplus,
        "disposable_income": baseline_surplus,
        "dti_percentage": baseline_dti,
        "expense_ratio": baseline_expense_ratio,
        "savings_buffer_ratio": baseline_savings_ratio,
        "loan_principal": loan_calc["principal"],
        "total_interest": loan_calc["total_interest"],
        "total_repayment": loan_calc["total_payment"],
        "annual_interest_rate": annual_interest_rate,
        "loan_tenure_months": loan_tenure_months,
        "emergency_savings": round_curr(emergency_savings),
        "health": baseline_health
    }

    # Scenario Simulation
    scenario_income = total_net_income
    scenario_expenses = household_expenses
    scenario_existing_debt = total_existing_debt
    scenario_emergency_savings = emergency_savings
    scenario_description = "Baseline (No stress event applied)"
    runway_months = None
    is_one_time_expense = False

    if scenario_type == "income_reduction":
        # reduction percentage
        pct = float(scenario_params.get("reduction_percentage", 20.0))
        pct = max(0.0, min(100.0, pct))
        scenario_income = round_curr(total_net_income * (1.0 - (pct / 100.0)))
        scenario_description = f"{pct:.0f}% Income Reduction Simulation"

    elif scenario_type == "unexpected_expense":
        amount = float(scenario_params.get("expense_amount", 10000.0))
        is_recurring = bool(scenario_params.get("is_recurring", False))
        is_one_time_expense = not is_recurring

        if is_recurring:
            scenario_expenses = round_curr(household_expenses + amount)
            scenario_description = f"Recurring Monthly Expense Increase of ₹{int(amount):,}"
        else:
            # One-time expense absorbed from monthly surplus / emergency fund
            scenario_emergency_savings = max(0.0, emergency_savings - amount)
            scenario_description = f"One-Time Emergency Expense of ₹{int(amount):,}"

    elif scenario_type == "increased_existing_emi":
        increase = float(scenario_params.get("emi_increase", 3000.0))
        scenario_existing_debt = round_curr(total_existing_debt + increase)
        scenario_description = f"Existing Debt Obligations Increased by ₹{int(increase):,}/mo"

    elif scenario_type == "income_interruption":
        months = int(scenario_params.get("interruption_months", 2))
        scenario_income = 0.0
        scenario_description = f"{months}-Month Complete Income Interruption"
        monthly_burn = household_expenses + total_monthly_obligations
        if emergency_savings > 0 and monthly_burn > 0:
            runway_months = round_curr(emergency_savings / monthly_burn)
        else:
            runway_months = 0.0

    # Calculate Scenario Metrics
    scenario_obligations = round_curr(scenario_existing_debt + proposed_emi)
    
    if scenario_type == "unexpected_expense" and is_one_time_expense:
        # One time expense deducts from monthly surplus for that month
        one_time_amt = float(scenario_params.get("expense_amount", 10000.0))
        scenario_surplus = round_curr(scenario_income - scenario_expenses - scenario_obligations - one_time_amt)
    else:
        scenario_surplus = round_curr(scenario_income - scenario_expenses - scenario_obligations)

    scenario_dti = round_curr((scenario_obligations / scenario_income * 100)) if scenario_income > 0 else 100.0
    scenario_expense_ratio = round_curr((scenario_expenses / scenario_income * 100)) if scenario_income > 0 else 0.0
    scenario_savings_ratio = round_curr((scenario_surplus / scenario_income * 100)) if scenario_income > 0 else 0.0
    
    scenario_health = compute_financial_health_status(scenario_dti, scenario_surplus, scenario_income)

    surplus_diff = round_curr(scenario_surplus - baseline_surplus)
    dti_diff = round_curr(scenario_dti - baseline_dti)

    scenario_metrics = {
        "scenario_type": scenario_type,
        "scenario_description": scenario_description,
        "is_one_time_expense": is_one_time_expense,
        "monthly_net_income": scenario_income,
        "household_expenses": scenario_expenses,
        "existing_debt": scenario_existing_debt,
        "proposed_emi": proposed_emi,
        "total_monthly_obligations": scenario_obligations,
        "monthly_surplus": scenario_surplus,
        "disposable_income": scenario_surplus,
        "dti_percentage": scenario_dti,
        "expense_ratio": scenario_expense_ratio,
        "savings_buffer_ratio": scenario_savings_ratio,
        "emergency_savings_remaining": round_curr(scenario_emergency_savings),
        "runway_months": runway_months,
        "emergency_savings_provided": emergency_savings > 0,
        "health": scenario_health,
        "comparison_with_baseline": {
            "surplus_change": surplus_diff,
            "dti_change": dti_diff,
            "surplus_direction": "decreased" if surplus_diff < 0 else "increased",
            "health_shift": f"{baseline_health['status']} -> {scenario_health['status']}"
        }
    }

    return {
        "baseline": baseline_metrics,
        "scenario": scenario_metrics
    }

def calculate_safer_loan_alternatives(
    monthly_income: float,
    household_expenses: float,
    existing_debt: float,
    current_principal: float,
    current_rate: float,
    current_tenure: int,
    target_dti: float = 35.0
) -> List[Dict[str, Any]]:
    """
    Deterministically computes 3 safer loan configuration alternatives:
    1. Extended Tenure (lowers monthly EMI with same loan)
    2. Reduced Loan Principal (smaller loan with lower debt burden)
    3. Hybrid Balanced (slightly extended tenure + optimized down payment)
    """
    current_calc = calculate_emi(current_principal, current_rate, current_tenure)
    current_emi = current_calc["monthly_emi"]
    current_surplus = round_curr(monthly_income - household_expenses - existing_debt - current_emi)
    
    # Target maximum safe EMI
    safe_max_debt = monthly_income * (target_dti / 100.0)
    safe_target_emi = max(1000.0, safe_max_debt - existing_debt)

    alternatives = []

    # Alternative 1: Extended Tenure (e.g. +12 or +24 months up to 84 months)
    alt1_tenure = min(84, current_tenure + (24 if current_tenure <= 48 else 12))
    if alt1_tenure > current_tenure:
        alt1_calc = calculate_emi(current_principal, current_rate, alt1_tenure)
        alt1_surplus = round_curr(monthly_income - household_expenses - existing_debt - alt1_calc["monthly_emi"])
        alt1_dti = round_curr(((existing_debt + alt1_calc["monthly_emi"]) / monthly_income) * 100)
        emi_saving = round_curr(current_emi - alt1_calc["monthly_emi"])
        interest_added = round_curr(alt1_calc["total_interest"] - current_calc["total_interest"])
        
        alternatives.append({
            "id": "extended_tenure",
            "title": f"Extended {alt1_tenure}-Month Tenure Buffer",
            "type": "tenure_extension",
            "strategy": f"Extend loan from {current_tenure} to {alt1_tenure} months.",
            "principal": current_principal,
            "annual_interest_rate": current_rate,
            "tenure_months": alt1_tenure,
            "monthly_emi": alt1_calc["monthly_emi"],
            "total_interest": alt1_calc["total_interest"],
            "total_payment": alt1_calc["total_payment"],
            "dti_percentage": alt1_dti,
            "monthly_surplus": alt1_surplus,
            "emi_reduction": emi_saving,
            "upfront_contribution_required": 0.0,
            "trade_off": f"Lowers monthly EMI by ₹{int(emi_saving):,}/mo, increasing your monthly cash buffer. Accrues ₹{int(interest_added):,} in additional total interest over {alt1_tenure} months.",
            "health": compute_financial_health_status(alt1_dti, alt1_surplus, monthly_income)
        })

    # Alternative 2: Reduced Loan Principal (-15% or -20%)
    reduced_principal = round_curr(max(50000.0, current_principal * 0.80))
    upfront_diff = round_curr(current_principal - reduced_principal)
    alt2_calc = calculate_emi(reduced_principal, current_rate, current_tenure)
    alt2_surplus = round_curr(monthly_income - household_expenses - existing_debt - alt2_calc["monthly_emi"])
    alt2_dti = round_curr(((existing_debt + alt2_calc["monthly_emi"]) / monthly_income) * 100)
    alt2_emi_saving = round_curr(current_emi - alt2_calc["monthly_emi"])
    interest_saved = round_curr(current_calc["total_interest"] - alt2_calc["total_interest"])

    alternatives.append({
        "id": "reduced_principal",
        "title": f"Lower Loan Principal (₹{int(reduced_principal):,})",
        "type": "downpayment_boost",
        "strategy": f"Reduce loan amount by ₹{int(upfront_diff):,} via higher initial down payment.",
        "principal": reduced_principal,
        "annual_interest_rate": current_rate,
        "tenure_months": current_tenure,
        "monthly_emi": alt2_calc["monthly_emi"],
        "total_interest": alt2_calc["total_interest"],
        "total_payment": alt2_calc["total_payment"],
        "dti_percentage": alt2_dti,
        "monthly_surplus": alt2_surplus,
        "emi_reduction": alt2_emi_saving,
        "upfront_contribution_required": upfront_diff,
        "trade_off": f"Saves ₹{int(alt2_emi_saving):,}/mo in EMI and cuts ₹{int(interest_saved):,} in interest, but requires ₹{int(upfront_diff):,} higher upfront savings.",
        "health": compute_financial_health_status(alt2_dti, alt2_surplus, monthly_income)
    })

    # Alternative 3: Hybrid Balanced (Tenure + 10% Down Payment)
    alt3_tenure = min(72, current_tenure + 12)
    alt3_principal = round_curr(max(50000.0, current_principal * 0.90))
    alt3_upfront = round_curr(current_principal - alt3_principal)
    alt3_calc = calculate_emi(alt3_principal, current_rate, alt3_tenure)
    alt3_surplus = round_curr(monthly_income - household_expenses - existing_debt - alt3_calc["monthly_emi"])
    alt3_dti = round_curr(((existing_debt + alt3_calc["monthly_emi"]) / monthly_income) * 100)
    alt3_emi_saving = round_curr(current_emi - alt3_calc["monthly_emi"])

    alternatives.append({
        "id": "hybrid_balanced",
        "title": f"Balanced Hybrid ({alt3_tenure} Mo + ₹{int(alt3_principal):,} Loan)",
        "type": "balanced_hybrid",
        "strategy": f"Slight tenure extension to {alt3_tenure} months combined with ₹{int(alt3_upfront):,} higher down payment.",
        "principal": alt3_principal,
        "annual_interest_rate": current_rate,
        "tenure_months": alt3_tenure,
        "monthly_emi": alt3_calc["monthly_emi"],
        "total_interest": alt3_calc["total_interest"],
        "total_payment": alt3_calc["total_payment"],
        "dti_percentage": alt3_dti,
        "monthly_surplus": alt3_surplus,
        "emi_reduction": alt3_emi_saving,
        "upfront_contribution_required": alt3_upfront,
        "trade_off": f"Delivers maximum cushion with ₹{int(alt3_emi_saving):,}/mo lower EMI while balancing total interest costs.",
        "health": compute_financial_health_status(alt3_dti, alt3_surplus, monthly_income)
    })

    return alternatives
