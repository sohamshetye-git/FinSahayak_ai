import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from app.database.session import Base

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    goals = relationship("FinancialGoal", back_populates="user", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="user", cascade="all, delete-orphan")

class FinancialGoal(Base):
    __tablename__ = "financial_goals"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    domain = Column(String(50), nullable=False) # lending, insurance, fintech
    goal_type = Column(String(100), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String(50), default="active") # active, completed, archived
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="goals")
    contexts = relationship("FinancialContext", back_populates="goal", cascade="all, delete-orphan")
    pathways = relationship("Pathway", back_populates="goal", cascade="all, delete-orphan")
    journeys = relationship("Journey", back_populates="goal", cascade="all, delete-orphan")
    documents = relationship("Document", back_populates="goal", cascade="all, delete-orphan")
    conversations = relationship("Conversation", back_populates="goal", cascade="all, delete-orphan")

class FinancialContext(Base):
    __tablename__ = "financial_contexts"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    goal_id = Column(String(36), ForeignKey("financial_goals.id"), nullable=False)
    income = Column(Float, nullable=True)
    savings = Column(Float, nullable=True)
    affordability = Column(Float, nullable=True) # monthly EMI budget
    obligations = Column(Float, nullable=True)
    timeline = Column(String(100), nullable=True)
    constraints = Column(JSON, default=list)
    preferences = Column(JSON, default=list)
    structured_data = Column(JSON, default=dict)
    version = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.utcnow)

    goal = relationship("FinancialGoal", back_populates="contexts")

class Pathway(Base):
    __tablename__ = "pathways"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    goal_id = Column(String(36), ForeignKey("financial_goals.id"), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    suitability = Column(String(100), nullable=True) # Recommended, High Effort, Quick Action, etc.
    financial_data = Column(JSON, default=dict) # principal, tenure, emi, total_interest, etc.
    pros = Column(JSON, default=list)
    cons = Column(JSON, default=list)
    risks = Column(JSON, default=list)
    assumptions = Column(JSON, default=list)
    selected = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    goal = relationship("FinancialGoal", back_populates="pathways")
    journeys = relationship("Journey", back_populates="pathway")

class Journey(Base):
    __tablename__ = "journeys"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    goal_id = Column(String(36), ForeignKey("financial_goals.id"), nullable=False)
    pathway_id = Column(String(36), ForeignKey("pathways.id"), nullable=True)
    title = Column(String(255), nullable=False)
    status = Column(String(50), default="in_progress") # not_started, in_progress, completed, adapted
    progress = Column(Float, default=0.0) # 0.0 - 100.0 computed dynamically
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    goal = relationship("FinancialGoal", back_populates="journeys")
    pathway = relationship("Pathway", back_populates="journeys")
    steps = relationship("JourneyStep", back_populates="journey", cascade="all, delete-orphan", order_by="JourneyStep.step_order")
    frictions = relationship("Friction", back_populates="journey", cascade="all, delete-orphan")
    events = relationship("JourneyEvent", back_populates="journey", cascade="all, delete-orphan")
    artifacts = relationship("GeneratedArtifact", back_populates="journey", cascade="all, delete-orphan")

class JourneyStep(Base):
    __tablename__ = "journey_steps"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    journey_id = Column(String(36), ForeignKey("journeys.id"), nullable=False)
    step_order = Column(Integer, default=0)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    reason = Column(Text, nullable=True)
    status = Column(String(50), default="pending") # pending, in_progress, completed, blocked, needs_review
    step_type = Column(String(50), default="general") # calculation, document, review, action, form
    priority = Column(String(50), default="normal") # low, normal, high, critical
    dependencies = Column(JSON, default=list)
    required_information = Column(JSON, default=list)
    required_documents = Column(JSON, default=list)
    completion_criteria = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    journey = relationship("Journey", back_populates="steps")
    frictions = relationship("Friction", back_populates="journey_step")
    evidence_mappings = relationship("EvidenceMapping", back_populates="journey_step")

class Document(Base):
    __tablename__ = "documents"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    goal_id = Column(String(36), ForeignKey("financial_goals.id"), nullable=True)
    journey_id = Column(String(36), ForeignKey("journeys.id"), nullable=True)
    file_name = Column(String(255), nullable=False)
    file_type = Column(String(50), nullable=False)
    storage_path = Column(String(500), nullable=False)
    processing_status = Column(String(50), default="uploaded") # uploaded, processing, processed, failed
    document_type = Column(String(100), default="other") # salary_slip, bank_statement, policy_doc, receipt, dispute_screenshot
    extracted_data = Column(JSON, default=dict)
    confidence = Column(Float, default=0.0)
    confirmed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="documents")
    goal = relationship("FinancialGoal", back_populates="documents")
    evidence_mappings = relationship("EvidenceMapping", back_populates="document", cascade="all, delete-orphan")

