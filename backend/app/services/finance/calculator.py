from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, Any, List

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
