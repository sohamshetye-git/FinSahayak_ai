from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime

class IncidentType(str, Enum):
    UPI_DEBIT_UNCREDITED = "UPI_DEBIT_UNCREDITED"
    MERCHANT_PAYMENT_FAILURE = "MERCHANT_PAYMENT_FAILURE"
    DUPLICATE_PAYMENT = "DUPLICATE_PAYMENT"
    REFUND_NOT_RECEIVED = "REFUND_NOT_RECEIVED"
    WRONG_AMOUNT_CHARGED = "WRONG_AMOUNT_CHARGED"
    TRANSACTION_PENDING = "TRANSACTION_PENDING"
    OTHER_PAYMENT_ISSUE = "OTHER_PAYMENT_ISSUE"

class IncidentStatus(str, Enum):
    DRAFT = "DRAFT"
    INVESTIGATING = "INVESTIGATING"
    EVIDENCE_GATHERED = "EVIDENCE_GATHERED"
    DISPUTE_READY = "DISPUTE_READY"
    ESCALATED = "ESCALATED"
    RESOLVED = "RESOLVED"

class ResolutionStage(str, Enum):
    INITIAL_CAPTURE = "INITIAL_CAPTURE"
    DOCUMENT_EXTRACTION = "DOCUMENT_EXTRACTION"
    INCIDENT_RECONSTRUCTION = "INCIDENT_RECONSTRUCTION"
    EVIDENCE_CORRELATION = "EVIDENCE_CORRELATION"
    RULE_EVALUATION = "RULE_EVALUATION"
    RESOLUTION_PLANNING = "RESOLUTION_PLANNING"
    PACK_GENERATED = "PACK_GENERATED"

class FactStatus(str, Enum):
    EXTRACTED = "EXTRACTED"
    CORROBORATED = "CORROBORATED"
    VERIFIED = "VERIFIED"
    CONTRADICTED = "CONTRADICTED"
    UNKNOWN = "UNKNOWN"
    NEEDS_REVIEW = "NEEDS_REVIEW"

class DebitCreditStatus(str, Enum):
    CONFIRMED = "CONFIRMED"
    NOT_CONFIRMED = "NOT_CONFIRMED"
    PENDING = "PENDING"
    UNKNOWN = "UNKNOWN"
    CONTRADICTED = "CONTRADICTED"

class ExtractedFact(BaseModel):
    field: str
    value: Any
    source_document_id: str
    source_document_name: str
    source_location: Optional[str] = "page 1"
    extraction_confidence: float = 0.85
    verification_status: FactStatus = FactStatus.EXTRACTED

class IncidentTransactionDetails(BaseModel):
    amount: Optional[float] = None
    currency: str = "INR"
    transaction_date: Optional[str] = None
    transaction_id: Optional[str] = None # UTR or RRN
    payment_method: str = "UPI"
    payer_bank: Optional[str] = None
    payee: Optional[str] = None
    merchant: Optional[str] = None
    debit_status: DebitCreditStatus = DebitCreditStatus.UNKNOWN
    recipient_credit_status: DebitCreditStatus = DebitCreditStatus.UNKNOWN
    merchant_confirmation_status: DebitCreditStatus = DebitCreditStatus.UNKNOWN
    refund_status: DebitCreditStatus = DebitCreditStatus.UNKNOWN

class CorrelatedFinding(BaseModel):
    finding_id: str
    finding_type: str # e.g. DEBIT_CONFIRMATION, AMOUNT_MATCH, UTR_TRACEABILITY, CONTRADICTION
    title: str
    status: FactStatus
    supporting_evidence: List[str] = Field(default_factory=list) # Document IDs or filenames
    confidence: float
    explanation: str

class ContradictionItem(BaseModel):
    contradiction_id: str
    field_affected: str
    description: str
    document_a: str
    value_a: Any
    document_b: str
    value_b: Any
    severity: str = "HIGH" # HIGH, MEDIUM, LOW

class ApplicableFinancialRule(BaseModel):
    rule_id: str
    rule_version: str = "1.0"
    source: str # e.g. "RBI DPSS.CO.PD No.629/02.01.014/2019-20 (Harmonisation of TAT & Compensation)"
    rule_title: str
    applicable: bool
    tat_days: int
    tat_deadline: Optional[str] = None
    current_status: str # "WITHIN_TIMELINE", "BREACHED_TAT_COMPENSATION_DUE", "NOT_APPLICABLE", "NEEDS_REVIEW"
    days_elapsed: int = 0
    days_remaining: int = 0
    compensation_per_day: float = 0.0
    total_accrued_compensation: float = 0.0
    compensation_eligibility: str # "ELIGIBLE", "NOT_YET_ELIGIBLE", "NOT_APPLICABLE", "NEEDS_REVIEW"
    explanation: str
    statutory_recourse: str

class PrioritizedNextAction(BaseModel):
    action_id: str
    title: str
    description: str
    reason: str
    required_evidence: List[str] = Field(default_factory=list)
    status: str = "READY"
    priority: int = 1
    confidence: float = 0.90
    alternative_action: Optional[str] = None

class IncidentTimelineEvent(BaseModel):
    event_id: str
    timestamp: str
    event_type: str # "USER_INPUT", "DOCUMENT_UPLOAD", "AI_RECONSTRUCTION", "RULE_EVALUATED", "COMPLAINT_GENERATED", "USER_ACTION"
    title: str
    description: str
    actor: str = "SYSTEM" # "USER", "AI", "SYSTEM"

class GeneratedComplaintPack(BaseModel):
    pack_id: str
    case_id: str
    generated_at: str
    complainant_name: str
    complainant_email: str
    incident_summary: str
    formal_complaint_draft: str
    reconstructed_timeline: List[str] = Field(default_factory=list)
    attached_evidence_checklist: List[Dict[str, str]] = Field(default_factory=list)
    missing_evidence_advisory: List[str] = Field(default_factory=list)
    requested_resolution: str
    applicable_rule_citation: Optional[str] = None
    statutory_penalty_claimed: Optional[str] = None
    submission_instructions: str
    is_submitted: bool = False

# API Request / Response schemas

class IncidentCreateRequest(BaseModel):
    incident_type: IncidentType
    description: str
    case_title: Optional[str] = None
    amount: Optional[float] = None
    transaction_date: Optional[str] = None
    transaction_id: Optional[str] = None
    payer_bank: Optional[str] = None
    payee_merchant: Optional[str] = None
    payment_method: Optional[str] = "UPI"
    previous_complaint_reference: Optional[str] = None

class IncidentCaseResponse(BaseModel):
    case_id: str
    user_id: str
    incident_type: IncidentType
    case_title: str
    description: str
    status: IncidentStatus
    resolution_stage: ResolutionStage
    created_at: str
    updated_at: str
    transaction: IncidentTransactionDetails
    evidence_documents: List[Dict[str, Any]] = Field(default_factory=list)
    extracted_facts: List[ExtractedFact] = Field(default_factory=list)
    findings: List[CorrelatedFinding] = Field(default_factory=list)
    contradictions: List[ContradictionItem] = Field(default_factory=list)
    missing_information: List[str] = Field(default_factory=list)
    applicable_rules: List[ApplicableFinancialRule] = Field(default_factory=list)
    prioritized_next_action: Optional[PrioritizedNextAction] = None
    timeline: List[IncidentTimelineEvent] = Field(default_factory=list)
    complaint_pack: Optional[GeneratedComplaintPack] = None
    confidence_scores: Dict[str, float] = Field(default_factory=dict)
