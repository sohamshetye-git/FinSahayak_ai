from fastapi import APIRouter, HTTPException, UploadFile, File
from typing import List, Dict, Any, Optional
import os
import shutil

from app.schemas.requirement_schemas import (
    CustomerCaseCreate, ExtractedRequirement, DocumentEvidenceMetadata,
    RequirementEvidenceMatch, NextBestActionOutput, ResponsePreflightOutput,
    JourneyClassificationOutput, JourneyType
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
def get_case_details(case_id: str):
    """Fetch case requirements, provider text, and uploaded evidence."""
    if case_id not in active_cases_db:
        # Check standard demo cases
        active_cases_db[case_id] = DemoCaseRepository.get_case_by_id(case_id)
    return active_cases_db[case_id]

@router.get("/cases/{case_id}/requirements", response_model=List[ExtractedRequirement])
def get_case_requirements(case_id: str):
    """2. Requirement Extraction output"""
    case = get_case_details(case_id)
    return case["requirements"]

@router.get("/cases/{case_id}/evidence", response_model=List[DocumentEvidenceMetadata])
def get_case_evidence(case_id: str):
    """3. Document Evidence items"""
    case = get_case_details(case_id)
    return case["evidence"]

@router.post("/cases/{case_id}/analyze", response_model=List[RequirementEvidenceMatch])
def analyze_requirement_matching(case_id: str):
    """
    4. Requirement–Evidence Matching
    Evaluates each requirement against available evidence and marks as SATISFIED, PARTIALLY_SATISFIED, MISSING, or INVALID.
    """
    case = get_case_details(case_id)
    matches = RequirementMatcherEngine.match_all(case["requirements"], case["evidence"])
    return matches

@router.get("/cases/{case_id}/next-action", response_model=NextBestActionOutput)
def get_next_best_action(case_id: str):
    """
    6. Next Best Action
    Returns the ONE smallest action required to advance the financial journey.
    """
    case = get_case_details(case_id)
    matches = RequirementMatcherEngine.match_all(case["requirements"], case["evidence"])
    return NextBestActionService.determine_next_action(matches)

@router.post("/cases/{case_id}/preflight", response_model=ResponsePreflightOutput)
def run_response_preflight(case_id: str):
    """
    7. Response Preflight
    Determines whether customer dossier is READY, NOT_READY, or NEEDS_HUMAN_REVIEW.
    """
    case = get_case_details(case_id)
    matches = RequirementMatcherEngine.match_all(case["requirements"], case["evidence"])
    return ResponsePreflightService.run_preflight(
        journey_id=case_id,
        journey_type=case["journey_type"],
        matches=matches
    )

@router.post("/cases/{case_id}/documents")
async def upload_case_evidence_document(
    case_id: str,
    file: UploadFile = File(...)
):
    """Upload and dynamically extract document to satisfy unresolved requirements."""
    case = get_case_details(case_id)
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
