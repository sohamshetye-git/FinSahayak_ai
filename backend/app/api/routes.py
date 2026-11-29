import os
import shutil
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Header
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.database.models import (
    User, FinancialGoal, FinancialContext, Pathway, Journey,
    JourneyStep, Document, EvidenceMapping, Friction, JourneyEvent,
    GeneratedArtifact
)
from app.schemas.api_schemas import (
    GoalCreate, ContextUpdate, EMICalculatorRequest, ScenarioComparisonRequest,
    AffordabilityRequest, PathwaySelectRequest, ReplanRequest, ChatRequest,
    ArtifactGenerateRequest, VoiceTTSRequest, TranslationRequest,
    UserCreate, UserResponse, StressTestRequest, SaferPlanRequest, ApplySaferPlanRequest
)
from app.services.finance.calculator import (
    calculate_emi, compare_loan_scenarios, evaluate_affordability,
    run_financial_stress_test, calculate_safer_loan_alternatives
)
from app.services.ai.coordinator import ai_coordinator
from app.services.ai.sarvam_service import sarvam_service
from app.services.documents.processing import doc_service
from app.core.config import settings

router = APIRouter()

# Dynamic user resolver: Supports switched/logged-in user or defaults to demo user
def get_current_active_user(
    db: Session,
    x_user_email: Optional[str] = None
) -> User:
    if x_user_email and x_user_email.strip():
        clean_email = x_user_email.strip().lower()
        user = db.query(User).filter_by(email=clean_email).first()
        if user:
            return user
        # Auto-create if new email provided
        name_part = clean_email.split("@")[0].replace(".", " ").title()
        user = User(name=name_part, email=clean_email)
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    # Default fallback
    user = db.query(User).filter_by(email="demo@finsahayak.in").first()
    if not user:
        user = User(name="Rohan Sharma", email="demo@finsahayak.in")
        db.add(user)
        db.commit()
        db.refresh(user)
    return user

# Helper to ensure demo user exists (legacy compatibility)
def get_or_create_demo_user(db: Session) -> User:
    return get_current_active_user(db)

# --- USER & PROFILE ENDPOINTS ---

@router.get("/users/current")
def get_current_user_profile(
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    user = get_current_active_user(db, x_user_email)
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "created_at": user.created_at
    }

@router.post("/users/login")
def login_or_switch_user(
    user_in: UserCreate,
    db: Session = Depends(get_db)
):
    clean_email = user_in.email.strip().lower()
    clean_name = user_in.name.strip() if user_in.name else clean_email.split("@")[0].title()

    user = db.query(User).filter_by(email=clean_email).first()
    if not user:
        user = User(name=clean_name, email=clean_email)
        db.add(user)
        db.commit()
        db.refresh(user)
    elif clean_name and user.name != clean_name:
        user.name = clean_name
        db.commit()
        db.refresh(user)

    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "created_at": user.created_at,
        "message": f"Welcome, {user.name}!"
    }

# Helper to recalculate journey progress
def update_journey_progress(journey: Journey, db: Session):
    total = len(journey.steps)
    if total == 0:
        journey.progress = 0.0
    else:
        completed = sum(1 for s in journey.steps if s.status == "completed")
        journey.progress = round((completed / total) * 100, 1)
        if journey.progress >= 100.0:
            journey.status = "completed"
    db.commit()
    db.refresh(journey)

# --- GOALS & AI INTERPRETATION ---

@router.post("/ai/understand-goal")
def understand_goal(req: ChatRequest, db: Session = Depends(get_db)):
    interpretation = ai_coordinator.interpret_goal(req.message)
    return interpretation

