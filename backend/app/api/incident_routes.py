import os
import shutil
import uuid
from typing import List, Dict, Any, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Header
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.database.models import User, FinancialIncidentCase
from app.api.routes import get_current_active_user
from app.schemas.incident_schemas import (
    IncidentCreateRequest, IncidentCaseResponse, IncidentStatus, ResolutionStage,
    IncidentTransactionDetails, ExtractedFact, FactStatus, DebitCreditStatus,
    GeneratedComplaintPack, IncidentTimelineEvent, IncidentType
)
from app.services.documents.processing import doc_service
from app.services.ai.rule_engine import DeterministicFinancialRuleEngine
from app.services.ai.incident_correlator import MultiDocumentEvidenceCorrelator, ResolutionPlanEngine
from app.services.ai.complaint_generator import ComplaintPackGeneratorService
from app.core.config import settings

router = APIRouter(prefix="/incidents", tags=["Financial Incident Reconstruction & Resolution"])

def _to_case_response(case: FinancialIncidentCase) -> IncidentCaseResponse:
    tx_dict = case.transaction_data or {}
    tx_obj = IncidentTransactionDetails(**tx_dict) if tx_dict else IncidentTransactionDetails()
    
    facts = [ExtractedFact(**f) for f in (case.extracted_facts or [])]
    
    return IncidentCaseResponse(
        case_id=case.id,
        user_id=case.user_id,
        incident_type=case.incident_type,
        case_title=case.case_title,
        description=case.description,
        status=case.status,
        resolution_stage=case.resolution_stage,
        created_at=case.created_at.isoformat() if case.created_at else datetime.utcnow().isoformat(),
        updated_at=case.updated_at.isoformat() if case.updated_at else datetime.utcnow().isoformat(),
        transaction=tx_obj,
        evidence_documents=case.evidence_documents or [],
        extracted_facts=facts,
        findings=case.findings or [],
        contradictions=case.contradictions or [],
        missing_information=case.missing_information or [],
        applicable_rules=case.applicable_rules or [],
        prioritized_next_action=case.prioritized_next_action or None,
        timeline=case.timeline_events or [],
        complaint_pack=case.complaint_pack or None,
        confidence_scores=case.confidence_scores or {}
    )

