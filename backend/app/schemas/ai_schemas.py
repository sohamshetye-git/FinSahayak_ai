from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

class GoalInterpreterOutput(BaseModel):
    domain: str = Field(description="lending, insurance, or fintech")
    goal_type: str = Field(description="e.g. vehicle_purchase, claim_guidance, upi_dispute, personal_loan")
    goal_description: str
    target_amount: Optional[float] = None
    savings: Optional[float] = None
    monthly_income: Optional[float] = None
    monthly_affordability: Optional[float] = None
    existing_obligations: Optional[float] = None
    timeline: Optional[str] = None
    constraints: List[str] = Field(default_factory=list)
    preferences: List[str] = Field(default_factory=list)
    missing_information: List[str] = Field(default_factory=list)
    confidence: float = 0.90
    summary_explanation: str = ""

class PathwayItem(BaseModel):
    title: str
    description: str
    suitability: str
    financial_data: Dict[str, Any] = Field(default_factory=dict)
    pros: List[str] = Field(default_factory=list)
    cons: List[str] = Field(default_factory=list)
    risks: List[str] = Field(default_factory=list)
    assumptions: List[str] = Field(default_factory=list)
    recommended: bool = False

class PathwayGeneratorOutput(BaseModel):
    domain: str
    pathways: List[PathwayItem]
    comparison_summary: str

class JourneyStepItem(BaseModel):
    title: str
    description: str
    reason: str
    step_type: str
    priority: str = "normal"
    required_information: List[str] = Field(default_factory=list)
    required_documents: List[str] = Field(default_factory=list)
    completion_criteria: List[str] = Field(default_factory=list)

class JourneyCompilerOutput(BaseModel):
    journey_title: str
    domain: str
    steps: List[JourneyStepItem]
    next_action_preview: str

class FrictionItem(BaseModel):
    type: str
    severity: str
    title: str
    description: str
    recommended_action: str
    affected_step: Optional[str] = None

class DocumentExtractionOutput(BaseModel):
    document_type: str
    fields: Dict[str, Any] = Field(default_factory=dict)
    confidence: float = 0.85
    needs_confirmation: bool = True
    summary: str = ""

class AdaptiveReplanOutput(BaseModel):
    explanation: str
    preserved_steps_count: int
    modified_steps_count: int
    new_steps_count: int
    recalculated_metrics: Dict[str, Any] = Field(default_factory=dict)
    updated_steps: List[JourneyStepItem]
    new_frictions: List[FrictionItem] = Field(default_factory=list)
