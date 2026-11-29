from fastapi import APIRouter, HTTPException, UploadFile, File, Header
from typing import List, Dict, Any, Optional
import os
import shutil

from app.schemas.requirement_schemas import (
    CustomerCaseCreate, ExtractedRequirement, DocumentEvidenceMetadata,
    RequirementEvidenceMatch, NextBestActionOutput, ResponsePreflightOutput,
    JourneyClassificationOutput, JourneyType, RequirementStatus
)
from app.services.journeys.demo_cases import DemoCaseRepository
from app.services.ai.requirement_matcher import RequirementMatcherEngine
from app.services.ai.preflight_service import ResponsePreflightService, NextBestActionService
from app.services.documents.processing import doc_service
from app.core.config import settings

router = APIRouter(prefix="/requirement-engine", tags=["Requirement-Evidence Intelligence"])

# In-memory case repository for quick state tracking & demo verification
active_cases_db: Dict[str, Dict[str, Any]] = {
    "case_a_insurance": DemoCaseRepository.get_case_a_insurance(),
    "case_b_lending": DemoCaseRepository.get_case_b_lending(),
    "case_c_payment": DemoCaseRepository.get_case_c_payment()
}

# Per-user case storage for dynamically initialized cases
user_custom_cases_db: Dict[str, Dict[str, Dict[str, Any]]] = {}

def get_effective_case_db(user_email: Optional[str] = None) -> Dict[str, Dict[str, Any]]:
    if not user_email or user_email.strip().lower() == "demo@finsahayak.in":
        return active_cases_db
    
    clean_email = user_email.strip().lower()
    if clean_email not in user_custom_cases_db:
        # Initialize fresh workspace for new person
        import copy
        user_custom_cases_db[clean_email] = {
            "case_a_insurance": copy.deepcopy(DemoCaseRepository.get_case_a_insurance()),
            "case_b_lending": copy.deepcopy(DemoCaseRepository.get_case_b_lending()),
            "case_c_payment": copy.deepcopy(DemoCaseRepository.get_case_c_payment()),
            "case_custom_user": {
                "id": "case_custom_user",
                "journey_type": JourneyType.LOAN_APPLICATION,
                "title": f"Custom Income & Verification Journey for {clean_email.split('@')[0].title()}",
                "provider_name": "Personalized Verified Dossier",
                "provider_request_text": "Please provide proof of income (salary slip) and identity/banking evidence for personalized verification.",
                "requirements": [
                    ExtractedRequirement(
                        id="req_user_income_proof",
                        name="Proof of Income (Salary Slip / ITR)",
                        description="Recent salary slip or income proof stating gross/net pay.",
                        required_document="salary_slip",
                        required_information=["employer", "net_salary"],
                        priority="critical",
                        status=RequirementStatus.MISSING
                    ),
                    ExtractedRequirement(
                        id="req_user_bank_verification",
                        name="Bank Statement / Account Verification",
                        description="Official bank statement showing salary credits or account activity.",
                        required_document="bank_statement",
                        required_information=["account", "salary_credit"],
                        priority="high",
                        status=RequirementStatus.MISSING
                    )
                ],
                "evidence": []
            }
        }
    return user_custom_cases_db[clean_email]

@router.post("/classify", response_model=JourneyClassificationOutput)
def classify_provider_request(text: str):
    """
    1. Journey Classification
    Classifies user request or provider email into Insurance Claim, Loan Application, or Payment Dispute.
    """
    text_lower = text.lower()
    if any(k in text_lower for k in ["hospital", "claim", "discharge", "doctor", "tpa", "bill"]):
        case = DemoCaseRepository.get_case_a_insurance()
        return JourneyClassificationOutput(
            journey_type=JourneyType.INSURANCE_CLAIM,
            title="Hospitalization Reimbursement Claim",
            provider_name="Star Health Insurance TPA",
            confidence=0.98,
            summary="Classified as Health Insurance Hospitalization Claim requiring invoice and discharge verification.",
            requirements=case["requirements"]
        )
    elif any(k in text_lower for k in ["statement", "salary", "loan", "borrow", "emi", "bank"]):
        case = DemoCaseRepository.get_case_b_lending()
        return JourneyClassificationOutput(
            journey_type=JourneyType.LOAN_APPLICATION,
            title="Retail Auto Loan Verification",
            provider_name="HDFC Retail Lending",
            confidence=0.97,
            summary="Classified as Loan Application requiring consecutive income and banking statements.",
            requirements=case["requirements"]
        )
    else:
        case = DemoCaseRepository.get_case_c_payment()
        return JourneyClassificationOutput(
            journey_type=JourneyType.PAYMENT_DISPUTE,
            title="Failed UPI & Refund Entitlement Dispute",
            provider_name="Paytm Payment Gateway",
            confidence=0.96,
            summary="Classified as Payment / Refund Dispute requiring ledger reconciliation.",
            requirements=case["requirements"]
        )

@router.get("/cases/{case_id}")
def get_case_details(
    case_id: str,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email")
):
    """Fetch case requirements, provider text, and uploaded evidence."""
    db_store = get_effective_case_db(x_user_email)
    if case_id not in db_store:
        db_store[case_id] = DemoCaseRepository.get_case_by_id(case_id)
    return db_store[case_id]

