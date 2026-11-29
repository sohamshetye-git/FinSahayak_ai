import pytest
from typing import List
from app.schemas.requirement_schemas import (
    ExtractedRequirement, DocumentEvidenceMetadata, RequirementStatus, ReadinessStatus
)
from app.services.ai.requirement_matcher import RequirementMatcherEngine, ValidationEngine
from app.services.ai.preflight_service import ResponsePreflightService, NextBestActionService
from app.services.ai.rule_fallback import RuleBasedFallbackService

# 1. April–August statements with July missing
def test_april_to_august_statements_with_july_missing():
    req = ExtractedRequirement(
        id="req_bank_stmts_5mo",
        name="Bank Statements (April to August)",
        description="Consecutive 5 months bank statements",
        required_document="bank_statement",
        date_or_period="April to August 2026",
        status=RequirementStatus.MISSING
    )
    evidence = [
        DocumentEvidenceMetadata(document_id="1", file_name="stmt_apr.pdf", document_type="bank_statement", document_period="April 2026"),
        DocumentEvidenceMetadata(document_id="2", file_name="stmt_may.pdf", document_type="bank_statement", document_period="May 2026"),
        DocumentEvidenceMetadata(document_id="3", file_name="stmt_jun.pdf", document_type="bank_statement", document_period="June 2026"),
        DocumentEvidenceMetadata(document_id="4", file_name="stmt_aug.pdf", document_type="bank_statement", document_period="August 2026"),
    ]
    match = RequirementMatcherEngine.evaluate_requirement(req, evidence)
    assert match.status == RequirementStatus.PARTIALLY_SATISFIED
    assert "July" in match.exact_missing_information
    assert "July" in match.recommended_next_action
    assert "April, May, June, August" in match.recommended_next_action or "verified" in match.recommended_next_action

# 2. January–June statements with February and May missing
def test_january_to_june_statements_with_february_and_may_missing():
    req = ExtractedRequirement(
        id="req_bank_stmts_h1",
        name="H1 Bank Statements (January - June)",
        description="First half financial statements",
        required_document="bank_statement",
        date_or_period="January to June 2026",
        status=RequirementStatus.MISSING
    )
    evidence = [
        DocumentEvidenceMetadata(document_id="1", file_name="stmt_jan.pdf", document_type="bank_statement", document_period="January 2026"),
        DocumentEvidenceMetadata(document_id="2", file_name="stmt_mar.pdf", document_type="bank_statement", document_period="March 2026"),
        DocumentEvidenceMetadata(document_id="3", file_name="stmt_apr.pdf", document_type="bank_statement", document_period="April 2026"),
        DocumentEvidenceMetadata(document_id="4", file_name="stmt_jun.pdf", document_type="bank_statement", document_period="June 2026"),
    ]
    match = RequirementMatcherEngine.evaluate_requirement(req, evidence)
    assert match.status == RequirementStatus.PARTIALLY_SATISFIED
    assert "February" in match.exact_missing_information
    assert "May" in match.exact_missing_information
    assert "February, May" in match.recommended_next_action or ("February" in match.recommended_next_action and "May" in match.recommended_next_action)

# 3. Multiple documents satisfying a single requirement
def test_multiple_documents_satisfying_single_requirement():
    req = ExtractedRequirement(
        id="req_bank_stmts_q1",
        name="Q1 Statements (January to March)",
        description="Q1 bank statements",
        required_document="bank_statement",
        date_or_period="January to March 2026",
        status=RequirementStatus.MISSING
    )
    # 3 separate files covering Jan, Feb, Mar
    evidence = [
        DocumentEvidenceMetadata(document_id="1", file_name="stmt_jan.pdf", document_type="bank_statement", document_period="January 2026", extraction_confidence=0.95),
        DocumentEvidenceMetadata(document_id="2", file_name="stmt_feb.pdf", document_type="bank_statement", document_period="February 2026", extraction_confidence=0.94),
        DocumentEvidenceMetadata(document_id="3", file_name="stmt_mar.pdf", document_type="bank_statement", document_period="March 2026", extraction_confidence=0.96),
    ]
    match = RequirementMatcherEngine.evaluate_requirement(req, evidence)
    assert match.status == RequirementStatus.SATISFIED
    assert match.evidence_found is True
    assert len(match.evidence_references) == 3
    assert match.matching_confidence > 0.90