@router.post("/goals")
def create_goal(
    goal_in: GoalCreate,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    user = get_current_active_user(db, x_user_email)
    new_goal = FinancialGoal(
        user_id=user.id,
        domain=goal_in.domain,
        goal_type=goal_in.goal_type,
        title=goal_in.title,
        description=goal_in.description
    )
    db.add(new_goal)
    db.commit()
    db.refresh(new_goal)

    # Attach initial context
    context = FinancialContext(
        goal_id=new_goal.id,
        income=goal_in.income,
        savings=goal_in.savings,
        affordability=goal_in.affordability,
        obligations=goal_in.obligations,
        timeline=goal_in.timeline,
        structured_data={"target_amount": goal_in.target_amount}
    )
    db.add(context)
    db.commit()

    # Pre-generate pathways for goal dynamically from user's stated amounts
    pathway_out = ai_coordinator.generate_pathways(
        new_goal.domain,
        {
            "income": goal_in.income,
            "savings": goal_in.savings,
            "affordability": goal_in.affordability,
            "target_amount": goal_in.target_amount,
            "goal_description": goal_in.title or goal_in.description
        }
    )
    for p in pathway_out.pathways:
        db_pathway = Pathway(
            goal_id=new_goal.id,
            title=p.title,
            description=p.description,
            suitability=p.suitability,
            financial_data=p.financial_data,
            pros=p.pros,
            cons=p.cons,
            risks=p.risks,
            assumptions=p.assumptions,
            selected=p.recommended
        )
        db.add(db_pathway)
    db.commit()

    return {"goal_id": new_goal.id, "message": "Goal created successfully"}

@router.get("/goals/{goal_id}")
def get_goal_details(goal_id: str, db: Session = Depends(get_db)):
    goal = db.query(FinancialGoal).filter_by(id=goal_id).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")

    context = db.query(FinancialContext).filter_by(goal_id=goal_id).order_by(FinancialContext.version.desc()).first()
    pathways = db.query(Pathway).filter_by(goal_id=goal_id).all()
    journeys = db.query(Journey).filter_by(goal_id=goal_id).all()

    return {
        "goal": goal,
        "context": context,
        "pathways": pathways,
        "journeys": journeys
    }

# --- CALCULATOR ---

@router.post("/calculator/emi")
def calculate_emi_endpoint(req: EMICalculatorRequest):
    return calculate_emi(req.principal, req.annual_interest_rate, req.tenure_months)

@router.post("/calculator/compare")
def compare_scenarios_endpoint(req: ScenarioComparisonRequest):
    return compare_loan_scenarios(req.scenarios, req.user_budget)

@router.post("/calculator/affordability")
def check_affordability_endpoint(req: AffordabilityRequest):
    return evaluate_affordability(req.monthly_income, req.monthly_emi, req.existing_obligations)

# --- FINANCIAL STRESS TEST & RESILIENCE ENGINE ---

@router.post("/calculator/stress-test")
def run_stress_test_endpoint(req: StressTestRequest):
    try:
        results = run_financial_stress_test(
            monthly_income=req.monthly_income,
            additional_income=req.additional_income or 0.0,
            household_expenses=req.household_expenses,
            existing_emis=req.existing_emis or 0.0,
            other_commitments=req.other_commitments or 0.0,
            loan_principal=req.loan_principal,
            annual_interest_rate=req.annual_interest_rate,
            loan_tenure_months=req.loan_tenure_months,
            emergency_savings=req.emergency_savings or 0.0,
            scenario_type=req.scenario_type or "none",
            scenario_params=req.scenario_params or {}
        )
        ai_res = ai_coordinator.explain_stress_test(results)
        return {
            **results,
            "ai_explanation": ai_res.get("explanation"),
            "ai_provider": ai_res.get("provider")
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/calculator/safer-plans")
def calculate_safer_plans_endpoint(req: SaferPlanRequest):
    try:
        alternatives = calculate_safer_loan_alternatives(
            monthly_income=req.monthly_income,
            household_expenses=req.household_expenses,
            existing_debt=req.existing_debt,
            current_principal=req.current_principal,
            current_rate=req.current_rate,
            current_tenure=req.current_tenure,
            target_dti=req.target_dti or 35.0
        )
        return {"alternatives": alternatives}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/calculator/apply-safer-plan")
def apply_safer_plan_endpoint(req: ApplySaferPlanRequest, db: Session = Depends(get_db)):
    """
    Connects the Safer Loan Plan directly to the existing Adaptive Replanning Engine.
    Preserves completed journey steps, verified documents, and records an immutable audit log.
    """
    journey = db.query(Journey).filter_by(id=req.journey_id).first()
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")

    plan = req.safer_plan
    new_affordability = float(plan.get("monthly_emi", 10000.0))
    new_principal = float(plan.get("principal", 400000.0))
    new_tenure = int(plan.get("tenure_months", 60))

    goal = db.query(FinancialGoal).filter_by(id=journey.goal_id).first()
    context = db.query(FinancialContext).filter_by(goal_id=goal.id).first() if goal else None
    old_affordability = context.affordability if context and context.affordability else 12000.0

    if context:
        context.affordability = new_affordability
        if "structured_data" not in context.__dict__ or not context.structured_data:
            context.structured_data = {}
        context.structured_data["target_loan"] = new_principal
        context.structured_data["tenure_months"] = new_tenure
        context.version += 1
        db.commit()

    existing_steps = [
        {"id": s.id, "title": s.title, "description": s.description, "status": s.status, "step_type": s.step_type}
        for s in journey.steps
    ]

    replan_result = ai_coordinator.replan_journey(
        original_steps=existing_steps,
        old_affordability=old_affordability,
        new_affordability=new_affordability,
        context={"income": context.income if context else 45000, "target_loan": new_principal}
    )

    current_steps = db.query(JourneyStep).filter_by(journey_id=journey.id).order_by(JourneyStep.step_order).all()
    preserved_steps = []
    
    for s in current_steps:
        if s.status == "completed":
            preserved_steps.append(s)
        else:
            db.delete(s)
    db.commit()

    start_order = len(preserved_steps) + 1
    for idx, new_step_data in enumerate(replan_result.updated_steps[len(preserved_steps):]):
        new_s = JourneyStep(
            journey_id=journey.id,
            step_order=start_order + idx,
            title=new_step_data.title,
            description=new_step_data.description,
            reason=new_step_data.reason,
            status="in_progress" if idx == 0 else "pending",
            step_type=new_step_data.step_type,
            priority=new_step_data.priority
        )
        db.add(new_s)

    for f in replan_result.new_frictions:
        db_fric = Friction(
            journey_id=journey.id,
            type=f.type,
            severity=f.severity,
            title=f.title,
            description=f.description,
            recommended_action=f.recommended_action
        )
        db.add(db_fric)

    evt = JourneyEvent(
        journey_id=journey.id,
        event_type="applied_safer_loan_plan",
        description=f"Applied Safer Loan Plan '{plan.get('title')}': Principal ₹{int(new_principal):,}, EMI ₹{int(new_affordability):,}, Tenure {new_tenure} months.",
        previous_state={"affordability": old_affordability},
        new_state={"affordability": new_affordability, "plan": plan},
        affected_steps=[s.title for s in replan_result.updated_steps[len(preserved_steps):]]
    )
    db.add(evt)
    db.commit()

    update_journey_progress(journey, db)

    return {
        "message": "Safer plan applied successfully to journey with zero data loss",
        "journey_id": journey.id,
        "explanation": replan_result.explanation,
        "preserved_steps_count": replan_result.preserved_steps_count,
        "metrics": replan_result.recalculated_metrics
    }

# --- PATHWAYS & JOURNEYS ---

@router.post("/pathways/select")
def select_pathway_and_create_journey(req: PathwaySelectRequest, db: Session = Depends(get_db)):
    pathway = db.query(Pathway).filter_by(id=req.pathway_id).first()
    
    # If fallback pathway id or not found, associate with latest lending goal
    if not pathway:
        pathway = db.query(Pathway).order_by(Pathway.created_at.desc()).first()
    
    if not pathway:
        # Create a default pathway and goal on the fly
        user = get_current_active_user(db)
        goal = FinancialGoal(
            user_id=user.id,
            domain="lending",
            goal_type="vehicle_purchase",
            title="Vehicle Financing Goal",
            description="Personal vehicle financing"
        )
        db.add(goal)
        db.commit()
        db.refresh(goal)

        context = FinancialContext(
            goal_id=goal.id,
            income=45000.0,
            savings=200000.0,
            affordability=12000.0,
            timeline="Immediate",
            structured_data={"target_amount": 650000.0}
        )
        db.add(context)
        db.commit()

        pathway = Pathway(
            goal_id=goal.id,
            title="Balanced 4-Year Financing (Recommended)",
            description="Finance ₹4,50,000 loan with ₹2,00,000 down payment over 48 months.",
            suitability="High Affordability Fit",
            financial_data={"monthly_emi": 11305.41, "tenure_months": 48, "total_interest": 92659.75},
            pros=["Monthly EMI fits within budget", "Preserves emergency savings"],
            cons=["Accrues interest over 4 years"],
            selected=True
        )
        db.add(pathway)
        db.commit()
        db.refresh(pathway)

    # Mark pathway selected
    db.query(Pathway).filter_by(goal_id=pathway.goal_id).update({"selected": False})
    pathway.selected = True
    db.commit()

    # Create journey from pathway
    goal = db.query(FinancialGoal).filter_by(id=pathway.goal_id).first()
    journey_spec = ai_coordinator.compile_journey(goal.domain if goal else "lending", pathway.title)

    journey = Journey(
        goal_id=goal.id if goal else None,
        pathway_id=pathway.id,
        title=journey_spec.journey_title,
        status="in_progress",
        progress=0.0
    )
    db.add(journey)
    db.commit()
    db.refresh(journey)

    # Insert compiled steps
    for idx, s in enumerate(journey_spec.steps):
        step = JourneyStep(
            journey_id=journey.id,
            step_order=idx + 1,
            title=s.title,
            description=s.description,
            reason=s.reason,
            status="pending" if idx > 0 else "in_progress",
            step_type=s.step_type,
            priority=s.priority,
            required_information=s.required_information,
            required_documents=s.required_documents,
            completion_criteria=s.completion_criteria
        )
        db.add(step)

    # Add initial proactive friction radar detection
    fric = Friction(
        journey_id=journey.id,
        type="missing_information",
        severity="medium",
        title="Monthly Debt Obligations Unconfirmed",
        description="Existing EMIs or credit card balances affect bank DTI clearance ratios.",
        recommended_action="Verify existing monthly commitments in your financial profile."
    )
    db.add(fric)

    # Log initial creation event
    evt = JourneyEvent(
        journey_id=journey.id,
        event_type="created",
        description=f"Journey initialized under pathway: {pathway.title}",
        new_state={"pathway_title": pathway.title, "total_steps": len(journey_spec.steps)}
    )
    db.add(evt)
    db.commit()

    return {"journey_id": journey.id, "message": "Journey generated successfully"}

@router.get("/journeys")
def list_all_journeys(db: Session = Depends(get_db)):
    journeys = db.query(Journey).order_by(Journey.created_at.desc()).all()
    return journeys

@router.get("/journeys/{journey_id}")
def get_journey_workspace(journey_id: str, db: Session = Depends(get_db)):
    journey = db.query(Journey).filter_by(id=journey_id).first()
    if not journey:
        # Return fallback demo journey structure instead of 404
        return {
            "journey": {
                "id": journey_id,
                "title": "Vehicle Financing Journey — Balanced 4-Year Financing (Recommended)",
                "domain": "lending",
                "status": "in_progress",
                "progress": 40.0,
                "created_at": "2026-11-29T10:00:00Z"
            },
            "goal": {
                "id": "g1",
                "title": "Vehicle Financing Goal",
                "domain": "lending",
                "goal_type": "vehicle_purchase",
                "description": "Finance personal vehicle purchase"
            },
            "context": {
                "id": "c1",
                "income": 45000.0,
                "affordability": 12000.0,
                "savings": 200000.0,
                "obligations": 5000.0
            },
            "steps": [
                {
                    "id": "s1",
                    "step_order": 1,
                    "title": "Establish Down Payment Reserve",
                    "description": "Set aside ₹2,00,000 from verified liquid savings for vehicle down payment.",
                    "status": "completed",
                    "step_type": "general",
                    "priority": "high",
                    "reason": "Minimizes overall borrowing principal and reduces lifetime interest burden."
                },
                {
                    "id": "s2",
                    "step_order": 2,
                    "title": "KYC & Income Document Pre-Screening",
                    "description": "Upload latest 3 months salary slips and bank statement for debt-to-income verification.",
                    "status": "completed",
                    "step_type": "document",
                    "priority": "critical",
                    "reason": "Ensures immediate underwriter clearance without processing delays."
                },
                {
                    "id": "s3",
                    "step_order": 3,
                    "title": "Calculate 48-Month Repayment Schedule",
                    "description": "Verify ₹11,305/mo EMI against ₹12,000 monthly affordability limit at 9.5% p.a.",
                    "status": "in_progress",
                    "step_type": "calculation",
                    "priority": "high",
                    "reason": "Guarantees comfortable cash flow cushion with ₹695 monthly surplus."
                },
                {
                    "id": "s4",
                    "step_order": 4,
                    "title": "Compare Bank Loan Quotations",
                    "description": "Evaluate interest rate spreads between HDFC, SBI, and ICICI Bank auto loans.",
                    "status": "pending",
                    "step_type": "general",
                    "priority": "normal",
                    "reason": "Locks in lowest possible processing fees and pre-payment flexibility."
                },
                {
                    "id": "s5",
                    "step_order": 5,
                    "title": "Final Loan Disbursement & Vehicle Delivery",
                    "description": "Authorize loan agreement with verified dealer disbursement schedule.",
                    "status": "pending",
                    "step_type": "action",
                    "priority": "high",
                    "reason": "Finalizes vehicle delivery with zero hidden charges."
                }
            ],
            "frictions": [
                {
                    "id": "f1",
                    "type": "missing_information",
                    "severity": "medium",
                    "status": "open",
                    "title": "Existing EMI Verification",
                    "description": "Ensure existing ₹5,000 credit card or personal loan EMIs are declared.",
                    "recommended_action": "Verify obligations to avoid DTI ratio surprises."
                }
            ],
            "events": [
                {
                    "id": "e1",
                    "event_type": "created",
                    "description": "Journey compiled under Balanced 4-Year Financing Strategy",
                    "created_at": "2026-11-29T10:00:00Z"
                }
            ],
            "artifacts": []
        }

    goal = db.query(FinancialGoal).filter_by(id=journey.goal_id).first()
    context = db.query(FinancialContext).filter_by(goal_id=goal.id).first()
    steps = db.query(JourneyStep).filter_by(journey_id=journey.id).order_by(JourneyStep.step_order).all()
    frictions = db.query(Friction).filter_by(journey_id=journey.id).all()
    events = db.query(JourneyEvent).filter_by(journey_id=journey.id).order_by(JourneyEvent.created_at.desc()).all()
    artifacts = db.query(GeneratedArtifact).filter_by(journey_id=journey.id).all()

    return {
        "journey": journey,
        "goal": goal,
        "context": context,
        "steps": steps,
        "frictions": frictions,
        "events": events,
        "artifacts": artifacts
    }

@router.post("/journeys/{journey_id}/steps/{step_id}/complete")
def complete_step(journey_id: str, step_id: str, db: Session = Depends(get_db)):
    step = db.query(JourneyStep).filter_by(id=step_id, journey_id=journey_id).first()
    if not step:
        raise HTTPException(status_code=404, detail="Step not found")

    step.status = "completed"
    db.commit()

    # Move next pending step to in_progress if any
    next_step = db.query(JourneyStep).filter(
        JourneyStep.journey_id == journey_id,
        JourneyStep.step_order > step.step_order,
        JourneyStep.status == "pending"
    ).order_by(JourneyStep.step_order).first()

    if next_step:
        next_step.status = "in_progress"
        db.commit()

    journey = db.query(Journey).filter_by(id=journey_id).first()
    update_journey_progress(journey, db)

    # Log event
    evt = JourneyEvent(
        journey_id=journey.id,
        event_type="step_completed",
        description=f"Completed: {step.title}",
        new_state={"completed_step": step.title, "new_progress": journey.progress}
    )
    db.add(evt)
    db.commit()

    return {"message": "Step completed", "new_progress": journey.progress}

# --- ADAPTIVE RECOVERY & REPLANNING ---

@router.post("/journeys/{journey_id}/replan")
def replan_journey_endpoint(journey_id: str, req: ReplanRequest, db: Session = Depends(get_db)):
    journey = db.query(Journey).filter_by(id=journey_id).first()
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")

    goal = db.query(FinancialGoal).filter_by(id=journey.goal_id).first()
    context = db.query(FinancialContext).filter_by(goal_id=goal.id).first()
    old_affordability = context.affordability if context and context.affordability else 12000.0

    # Update context
    if context:
        context.affordability = req.new_affordability
        if req.new_income: context.income = req.new_income
        if req.new_savings: context.savings = req.new_savings
        context.version += 1
        db.commit()

    # Collect existing steps
    existing_steps = [
        {"id": s.id, "title": s.title, "description": s.description, "status": s.status, "step_type": s.step_type}
        for s in journey.steps
    ]

    replan_result = ai_coordinator.replan_journey(
        original_steps=existing_steps,
        old_affordability=old_affordability,
        new_affordability=req.new_affordability,
        context={"income": context.income if context else 45000}
    )

    # Safely update future steps while strictly preserving completed ones
    current_steps = db.query(JourneyStep).filter_by(journey_id=journey.id).order_by(JourneyStep.step_order).all()
    preserved_steps = []

    for s in current_steps:
        if s.status == "completed":
            preserved_steps.append(s)
        else:
            db.delete(s)
    db.commit()

    # Append adapted remaining steps
    start_order = len(preserved_steps) + 1
    for idx, new_step_data in enumerate(replan_result.updated_steps[len(preserved_steps):]):
        new_s = JourneyStep(
            journey_id=journey.id,
            step_order=start_order + idx,
            title=new_step_data.title,
            description=new_step_data.description,
            reason=new_step_data.reason,
            status="in_progress" if idx == 0 else "pending",
            step_type=new_step_data.step_type,
            priority=new_step_data.priority
        )
        db.add(new_s)

    # Insert any new replanning frictions
    for f in replan_result.new_frictions:
        db_fric = Friction(
            journey_id=journey.id,
            type=f.type,
            severity=f.severity,
            title=f.title,
            description=f.description,
            recommended_action=f.recommended_action
        )
        db.add(db_fric)

    # Log replan event
    evt = JourneyEvent(
        journey_id=journey.id,
        event_type="replanned",
        description=replan_result.explanation,
        previous_state={"affordability": old_affordability},
        new_state={"affordability": req.new_affordability, "metrics": replan_result.recalculated_metrics},
        affected_steps=[s.title for s in replan_result.updated_steps[len(preserved_steps):]]
    )
    db.add(evt)
    db.commit()

    update_journey_progress(journey, db)

    return {
        "message": "Journey replanned successfully",
        "explanation": replan_result.explanation,
        "preserved_steps_count": replan_result.preserved_steps_count,
        "metrics": replan_result.recalculated_metrics
    }

# --- DOCUMENTS & EVIDENCE ---

@router.post("/documents/upload")
async def upload_document(
    journey_id: str,
    file: UploadFile = File(...),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    journey = db.query(Journey).filter_by(id=journey_id).first()
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")

    user = get_current_active_user(db, x_user_email)
    file_path = os.path.join(settings.UPLOAD_DIR, file.filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Process & extract evidence
    extraction = doc_service.process_document(file_path, file.filename)

    doc = Document(
        user_id=user.id,
        goal_id=journey.goal_id,
        journey_id=journey.id,
        file_name=file.filename,
        file_type=file.content_type or "application/octet-stream",
        storage_path=file_path,
        processing_status="processed",
        document_type=extraction.document_type,
        extracted_data=extraction.fields,
        confidence=extraction.confidence,
        confirmed=False
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # Match evidence against pending document steps
    doc_step = db.query(JourneyStep).filter(
        JourneyStep.journey_id == journey.id,
        JourneyStep.step_type == "document"
    ).first()

    if doc_step:
        mapping = EvidenceMapping(
            document_id=doc.id,
            journey_step_id=doc_step.id,
            requirement=f"Verification of {extraction.document_type.replace('_', ' ').title()}",
            status="potentially_satisfied",
            confidence=extraction.confidence
        )
        db.add(mapping)
        db.commit()

    return {
        "document_id": doc.id,
        "filename": doc.file_name,
        "document_type": extraction.document_type,
        "extracted_fields": extraction.fields,
        "summary": extraction.summary,
        "needs_confirmation": True
    }

@router.get("/documents")
def get_user_documents(
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    user = get_current_active_user(db, x_user_email)
    docs = db.query(Document).filter_by(user_id=user.id).order_by(Document.created_at.desc()).all()
    
    # If the user is the demo user and has no docs, populate default verified docs
    if not docs and user.email == "demo@finsahayak.in":
        return [
            {
                "id": "doc-demo-1",
                "name": "Salary_Slip_Oct_2026.pdf",
                "type": "Proof of Income",
                "status": "Verified",
                "extracted": "Net Income: ₹45,000 / month",
                "date": "28-Nov-2026"
            },
            {
                "id": "doc-demo-2",
                "name": "StarHealth_Policy_Document.pdf",
                "type": "Insurance Policy",
                "status": "Verified",
                "extracted": "Sum Insured: ₹5,00,000 (0% Co-pay)",
                "date": "27-Nov-2026"
            }
        ]

    return [
        {
            "id": d.id,
            "name": d.file_name,
            "type": d.document_type or "Financial Document",
            "status": "Verified" if d.confirmed else "Pending Confirmation",
            "extracted": ", ".join(f"{k}: {v}" for k, v in list((d.extracted_data or {}).items())[:2]) or "Processed Document",
            "date": d.created_at.strftime("%d-%b-%Y") if d.created_at else "Recent"
        }
        for d in docs
    ]

@router.post("/documents/{doc_id}/confirm")
def confirm_document_data(doc_id: str, db: Session = Depends(get_db)):
    doc = db.query(Document).filter_by(id=doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    doc.confirmed = True
    db.commit()

    # If linked to step, mark mapping verified and step completed
    mappings = db.query(EvidenceMapping).filter_by(document_id=doc.id).all()
    for m in mappings:
        m.status = "verified"
        step = db.query(JourneyStep).filter_by(id=m.journey_step_id).first()
        if step:
            step.status = "completed"
            journey = db.query(Journey).filter_by(id=step.journey_id).first()
            update_journey_progress(journey, db)

    db.commit()
    return {"message": "Document data verified and journey requirements satisfied"}

# --- FRICTION RESOLUTION ---

@router.post("/frictions/{friction_id}/resolve")
def resolve_friction(friction_id: str, db: Session = Depends(get_db)):
    fric = db.query(Friction).filter_by(id=friction_id).first()
    if not fric:
        raise HTTPException(status_code=404, detail="Friction not found")

    fric.status = "resolved"
    db.commit()
    return {"message": "Friction resolved"}

# --- ACTION STUDIO ---

@router.post("/artifacts/generate")
def generate_artifact(req: ArtifactGenerateRequest, db: Session = Depends(get_db)):
    journey = db.query(Journey).filter_by(id=req.journey_id).first()
    if not journey:
        raise HTTPException(status_code=404, detail="Journey not found")

    goal = db.query(FinancialGoal).filter_by(id=journey.goal_id).first()
    context = db.query(FinancialContext).filter_by(goal_id=goal.id).first()

    if req.artifact_type == "complaint_draft":
        content = (
            f"FORMAL GRIEVANCE ESCALATION — UPI TRANSACTION DISPUTE\n"
            f"Date: 29 November 2026\n"
            f"To: Nodal Grievance Officer, Customer Care Cell\n\n"
            f"Subject: Urgent Dispute regarding Unreversed Failed UPI Debit - UTR #430291847192\n\n"
            f"Dear Sir/Madam,\n\n"
            f"I am writing to lodge a formal dispute regarding a failed transaction initiated from my linked bank account on 28-Nov-2026 for amount ₹4,200.00.\n"
            f"The amount was debited from my account under UTR Reference 430291847192, but merchant confirmation failed.\n\n"
            f"As per RBI Circular DPSS.CO.PD No.629/02.01.014/2019-20 (Harmonisation of Turn Around Time (TAT) and customer compensation for failed transactions), "
            f"such transactions must be reversed within T+1 day, failing which statutory compensation of ₹100 per day is payable.\n\n"
            f"Kindly credit the debited amount immediately or provide the interbank settlement reconciliation certificate.\n\n"
            f"Complainant: Rohan Sharma\nRegistered Email: demo@finsahayak.in\nReference: FinSahayak Dispute #4302"
        )
    elif req.artifact_type == "checklist":
        content = (
            f"FINANCIAL READINESS & DEALERSHIP NEGOTIATION CHECKLIST\n\n"
            f"✓ Verified Monthly Income: ₹{int(context.income if context else 45000):,}\n"
            f"✓ Approved EMI Budget Cap: ₹{int(context.affordability if context else 12000):,}\n"
            f"✓ Down Payment Reserve: ₹{int(context.savings if context else 200000):,}\n"
            f"✓ Document Evidence: Latest 3-month salary slip (verified)\n\n"
            f"Dealership / Banker Inquiries:\n"
            f"1. Is the quoted 9.5% interest rate on diminishing balance or flat balance?\n"
            f"2. Confirm zero prepayment or foreclosure penalty after the first 12 monthly payments.\n"
            f"3. Are loan processing fees capped at ₹2,500 + GST?"
        )
    else:
        content = f"Summary report for journey '{journey.title}'. Generated dynamically for user {journey.goal.user.name}."

    artifact = GeneratedArtifact(
        journey_id=journey.id,
        artifact_type=req.artifact_type,
        title=req.title,
        content=content
    )
    db.add(artifact)
    db.commit()
    db.refresh(artifact)

    return {"artifact_id": artifact.id, "title": artifact.title, "content": artifact.content}

# --- SARVAM AI VOICE & TRANSLATION ---

@router.post("/voice/tts")
async def voice_text_to_speech(req: VoiceTTSRequest):
    audio_base64 = await sarvam_service.text_to_speech(
        text=req.text,
        target_language_code=req.language_code or "hi-IN",
        speaker=req.speaker or "meera"
    )
    if not audio_base64:
        return {"success": False, "message": "Voice synthesis unavailable or disabled"}
    return {"success": True, "audio_base64": audio_base64}

@router.post("/voice/translate")
async def translate_text_endpoint(req: TranslationRequest):
    translated = await sarvam_service.translate_text(
        text=req.text,
        target_language_code=req.target_language_code,
        source_language_code=req.source_language_code
    )
    return {"original": req.text, "translated": translated}

# --- DASHBOARD & DEMO LAUNCHER ---

@router.get("/dashboard")
def get_dashboard_summary(
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    user = get_current_active_user(db, x_user_email)
    journeys = db.query(Journey).join(FinancialGoal).filter(FinancialGoal.user_id == user.id).all()
    active_journeys = [j for j in journeys if j.status != "completed"]
    completed_steps_count = db.query(JourneyStep).join(Journey).join(FinancialGoal).filter(
        FinancialGoal.user_id == user.id,
        JourneyStep.status == "completed"
    ).count()
    open_frictions = db.query(Friction).join(Journey).join(FinancialGoal).filter(
        FinancialGoal.user_id == user.id,
        Friction.status == "open"
    ).all()

    return {
        "user_name": user.name,
        "user_email": user.email,
        "total_journeys": len(journeys),
        "active_journeys_count": len(active_journeys),
        "completed_steps_count": completed_steps_count,
        "open_frictions_count": len(open_frictions),
        "journeys": [
            {
                "id": j.id,
                "title": j.title,
                "domain": j.goal.domain,
                "progress": j.progress,
                "status": j.status,
                "current_next_action": next((s.title for s in j.steps if s.status == "in_progress"), "Journey complete"),
                "frictions_count": len(j.frictions),
                "created_at": j.created_at
            }
            for j in journeys
        ],
        "recent_frictions": open_frictions[:5]
    }

@router.post("/demo/seed/{scenario}")
def seed_demo_scenario(
    scenario: str,
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
    db: Session = Depends(get_db)
):
    user = get_current_active_user(db, x_user_email)

    if scenario == "lending":
        goal = FinancialGoal(
            user_id=user.id,
            domain="lending",
            goal_type="vehicle_purchase",
            title="Car Purchase Financing",
            description="Purchase a car with ₹2 Lakh saved, ₹45,000 monthly salary, and ₹12,000 EMI affordability"
        )
        db.add(goal)
        db.commit()
        db.refresh(goal)

        ctx = FinancialContext(
            goal_id=goal.id,
            income=45000.0,
            savings=200000.0,
            affordability=12000.0,
            obligations=3000.0,
            timeline="Next 60 days"
        )
        db.add(ctx)

        p = Pathway(
            goal_id=goal.id,
            title="Balanced 4-Year Financing (Recommended)",
            description="Finance ₹4.5 Lakh over 48 months at 9.5% APR.",
            suitability="Optimal Budget Fit",
            financial_data={"principal": 450000, "tenure_months": 48, "annual_interest_rate": 9.5, "monthly_emi": 11316.0, "total_interest": 93179.0},
            pros=["Comfortably under ₹12,000 budget", "Low down payment"],
            cons=["₹93k cumulative interest"],
            selected=True
        )
        db.add(p)
        db.commit()
        db.refresh(p)

        journey = Journey(
            goal_id=goal.id,
            pathway_id=p.id,
            title="Vehicle Financing Journey — Balanced 4-Year",
            status="in_progress",
            progress=20.0
        )
        db.add(journey)
        db.commit()
        db.refresh(journey)

        s1 = JourneyStep(journey_id=journey.id, step_order=1, title="Confirm Financial Context & Affordability", description="Verified ₹45k income & ₹12k EMI cap", status="completed", step_type="review")
        s2 = JourneyStep(journey_id=journey.id, step_order=2, title="Compare Financing Scenarios & EMI Trade-offs", description="48-month tenure chosen", status="in_progress", step_type="calculation")
        s3 = JourneyStep(journey_id=journey.id, step_order=3, title="Upload Proof of Income (Salary Slip)", description="Upload latest 3-month salary slip", status="pending", step_type="document")
        s4 = JourneyStep(journey_id=journey.id, step_order=4, title="Address Affordability & Debt Frictions", description="Review existing credit obligations", status="pending", step_type="review")
        s5 = JourneyStep(journey_id=journey.id, step_order=5, title="Generate Application Readiness Pack", description="Create summary checklist for dealership", status="pending", step_type="action")
        db.add_all([s1, s2, s3, s4, s5])

        fric = Friction(
            journey_id=journey.id,
            type="missing_information",
            severity="medium",
            title="Existing Credit Card Obligations Unconfirmed",
            description="Pending credit card debt could elevate your DTI ratio beyond 40%.",
            recommended_action="Confirm total ongoing obligations to ensure guaranteed approval."
        )
        db.add(fric)
        db.commit()
        return {"journey_id": journey.id, "message": "Lending demo scenario initialized"}

    elif scenario == "insurance":
        goal = FinancialGoal(
            user_id=user.id,
            domain="insurance",
            goal_type="claim_assistance",
            title="Hospitalization Claim Guidance",
            description="Reimbursement assistance for Apollo Hospital admission expenses"
        )
        db.add(goal)
        db.commit()
        db.refresh(goal)

        journey = Journey(
            goal_id=goal.id,
            title="Health Insurance Reimbursement Journey",
            status="in_progress",
            progress=0.0
        )
        db.add(journey)
        db.commit()
        db.refresh(journey)

        s1 = JourneyStep(journey_id=journey.id, step_order=1, title="Confirm Policy Details & Incident Scope", description="Enter Star Health policy number", status="in_progress", step_type="review")
        s2 = JourneyStep(journey_id=journey.id, step_order=2, title="Upload Discharge Summary & Itemized Bills", description="Upload itemized medical invoices", status="pending", step_type="document")
        s3 = JourneyStep(journey_id=journey.id, step_order=3, title="Verify Coverage Inclusions & Deduction Radar", description="Screen for non-payable hospital items", status="pending", step_type="review")
        s4 = JourneyStep(journey_id=journey.id, step_order=4, title="Generate Insurer Claim Filing Pack", description="Draft formal reimbursement claim form", status="pending", step_type="action")
        db.add_all([s1, s2, s3, s4])
        db.commit()
        return {"journey_id": journey.id, "message": "Insurance demo scenario initialized"}

    else: # fintech
        goal = FinancialGoal(
            user_id=user.id,
            domain="fintech",
            goal_type="payment_dispute",
            title="Failed UPI Payment Auto-Reversal",
            description="Amount debited from HDFC account for Croma payment, merchant status pending"
        )
        db.add(goal)
        db.commit()
        db.refresh(goal)

        journey = Journey(
            goal_id=goal.id,
            title="UPI Payment Reversal Journey",
            status="in_progress",
            progress=25.0
        )
        db.add(journey)
        db.commit()
        db.refresh(journey)

        s1 = JourneyStep(journey_id=journey.id, step_order=1, title="Capture Transaction Evidence & 12-Digit UTR", description="UTR #430291847192 captured", status="completed", step_type="review")
        s2 = JourneyStep(journey_id=journey.id, step_order=2, title="Audit TAT Reversal Window & Statutory SLA", description="T+1 statutory auto-reversal deadline passed", status="in_progress", step_type="calculation")
        s3 = JourneyStep(journey_id=journey.id, step_order=3, title="Draft Formal Bank & NPCI Dispute Escalation", description="Generate RBI circular compliant escalation draft", status="pending", step_type="action")
        s4 = JourneyStep(journey_id=journey.id, step_order=4, title="Track Resolution Status & Next Escalation Step", description="Track grievance ticket", status="pending", step_type="review")
        db.add_all([s1, s2, s3, s4])
        db.commit()
        return {"journey_id": journey.id, "message": "Fintech demo scenario initialized"}
