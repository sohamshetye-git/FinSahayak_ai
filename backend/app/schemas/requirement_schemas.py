from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field
from datetime import datetime

class JourneyType(str, Enum):
    INSURANCE_CLAIM = "insurance_claim"
    LOAN_APPLICATION = "loan_application"
    PAYMENT_DISPUTE = "payment_dispute"

class RequirementStatus(str, Enum):
    SATISFIED = "SATISFIED"
    PARTIALLY_SATISFIED = "PARTIALLY_SATISFIED"
    MISSING = "MISSING"
    INVALID = "INVALID"
    NEEDS_REVIEW = "NEEDS_REVIEW"

class ReadinessStatus(str, Enum):
    READY = "READY"
    NOT_READY = "NOT_READY"
    NEEDS_HUMAN_REVIEW = "NEEDS_HUMAN_REVIEW"

class ExtractedRequirement(BaseModel):
    id: str = Field(description="Unique requirement ID")
    name: str = Field(description="Human readable name")
    description: str = Field(description="Requirement description")
    required_document: Optional[str] = Field(default=None, description="Document type expected e.g. bank_statement, discharge_summary")
    required_information: List[str] = Field(default_factory=list, description="Specific fields required, e.g. ['salary_credits', 'account_number']")
    date_or_period: Optional[str] = Field(default=None, description="Arbitrary date/period constraint, e.g. 'April to August 2026', 'January to June 2026'")
    amount: Optional[float] = Field(default=None, description="Required monetary value if applicable")
    priority: str = Field(default="high", description="critical, high, normal, low")
    status: RequirementStatus = Field(default=RequirementStatus.MISSING)

class JourneyClassificationOutput(BaseModel):
    journey_type: JourneyType
    title: str
    provider_name: Optional[str] = None
    confidence: float = 0.95
    summary: str
    requirements: List[ExtractedRequirement] = Field(default_factory=list)

class DocumentEvidenceMetadata(BaseModel):
    document_id: str
    file_name: str
    document_type: str
    extracted_fields: Dict[str, Any] = Field(default_factory=dict)
    relevant_dates: List[str] = Field(default_factory=list)
    financial_amounts: List[float] = Field(default_factory=list)
    document_period: Optional[str] = None
    is_valid: bool = True
    validation_flags: List[str] = Field(default_factory=list)
    extraction_confidence: float = Field(default=0.85, description="Confidence in raw document text extraction")
    verified: bool = Field(default=False, description="Whether this evidence has been verified/locked")

class RequirementEvidenceMatch(BaseModel):
    requirement_id: str
    requirement_name: str
    status: RequirementStatus
    evidence_found: bool = False
    evidence_references: List[str] = Field(default_factory=list)
    match_explanation: str
    extraction_confidence: float = Field(default=0.0, description="Confidence in underlying document extraction")
    matching_confidence: float = Field(default=0.0, description="Confidence that evidence fulfills this requirement")
    exact_missing_information: Optional[str] = None
    recommended_next_action: str
    unresolved_issues: List[str] = Field(default_factory=list)

class NextBestActionOutput(BaseModel):
    primary_action: str
    secondary_actions: List[str] = Field(default_factory=list)
    reason: str
    target_requirement_id: Optional[str] = None

class ResponsePreflightOutput(BaseModel):
    journey_id: str
    journey_type: str
    total_requirements: int
    completed_requirements: int
    partial_requirements: int
    missing_requirements: int
    invalid_requirements: int
    needs_review_requirements: int
    evidence_verification_status: str
    readiness_status: ReadinessStatus
    summary_explanation: str
    next_best_action: NextBestActionOutput
    requirement_matches: List[RequirementEvidenceMatch] = Field(default_factory=list)

class CustomerCaseCreate(BaseModel):
    user_id: Optional[str] = "demo_user"
    journey_type: JourneyType
    title: str
    provider_name: Optional[str] = None
    provider_request_text: Optional[str] = None
