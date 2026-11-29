from typing import List, Optional, Dict, Any
from pydantic import BaseModel
from datetime import datetime

class UserBase(BaseModel):
    name: str
    email: str

class UserCreate(UserBase):
    pass

class UserResponse(UserBase):
    id: str
    created_at: datetime
    class Config:
        from_attributes = True

class GoalCreate(BaseModel):
    user_id: Optional[str] = None
    domain: str
    goal_type: str
    title: str
    description: Optional[str] = None
    target_amount: Optional[float] = None
    savings: Optional[float] = None
    income: Optional[float] = None
    affordability: Optional[float] = None
    obligations: Optional[float] = 0.0
    timeline: Optional[str] = None

class GoalResponse(BaseModel):
    id: str
    user_id: str
    domain: str
    goal_type: str
    title: str
    description: Optional[str]
    status: str
    created_at: datetime
    class Config:
        from_attributes = True

class ContextUpdate(BaseModel):
    income: Optional[float] = None
    savings: Optional[float] = None
    affordability: Optional[float] = None
    obligations: Optional[float] = None
    timeline: Optional[str] = None

class EMICalculatorRequest(BaseModel):
    principal: float
    annual_interest_rate: float
    tenure_months: int

class ScenarioComparisonRequest(BaseModel):
    scenarios: List[Dict[str, Any]]
    user_budget: float

class AffordabilityRequest(BaseModel):
    monthly_income: float
    monthly_emi: float
    existing_obligations: float = 0.0

class PathwaySelectRequest(BaseModel):
    pathway_id: str

class ReplanRequest(BaseModel):
    new_affordability: float
    new_income: Optional[float] = None
    new_savings: Optional[float] = None

class ChatRequest(BaseModel):
    goal_id: Optional[str] = None
    message: str

class ArtifactGenerateRequest(BaseModel):
    journey_id: str
    artifact_type: str
    title: str

class VoiceTTSRequest(BaseModel):
    text: str
    language_code: Optional[str] = "hi-IN"
    speaker: Optional[str] = "meera"

class TranslationRequest(BaseModel):
    text: str
    target_language_code: str = "hi-IN"
    source_language_code: str = "en-IN"

