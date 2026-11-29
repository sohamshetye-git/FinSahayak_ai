import pytest
from app.services.journeys.demo_cases import DemoCaseRepository
from app.services.ai.requirement_matcher import RequirementMatcherEngine, ValidationEngine
from app.services.ai.preflight_service import ResponsePreflightService, NextBestActionService
from app.schemas.requirement_schemas import RequirementStatus, ReadinessStatus

def test_case_a_insurance_discharge_summary_missing():
    """
    CASE A — Insurance: Provider requests final hospital bill and discharge summary.
    Customer has final bill but no discharge summary.
    """
    case = DemoCaseRepository.get_case_a_insurance()
    requirements = case["requirements"]
    evidence = case["evidence"]

    matches = RequirementMatcherEngine.match_all(requirements, evidence)
    
    # 1. Final hospital bill must be SATISFIED
    bill_match = next(m for m in matches if m.requirement_id == "req_final_hospital_bill")
    assert bill_match.status == RequirementStatus.SATISFIED
    assert "Apollo_Final_Itemized_Bill_78500.pdf" in bill_match.evidence_references

    # 2. Discharge summary must be MISSING
    discharge_match = next(m for m in matches if m.requirement_id == "req_discharge_summary")
    assert discharge_match.status == RequirementStatus.MISSING
    assert discharge_match.evidence_found is False

    # 3. Next Best Action must pinpoint discharge summary
    next_action = NextBestActionService.determine_next_action(matches)
    assert "discharge summary" in next_action.primary_action.lower()

    # 4. Preflight readiness must be NOT_READY
    preflight = ResponsePreflightService.run_preflight("case_a", "insurance_claim", matches)
    assert preflight.readiness_status == ReadinessStatus.NOT_READY
    assert preflight.completed_requirements == 1
    assert preflight.missing_requirements == 2

def test_case_b_lending_july_statement_missing():
    """
    CASE B — Lending: Required bank statements April–August.
    Customer has April, May, June and August. July is missing.
    """
    case = DemoCaseRepository.get_case_b_lending()
    requirements = case["requirements"]
    evidence = case["evidence"]

    matches = RequirementMatcherEngine.match_all(requirements, evidence)

    stmt_match = next(m for m in matches if m.requirement_id == "req_bank_statements_apr_aug")
    
    # Must be PARTIALLY_SATISFIED because July is missing
    assert stmt_match.status == RequirementStatus.PARTIALLY_SATISFIED
    assert "July" in stmt_match.exact_missing_information

    # Next action must specifically ask for July while preserving April-June & August
    next_action = NextBestActionService.determine_next_action(matches)
    assert "july" in next_action.primary_action.lower()
    assert "verified" in next_action.primary_action.lower()

    preflight = ResponsePreflightService.run_preflight("case_b", "loan_application", matches)
    assert preflight.partial_requirements >= 1
    assert preflight.readiness_status == ReadinessStatus.NOT_READY

def test_case_c_payment_split_refund_entitlement():
    """
    CASE C — Payment: ₹1,800 entitlement.
    ₹900 successful, ₹600 pending, ₹300 incorrectly recorded.
    System identifies and explains each portion.
    """
    case = DemoCaseRepository.get_case_c_payment()
    requirements = case["requirements"]
    evidence = case["evidence"]

    matches = RequirementMatcherEngine.match_all(requirements, evidence)
    refund_match = next(m for m in matches if m.requirement_id == "req_refund_amount_match")

    # Audit breakdown must identify all 3 components
    assert refund_match.status == RequirementStatus.PARTIALLY_SATISFIED
    assert "900" in refund_match.match_explanation
    assert "600" in refund_match.match_explanation
    assert "300" in refund_match.match_explanation
    assert "incorrect" in refund_match.match_explanation.lower()

    next_action = NextBestActionService.determine_next_action(matches)
    assert "300" in next_action.primary_action

def test_validation_engine_period_and_amounts():
    covered, missing = ValidationEngine.check_period_coverage(["April", "May", "June"], ["April", "June"])
    assert covered is False
    assert "May" in missing

    amount_ok, _ = ValidationEngine.check_amount_match(1800.0, [900.0, 1800.0])
    assert amount_ok is True

    amount_bad, _ = ValidationEngine.check_amount_match(2500.0, [900.0, 1800.0])
    assert amount_bad is False