@router.post("", response_model=IncidentCaseResponse)
def create_financial_incident(
    req: IncidentCreateRequest,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    """Priority 1 & 2: Create a persistent financial incident scoped to the active persona."""
    user = get_current_active_user(db, x_user_email)

    initial_title = req.case_title or f"{req.incident_type.value.replace('_', ' ').title()} Recovery"
    if req.amount:
        initial_title = f"₹{int(req.amount):,} — {initial_title}"

    tx_details = IncidentTransactionDetails(
        amount=req.amount,
        transaction_date=req.transaction_date,
        transaction_id=req.transaction_id,
        payment_method=req.payment_method or "UPI",
        payer_bank=req.payer_bank,
        merchant=req.payee_merchant
    )

    now_iso = datetime.utcnow().strftime("%d %b %Y, %H:%M")
    initial_event = IncidentTimelineEvent(
        event_id=f"evt_{uuid.uuid4().hex[:8]}",
        timestamp=now_iso,
        event_type="USER_INPUT",
        title="Incident Reported",
        description=f"User registered complaint: '{req.description[:100]}...'",
        actor="USER"
    ).model_dump()

    # Initial rule check
    initial_rules = DeterministicFinancialRuleEngine.evaluate_rules(
        req.incident_type,
        tx_details,
        req.previous_complaint_reference
    )

    initial_action = ResolutionPlanEngine.determine_next_action(
        req.incident_type,
        tx_details,
        contradictions=[],
        missing_info=["Upload proof of payment and bank debit"] if not tx_details.transaction_id else [],
        applicable_rules=initial_rules
    )

    case = FinancialIncidentCase(
        user_id=user.id,
        incident_type=req.incident_type.value,
        case_title=initial_title,
        description=req.description,
        status="INVESTIGATING",
        resolution_stage="INITIAL_CAPTURE",
        transaction_data=tx_details.model_dump(),
        evidence_documents=[],
        extracted_facts=[],
        findings=[],
        contradictions=[],
        missing_information=["Bank Statement or Debit SMS", "12-Digit Banking UTR"] if not req.transaction_id else [],
        applicable_rules=[r.model_dump() for r in initial_rules],
        prioritized_next_action=initial_action.model_dump(),
        timeline_events=[initial_event],
        confidence_scores={"overall": 0.85, "extraction": 0.0, "matching": 0.85}
    )

    db.add(case)
    db.commit()
    db.refresh(case)

    return _to_case_response(case)

@router.get("", response_model=List[IncidentCaseResponse])
def list_user_incidents(
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    """Retrieve all financial incidents owned by the authenticated user."""
    user = get_current_active_user(db, x_user_email)
    cases = db.query(FinancialIncidentCase).filter_by(user_id=user.id).order_by(FinancialIncidentCase.created_at.desc()).all()
    return [_to_case_response(c) for c in cases]

@router.get("/{case_id}", response_model=IncidentCaseResponse)
def get_incident_case(
    case_id: str,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    """Retrieve a specific incident case with strict user ownership validation."""
    user = get_current_active_user(db, x_user_email)
    case = db.query(FinancialIncidentCase).filter_by(id=case_id, user_id=user.id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Financial incident case not found or access denied.")
    return _to_case_response(case)

@router.post("/{case_id}/evidence", response_model=IncidentCaseResponse)
async def upload_incident_evidence(
    case_id: str,
    file: UploadFile = File(...),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    """
    Priority 3 & 5: Upload multiple supporting documents for the same incident.
    Extracts facts with provenance, correlates across existing documents, and reevaluates rules.
    """
    user = get_current_active_user(db, x_user_email)
    case = db.query(FinancialIncidentCase).filter_by(id=case_id, user_id=user.id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Incident case not found or access denied.")

    # 1. Validate file size and type
    MAX_FILE_SIZE = 15 * 1024 * 1024 # 15MB
    ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".txt"}
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"Unsupported file format '{ext}'.")

    safe_filename = "".join(c for c in file.filename if c.isalnum() or c in "._- ")
    doc_id = f"doc_{uuid.uuid4().hex[:8]}"
    storage_filename = f"{doc_id}_{safe_filename}"
    file_path = os.path.join(settings.UPLOAD_DIR, storage_filename)

    file_size = 0
    with open(file_path, "wb") as buffer:
        while chunk := await file.read(1024 * 64):
            file_size += len(chunk)
            if file_size > MAX_FILE_SIZE:
                buffer.close()
                if os.path.exists(file_path): os.remove(file_path)
                raise HTTPException(status_code=413, detail="File exceeds 15 MB limit.")
            buffer.write(chunk)

    # 2. Extract facts via DocumentProcessingService
    extraction = doc_service.process_document(file_path, safe_filename)

    # 3. Formulate structured facts with provenance
    new_facts: List[Dict[str, Any]] = []
    
    # Extract amount facts
    if "transfer_amount" in extraction.fields:
        new_facts.append(ExtractedFact(
            field="transaction_amount",
            value=float(extraction.fields["transfer_amount"]),
            source_document_id=doc_id,
            source_document_name=safe_filename,
            extraction_confidence=extraction.confidence
        ).model_dump())
    elif "total_amount" in extraction.fields:
        new_facts.append(ExtractedFact(
            field="transaction_amount",
            value=float(extraction.fields["total_amount"]),
            source_document_id=doc_id,
            source_document_name=safe_filename,
            extraction_confidence=extraction.confidence
        ).model_dump())

    # Extract UTR / reference facts
    if "utr_number" in extraction.fields:
        new_facts.append(ExtractedFact(
            field="utr_number",
            value=extraction.fields["utr_number"],
            source_document_id=doc_id,
            source_document_name=safe_filename,
            extraction_confidence=extraction.confidence
        ).model_dump())

    # Extract debit status
    if "statement" in extraction.document_type.lower() or "bank" in extraction.document_type.lower():
        new_facts.append(ExtractedFact(
            field="debit_status",
            value="DEBIT_CONFIRMED",
            source_document_id=doc_id,
            source_document_name=safe_filename,
            extraction_confidence=0.95
        ).model_dump())

    # 4. Append to existing documents and facts (Preservation of evidence)
    existing_docs = list(case.evidence_documents or [])
    existing_docs.append({
        "document_id": doc_id,
        "file_name": safe_filename,
        "document_type": extraction.document_type,
        "file_size": file_size,
        "summary": extraction.summary,
        "uploaded_at": datetime.utcnow().strftime("%d %b %Y, %H:%M")
    })

    existing_facts = list(case.extracted_facts or [])
    existing_facts.extend(new_facts)

    # 5. Multi-Document Evidence Correlation
    user_tx = IncidentTransactionDetails(**(case.transaction_data or {}))
    facts_objs = [ExtractedFact(**f) for f in existing_facts]
    
    findings, contradictions, missing_info, reconstructed_tx = MultiDocumentEvidenceCorrelator.correlate_evidence(
        user_declared_tx=user_tx,
        extracted_facts=facts_objs,
        evidence_docs=existing_docs
    )

    # 6. Reevaluate Deterministic Financial Rules
    applicable_rules = DeterministicFinancialRuleEngine.evaluate_rules(
        IncidentType(case.incident_type),
        reconstructed_tx
    )

    # 7. Recalculate Prioritized Next Best Action
    next_action = ResolutionPlanEngine.determine_next_action(
        IncidentType(case.incident_type),
        reconstructed_tx,
        contradictions=contradictions,
        missing_info=missing_info,
        applicable_rules=applicable_rules
    )

    # 8. Record Persistent Timeline Event
    timeline = list(case.timeline_events or [])
    timeline.append(IncidentTimelineEvent(
        event_id=f"evt_{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow().strftime("%d %b %Y, %H:%M"),
        event_type="DOCUMENT_UPLOAD",
        title=f"Evidence Added: {safe_filename}",
        description=f"Extracted {len(new_facts)} facts. Reconstructed transaction status: {reconstructed_tx.debit_status.value}.",
        actor="USER"
    ).model_dump())

    # 9. Update & Persist Case
    case.evidence_documents = existing_docs
    case.extracted_facts = existing_facts
    case.transaction_data = reconstructed_tx.model_dump()
    case.findings = [f.model_dump() for f in findings]
    case.contradictions = [c.model_dump() for c in contradictions]
    case.missing_information = missing_info
    case.applicable_rules = [r.model_dump() for r in applicable_rules]
    case.prioritized_next_action = next_action.model_dump()
    case.timeline_events = timeline
    case.resolution_stage = "EVIDENCE_CORRELATION"
    case.status = "DISPUTE_READY" if not contradictions and not missing_info else "INVESTIGATING"

    db.commit()
    db.refresh(case)

    return _to_case_response(case)

@router.post("/{case_id}/generate-pack", response_model=IncidentCaseResponse)
def generate_complaint_pack_endpoint(
    case_id: str,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    """Priority 8: Generate contextual, legally grounded complaint and evidence pack."""
    user = get_current_active_user(db, x_user_email)
    case = db.query(FinancialIncidentCase).filter_by(id=case_id, user_id=user.id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Incident case not found.")

    tx = IncidentTransactionDetails(**(case.transaction_data or {}))
    rules = [DeterministicFinancialRuleEngine.evaluate_rules(IncidentType(case.incident_type), tx)]
    flattened_rules = rules[0] if rules else []

    timeline_strs = [f"{e.get('timestamp')}: {e.get('title')} — {e.get('description')}" for e in (case.timeline_events or [])]

    pack = ComplaintPackGeneratorService.generate_complaint_pack(
        case_id=case.id,
        user_name=user.name,
        user_email=user.email,
        incident_type=IncidentType(case.incident_type),
        case_description=case.description,
        transaction=tx,
        applicable_rules=flattened_rules,
        evidence_docs=case.evidence_documents or [],
        timeline_events=timeline_strs
    )

    timeline = list(case.timeline_events or [])
    timeline.append(IncidentTimelineEvent(
        event_id=f"evt_{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow().strftime("%d %b %Y, %H:%M"),
        event_type="COMPLAINT_GENERATED",
        title="Dispute & Resolution Pack Generated",
        description=f"Generated RBI-compliant grievance pack with {len(case.evidence_documents or [])} attached document(s).",
        actor="AI"
    ).model_dump())

    case.complaint_pack = pack.model_dump()
    case.timeline_events = timeline
    case.resolution_stage = "PACK_GENERATED"
    case.status = "DISPUTE_READY"

    db.commit()
    db.refresh(case)

    return _to_case_response(case)

@router.post("/{case_id}/record-action", response_model=IncidentCaseResponse)
def record_user_timeline_action(
    case_id: str,
    action_title: str,
    action_description: str,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    """Priority 10: Record real user actions (e.g. 'Complaint submitted to HDFC nodal officer') on the timeline."""
    user = get_current_active_user(db, x_user_email)
    case = db.query(FinancialIncidentCase).filter_by(id=case_id, user_id=user.id).first()
    if not case:
        raise HTTPException(status_code=404, detail="Case not found.")

    timeline = list(case.timeline_events or [])
    timeline.append(IncidentTimelineEvent(
        event_id=f"evt_{uuid.uuid4().hex[:8]}",
        timestamp=datetime.utcnow().strftime("%d %b %Y, %H:%M"),
        event_type="USER_ACTION",
        title=action_title,
        description=action_description,
        actor="USER"
    ).model_dump())

    case.timeline_events = timeline
    db.commit()
    db.refresh(case)

    return _to_case_response(case)