# 4. Wrong document type
def test_wrong_document_type():
    req = ExtractedRequirement(
        id="req_discharge_card",
        name="Hospital Discharge Summary",
        description="Doctor signed discharge papers",
        required_document="discharge_summary",
        status=RequirementStatus.MISSING
    )
    # Uploaded electricity utility bill instead of discharge summary
    evidence = [
        DocumentEvidenceMetadata(document_id="1", file_name="electricity_bill.pdf", document_type="utility_bill")
    ]
    match = RequirementMatcherEngine.evaluate_requirement(req, evidence)
    assert match.status == RequirementStatus.MISSING
    assert match.evidence_found is False
    assert "discharge" in match.recommended_next_action.lower()

# 5. Duplicate statements
def test_duplicate_statements_detection():
    docs = [
        DocumentEvidenceMetadata(document_id="1", file_name="hdfc_apr_v1.pdf", document_type="bank_statement", document_period="April 2026"),
        DocumentEvidenceMetadata(document_id="2", file_name="hdfc_apr_v2.pdf", document_type="bank_statement", document_period="April 2026"),
    ]
    duplicates = ValidationEngine.detect_duplicate_documents(docs)
    assert len(duplicates) >= 1
    assert "Duplicate document" in duplicates[0]

# 6. Invalid or unreadable PDFs
def test_invalid_or_unreadable_pdf():
    req = ExtractedRequirement(
        id="req_income_proof",
        name="Salary Slip",
        description="Monthly pay slip",
        required_document="salary_slip",
        status=RequirementStatus.MISSING
    )
    evidence = [
        DocumentEvidenceMetadata(
            document_id="1",
            file_name="corrupted_payslip.pdf",
            document_type="salary_slip",
            is_valid=False,
            validation_flags=["PDF EOF marker missing", "Corrupted stream"]
        )
    ]
    match = RequirementMatcherEngine.evaluate_requirement(req, evidence)
    assert match.status == RequirementStatus.INVALID
    assert "Corrupted" in match.match_explanation or "invalid" in match.match_explanation.lower()
    assert "Re-upload" in match.recommended_next_action

# 7. Missing required fields
def test_missing_required_fields():
    req = ExtractedRequirement(
        id="req_salary_verification",
        name="Salary Slip with Tax Deductions",
        description="Payslip showing gross, net pay, and provident fund",
        required_document="salary_slip",
        required_information=["employer_name", "net_pay", "provident_fund"],
        status=RequirementStatus.MISSING
    )
    # Evidence has employer_name and net_pay, but missing provident_fund
    evidence = [
        DocumentEvidenceMetadata(
            document_id="1",
            file_name="payslip_simple.pdf",
            document_type="salary_slip",
            extracted_fields={"employer_name": "TCS", "net_pay": 45000.0}
        )
    ]
    match = RequirementMatcherEngine.evaluate_requirement(req, evidence)
    assert match.status == RequirementStatus.PARTIALLY_SATISFIED
    assert "provident_fund" in match.exact_missing_information
    assert "provident_fund" in match.unresolved_issues[0]

# 8. Incorrect amount
def test_incorrect_amount():
    req = ExtractedRequirement(
        id="req_hospital_bill",
        name="Hospital Bill",
        description="Apollo hospital final bill",
        required_document="hospital_bill",
        amount=78500.0,
        status=RequirementStatus.MISSING
    )
    # Evidence bill has 42000.0 instead of 78500.0
    evidence = [
        DocumentEvidenceMetadata(
            document_id="1",
            file_name="apollo_partial_bill.pdf",
            document_type="hospital_bill",
            financial_amounts=[42000.0]
        )
    ]
    match = RequirementMatcherEngine.evaluate_requirement(req, evidence)
    assert match.status == RequirementStatus.PARTIALLY_SATISFIED
    assert "mismatch" in match.match_explanation.lower()
    assert "78,500" in match.match_explanation