@router.get("/cases/{case_id}/requirements", response_model=List[ExtractedRequirement])
def get_case_requirements(
    case_id: str,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email")
):
    """2. Requirement Extraction output"""
    case = get_case_details(case_id, x_user_email)
    return case["requirements"]

@router.get("/cases/{case_id}/evidence", response_model=List[DocumentEvidenceMetadata])
def get_case_evidence(
    case_id: str,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email")
):
    """3. Document Evidence items"""
    case = get_case_details(case_id, x_user_email)
    return case["evidence"]

@router.post("/cases/{case_id}/analyze", response_model=List[RequirementEvidenceMatch])
def analyze_requirement_matching(
    case_id: str,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email")
):
    """
    4. Requirement–Evidence Matching
    Evaluates each requirement against available evidence and marks as SATISFIED, PARTIALLY_SATISFIED, MISSING, or INVALID.
    """
    case = get_case_details(case_id, x_user_email)
    matches = RequirementMatcherEngine.match_all(case["requirements"], case["evidence"])
    return matches

@router.get("/cases/{case_id}/next-action", response_model=NextBestActionOutput)
def get_next_best_action(
    case_id: str,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email")
):
    """
    6. Next Best Action
    Returns the ONE smallest action required to advance the financial journey.
    """
    case = get_case_details(case_id, x_user_email)
    matches = RequirementMatcherEngine.match_all(case["requirements"], case["evidence"])
    return NextBestActionService.determine_next_action(matches)

@router.post("/cases/{case_id}/preflight", response_model=ResponsePreflightOutput)
def run_response_preflight(
    case_id: str,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email")
):
    """
    7. Response Preflight
    Determines whether customer dossier is READY, NOT_READY, or NEEDS_HUMAN_REVIEW.
    """
    case = get_case_details(case_id, x_user_email)
    matches = RequirementMatcherEngine.match_all(case["requirements"], case["evidence"])
    return ResponsePreflightService.run_preflight(
        journey_id=case_id,
        journey_type=case["journey_type"],
        matches=matches
    )

@router.post("/cases/{case_id}/documents")
async def upload_case_evidence_document(
    case_id: str,
    file: UploadFile = File(...),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email")
):
    """Upload and dynamically extract document to satisfy unresolved requirements."""
    case = get_case_details(case_id, x_user_email)
    # Priority 4: File validation & security checks
    MAX_FILE_SIZE = 15 * 1024 * 1024 # 15 MB limit
    ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".txt"}
    
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Supported formats: {', '.join(ALLOWED_EXTENSIONS)}"
        )

    # Sanitize filename
    safe_filename = "".join(c for c in file.filename if c.isalnum() or c in "._- ")
    file_path = os.path.join(settings.UPLOAD_DIR, safe_filename)
    
    file_size = 0
    with open(file_path, "wb") as buffer:
        while chunk := await file.read(1024 * 64):
            file_size += len(chunk)
            if file_size > MAX_FILE_SIZE:
                buffer.close()
                if os.path.exists(file_path): os.remove(file_path)
                raise HTTPException(status_code=413, detail="File size exceeds maximum permitted limit of 15 MB")
            buffer.write(chunk)

    # 1. Dynamically process document text using PyMuPDF
    extraction = doc_service.process_document(file_path, safe_filename)

    # 2. Extract period and financial amounts from extraction
    period = extraction.fields.get("period") or extraction.fields.get("document_period") or ""
    financial_amounts = []
    if "transfer_amount" in extraction.fields:
        financial_amounts.append(float(extraction.fields["transfer_amount"]))
    if "total_amount" in extraction.fields or "total_billed_amount" in extraction.fields:
        financial_amounts.append(float(extraction.fields.get("total_amount") or extraction.fields.get("total_billed_amount")))
    if "salary_credits" in extraction.fields or "monthly_net_salary" in extraction.fields:
        financial_amounts.append(float(extraction.fields.get("salary_credits") or extraction.fields.get("monthly_net_salary")))

    new_evidence = DocumentEvidenceMetadata(
        document_id=f"doc_{len(case['evidence']) + 1}",
        file_name=file.filename,
        document_type=extraction.document_type,
        extracted_fields=extraction.fields,
        document_period=period if period else None,
        financial_amounts=financial_amounts,
        confidence=extraction.confidence,
        is_valid=True
    )
    case["evidence"].append(new_evidence)

    # 3. Dynamic Re-analysis: Update all requirements against newly appended evidence
    matches = RequirementMatcherEngine.match_all(case["requirements"], case["evidence"])
    preflight = ResponsePreflightService.run_preflight(case_id, case["journey_type"], matches)

    return {
        "success": True,
        "uploaded_file": file.filename,
        "extracted_type": extraction.document_type,
        "summary": extraction.summary,
        "updated_preflight_status": preflight.readiness_status,
        "completed_requirements": preflight.completed_requirements,
        "total_requirements": preflight.total_requirements,
        "next_action": preflight.next_best_action.primary_action
    }