class EvidenceMapping(Base):
    __tablename__ = "evidence_mappings"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    document_id = Column(String(36), ForeignKey("documents.id"), nullable=False)
    journey_step_id = Column(String(36), ForeignKey("journey_steps.id"), nullable=False)
    requirement = Column(String(255), nullable=False)
    status = Column(String(50), default="potentially_satisfied") # potentially_satisfied, verified, rejected
    confidence = Column(Float, default=0.8)
    created_at = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="evidence_mappings")
    journey_step = relationship("JourneyStep", back_populates="evidence_mappings")

class Friction(Base):
    __tablename__ = "frictions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    journey_id = Column(String(36), ForeignKey("journeys.id"), nullable=False)
    journey_step_id = Column(String(36), ForeignKey("journey_steps.id"), nullable=True)
    type = Column(String(100), nullable=False) # missing_information, document_needed, affordability_mismatch, etc.
    severity = Column(String(50), default="medium") # low, medium, high, critical
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    recommended_action = Column(Text, nullable=False)
    status = Column(String(50), default="open") # open, resolved, dismissed
    created_at = Column(DateTime, default=datetime.utcnow)

    journey = relationship("Journey", back_populates="frictions")
    journey_step = relationship("JourneyStep", back_populates="frictions")

class JourneyEvent(Base):
    __tablename__ = "journey_events"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    journey_id = Column(String(36), ForeignKey("journeys.id"), nullable=False)
    event_type = Column(String(100), nullable=False) # created, replanned, step_completed, friction_detected, document_verified
    description = Column(Text, nullable=False)
    previous_state = Column(JSON, default=dict)
    new_state = Column(JSON, default=dict)
    affected_steps = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)

    journey = relationship("Journey", back_populates="events")

class GeneratedArtifact(Base):
    __tablename__ = "generated_artifacts"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    journey_id = Column(String(36), ForeignKey("journeys.id"), nullable=False)
    artifact_type = Column(String(100), nullable=False) # checklist, summary, complaint_draft, follow_up, questions
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)
    metadata_info = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)

    journey = relationship("Journey", back_populates="artifacts")

class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    goal_id = Column(String(36), ForeignKey("financial_goals.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    goal = relationship("FinancialGoal", back_populates="conversations")
    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan", order_by="Message.created_at")

class Message(Base):
    __tablename__ = "messages"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    conversation_id = Column(String(36), ForeignKey("conversations.id"), nullable=False)
    role = Column(String(50), nullable=False) # user, assistant, system
    content = Column(Text, nullable=False)
    structured_data = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)

    conversation = relationship("Conversation", back_populates="messages")

class FinancialIncidentCase(Base):
    __tablename__ = "financial_incident_cases"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id"), nullable=False)
    incident_type = Column(String(100), nullable=False)
    case_title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    status = Column(String(50), default="INVESTIGATING")
    resolution_stage = Column(String(50), default="INITIAL_CAPTURE")
    transaction_data = Column(JSON, default=dict)
    evidence_documents = Column(JSON, default=list)
    extracted_facts = Column(JSON, default=list)
    findings = Column(JSON, default=list)
    contradictions = Column(JSON, default=list)
    missing_information = Column(JSON, default=list)
    applicable_rules = Column(JSON, default=list)
    prioritized_next_action = Column(JSON, default=dict)
    timeline_events = Column(JSON, default=list)
    complaint_pack = Column(JSON, default=dict)
    confidence_scores = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", backref="incident_cases")