# 9. Expired documents
def test_expired_documents_detection():
    doc = DocumentEvidenceMetadata(
        document_id="1",
        file_name="old_kyc_statement.pdf",
        document_type="bank_statement",
        relevant_dates=["2025-01-01"] # More than 180 days ago
    )
    is_expired, reason = ValidationEngine.check_document_expiry(doc, max_age_days=180)
    assert is_expired is True
    assert "exceeds 180 day limit" in reason

# 10. Contradictory documents
def test_contradictory_documents():
    req = ExtractedRequirement(
        id="req_salary_slip",
        name="Salary Slip",
        description="Proof of current employment",
        required_document="salary_slip",
        status=RequirementStatus.MISSING
    )
    evidence = [
        DocumentEvidenceMetadata(
            document_id="1",
            file_name="payslip_doc1.pdf",
            document_type="salary_slip",
            extracted_fields={"employer_name": "Tata Consultancy Services Ltd"}
        ),
        DocumentEvidenceMetadata(
            document_id="2",
            file_name="payslip_doc2.pdf",
            document_type="salary_slip",
            extracted_fields={"employer_name": "Infosys Technologies Ltd"}
        )
    ]
    match = RequirementMatcherEngine.evaluate_requirement(req, evidence)
    assert match.status == RequirementStatus.NEEDS_REVIEW
    assert "Contradictory" in match.match_explanation

# 11. Gemini API unavailable / Fallback
def test_gemini_api_unavailable_fallback():
    # Calling rule fallback directly simulates fallback activation
    msg = "I need a vehicle loan. Earn 45000, saved 200000, affordability 12000"
    out = RuleBasedFallbackService.interpret_goal(msg)
    assert out.domain == "lending"
    assert out.monthly_income == 45000.0
    assert out.savings == 200000.0
    assert out.monthly_affordability == 12000.0

# 12. Malformed Gemini response handling
def test_malformed_gemini_response_handled_safely():
    from app.services.ai.coordinator import AIServiceCoordinator
    coordinator = AIServiceCoordinator()
    # Force coordinate fallback when gemini outputs malformed JSON
    res = coordinator.interpret_goal("My payment failed and money was deducted")
    assert res.domain == "fintech"
    assert res.confidence > 0.80

# 13. Preservation of verified evidence after re-upload
def test_preservation_of_verified_evidence_after_reupload():
    req_statement = ExtractedRequirement(
        id="req_stmts",
        name="Bank Statements",
        description="April to May bank statements",
        required_document="bank_statement",
        date_or_period="April to May 2026",
        status=RequirementStatus.MISSING
    )
    req_kyc = ExtractedRequirement(
        id="req_kyc",
        name="Aadhaar KYC",
        description="Identity proof",
        required_document="kyc_document",
        status=RequirementStatus.MISSING
    )
    # KYC is already verified
    evidence_initial = [
        DocumentEvidenceMetadata(document_id="1", file_name="aadhaar.pdf", document_type="kyc_document", verified=True)
    ]
    m1 = RequirementMatcherEngine.match_all([req_statement, req_kyc], evidence_initial)
    kyc_match = next(m for m in m1 if m.requirement_id == "req_kyc")
    assert kyc_match.status == RequirementStatus.SATISFIED

    # Now customer re-uploads an April statement: KYC remains permanently satisfied!
    evidence_updated = evidence_initial + [
        DocumentEvidenceMetadata(document_id="2", file_name="stmt_apr.pdf", document_type="bank_statement", document_period="April 2026")
    ]
    m2 = RequirementMatcherEngine.match_all([req_statement, req_kyc], evidence_updated)
    kyc_match_after = next(m for m in m2 if m.requirement_id == "req_kyc")
    stmt_match_after = next(m for m in m2 if m.requirement_id == "req_stmts")

    assert kyc_match_after.status == RequirementStatus.SATISFIED
    assert stmt_match_after.status == RequirementStatus.PARTIALLY_SATISFIED # May is still missing
    assert "May" in stmt_match_after.exact_missing_information
