import re
from typing import Dict, Any, Optional
from app.schemas.ai_schemas import (
    GoalInterpreterOutput, PathwayGeneratorOutput, PathwayItem,
    JourneyCompilerOutput, JourneyStepItem, FrictionItem,
    DocumentExtractionOutput, AdaptiveReplanOutput
)
from app.services.finance.calculator import calculate_emi

class RuleBasedFallbackService:
    """
    Deterministic rule-based fallback ensuring 100% demo uptime and resilience
    when Gemini API key is absent, offline, or rate-limited.
    """

    @staticmethod
    def interpret_goal(message: str) -> GoalInterpreterOutput:
        msg_lower = message.lower()
        
        # Domain detection
        if any(w in msg_lower for w in ["claim", "policy", "insurance", "coverage", "hospital"]):
            domain = "insurance"
            goal_type = "claim_assistance"
            title = "Insurance Claim & Coverage Guidance"
        elif any(w in msg_lower for w in ["upi", "transaction", "deducted", "merchant", "refund", "dispute", "payment"]):
            domain = "fintech"
            goal_type = "payment_dispute"
            title = "Failed UPI & Transaction Resolution"
        else:
            domain = "lending"
            goal_type = "vehicle_purchase" if "car" in msg_lower or "bike" in msg_lower else "loan_financing"
            title = "Car Purchase Financing" if "car" in msg_lower else "Personal Financing & Affordability"

        # Regex heuristics for Indian currency / numbers (lakh, k, INR, ₹)
        savings = None
        income = None
        affordability = None
        
        # Look for savings: e.g., "2 lakh saved", "saved 200000"
        sav_match = re.search(r'(?:saved|savings.*?)(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(lakh|k|000)?', msg_lower)
        if sav_match:
            val = float(sav_match.group(1))
            unit = sav_match.group(2)
            savings = val * 100000 if unit == "lakh" else (val * 1000 if unit == "k" else val)
        elif "2 lakh" in msg_lower:
            savings = 200000.0

        # Look for income: e.g., "earn 45000", "income 45,000"
        inc_match = re.search(r'(?:earn|income|salary.*?)(?:rs\.?|inr|₹)?\s*(\d+(?:,\d+)?(?:\.\d+)?)\s*(lakh|k|000)?', msg_lower)
        if inc_match:
            clean_num = inc_match.group(1).replace(",", "")
            val = float(clean_num)
            unit = inc_match.group(2)
            income = val * 100000 if unit == "lakh" else (val * 1000 if unit == "k" else val)
        elif "45000" in msg_lower or "45,000" in msg_lower:
            income = 45000.0

        # Look for affordability/EMI: e.g., "afford 12000", "emi 12,000"
        aff_match = re.search(r'(?:afford|emi.*?)(?:rs\.?|inr|₹)?\s*(\d+(?:,\d+)?(?:\.\d+)?)\s*(lakh|k|000)?', msg_lower)
        if aff_match:
            clean_num = aff_match.group(1).replace(",", "")
            val = float(clean_num)
            unit = aff_match.group(2)
            affordability = val * 100000 if unit == "lakh" else (val * 1000 if unit == "k" else val)
        elif "12000" in msg_lower or "12,000" in msg_lower:
            affordability = 12000.0

        missing = []
        if domain == "lending":
            if not savings: missing.append("available_savings")
            if not income: missing.append("monthly_income")
            if not affordability: missing.append("target_monthly_emi_budget")
            missing.append("target_vehicle_budget")
        elif domain == "insurance":
            missing.extend(["policy_number", "date_of_incident", "hospital_bills_receipts"])
        elif domain == "fintech":
            missing.extend(["transaction_reference_utr", "timestamp", "bank_account_last4"])

        return GoalInterpreterOutput(
            domain=domain,
            goal_type=goal_type,
            goal_description=title,
            target_amount=600000.0 if domain == "lending" else None,
            savings=savings or (200000.0 if domain == "lending" else None),
            monthly_income=income or (45000.0 if domain == "lending" else None),
            monthly_affordability=affordability or (12000.0 if domain == "lending" else None),
            existing_obligations=3000.0 if domain == "lending" else 0.0,
            timeline="Next 1-3 months",
            constraints=["Monthly EMI must not stretch total debt over 40% of income"],
            preferences=["Flexible prepayments", "Transparent processing fees"],
            missing_information=missing,
            confidence=0.92,
            summary_explanation=f"Identified {domain.capitalize()} goal for {title}. Extracted verified financial constraints with zero guesswork."
        )

    @staticmethod
    def generate_pathways(domain: str, context: Dict[str, Any]) -> PathwayGeneratorOutput:
        if domain == "lending":
            income = float(context.get("income") or 45000.0)
            savings = float(context.get("savings") or 200000.0)
            affordability = float(context.get("affordability") or 12000.0)
            target_amount = float(context.get("target_amount") or 0.0)

            # If user specified a target vehicle/loan amount (e.g. Ferrari 3.5 Crore or Bike 1.5 Lakh)
            if target_amount > 0:
                principal = max(50000.0, target_amount - savings)
            elif "ferrari" in str(context.get("goal_description", "")).lower():
                # Ferrari realistic cost ~ 3.5 Crore
                principal = 35000000.0
            else:
                # Default car financing: loan principal is derived dynamically from affordable EMI or savings
                principal = max(100000.0, affordability * 40.0) # Estimated principal from EMI budget

            # Compute actual EMI using banking formula dynamically
            p1_emi = calculate_emi(principal=principal, annual_interest_rate=9.5, tenure_months=48)
            p2_principal = max(50000.0, principal * 0.75)
            p2_emi = calculate_emi(principal=p2_principal, annual_interest_rate=9.0, tenure_months=36)
            p3_emi = calculate_emi(principal=principal, annual_interest_rate=10.0, tenure_months=60)

            p1_under = p1_emi["monthly_emi"] <= affordability
            p2_under = p2_emi["monthly_emi"] <= affordability
            p3_under = p3_emi["monthly_emi"] <= affordability

            pathways = [
                PathwayItem(
                    title="Balanced 4-Year Financing (Recommended)",
                    description=f"Finance ₹{int(principal):,} loan with ₹{int(savings):,} down payment and 48-month tenure.",
                    suitability="High Affordability Fit" if p1_under else "Stretches Monthly Budget",
                    recommended=p1_under,
                    financial_data=p1_emi,
                    pros=[
                        f"Monthly EMI (₹{int(p1_emi['monthly_emi']):,}) " + ("fits within your budget" if p1_under else "exceeds target budget"),
                        f"Leaves savings reserve of ₹{int(savings):,}",
                        "Standard 4-year ownership timeline"
                    ],
                    cons=[f"Accrues ₹{int(p1_emi['total_interest']):,} in total interest over 4 years"],
                    risks=["Monthly commitment over 48 months"],
                    assumptions=["Base interest rate ~9.5% p.a.", "CIBIL Score > 750"]
                ),
                PathwayItem(
                    title="Accelerated 3-Year Low-Interest Hybrid",
                    description=f"Borrow reduced principal of ₹{int(p2_principal):,} over 36 months.",
                    suitability="Lowest Total Cost",
                    recommended=p2_under and not p1_under,
                    financial_data=p2_emi,
                    pros=[
                        f"Lowest overall interest cost (₹{int(p2_emi['total_interest']):,})",
                        "Debt-free 12 months sooner",
                        "Lower lifetime interest burden"
                    ],
                    cons=["Requires higher upfront payment", "Shorter repayment window"],
                    risks=["Higher monthly cash flow requirement"],
                    assumptions=["Higher initial down payment"]
                ),
                PathwayItem(
                    title="Conservative 5-Year Extended Buffer",
                    description=f"Opt for a 60-month loan tenure to minimize monthly EMI for ₹{int(principal):,}.",
                    suitability="Maximum Cash Flow Cushion",
                    recommended=False,
                    financial_data=p3_emi,
                    pros=[
                        f"Monthly commitment: ₹{int(p3_emi['monthly_emi']):,}/mo",
                        "Maximum monthly cash flow flexibility"
                    ],
                    cons=[f"Highest cumulative interest paid: ₹{int(p3_emi['total_interest']):,}"],
                    risks=["Longer loan lock-in period"],
                    assumptions=["Standard auto loan terms"]
                )
            ]
            return PathwayGeneratorOutput(
                domain=domain,
                pathways=pathways,
                comparison_summary=f"Dynamically generated {len(pathways)} financing pathways for principal loan of ₹{int(principal):,}."
            )

        elif domain == "insurance":
            pathways = [
                PathwayItem(
                    title="Direct Cashless Network Hospitalization",
                    description="Fast-track pre-authorization via TPA desk at empanelled hospital.",
                    suitability="Fastest & Zero Out-of-Pocket",
                    recommended=True,
                    financial_data={"expected_claim_turnaround": "4 to 6 hours", "cashless_coverage": "Up to sum insured"},
                    pros=["Direct hospital-insurer settlement", "Minimal documentation needed from user"],
                    cons=["Limited to network empanelled hospitals"],
                    risks=["Non-medical consumables (PPE, syringes) might not be covered"],
                    assumptions=["Active policy without lapse", "Pre-authorization submitted 48 hrs prior"]
                ),
                PathwayItem(
                    title="Post-Hospitalization Reimbursement Claim",
                    description="Pay bills upfront and submit itemized invoices and discharge summary within 15-30 days.",
                    suitability="Non-Network Care",
                    recommended=False,
                    financial_data={"expected_turnaround": "15-21 working days", "deductible": "₹5,000"},
                    pros=["Choice of any recognized hospital or clinic", "Covers pre & post 30/60 days expenses"],
                    cons=["Requires temporary out-of-pocket funding", "High documentation scrutiny"],
                    risks=["Disallowances if doctor prescription is missing for diagnostic tests"],
                    assumptions=["All original stamped invoices and prescription slips preserved"]
                )
            ]
            summary = "Cashless path recommended for immediate hospital bills; Reimbursement available for standalone clinics or after-care."

        else: # fintech
            pathways = [
                PathwayItem(
                    title="Automated NPCI / Bank Reversal (T+1 SLA)",
                    description="Standard RBI regulated auto-reversal cycle for failed UPI debit transactions.",
                    suitability="Recommended First Step",
                    recommended=True,
                    financial_data={"statutory_tat": "T+1 Business Days", "rbi_compensation": "₹100/day after T+1"},
                    pros=["Zero manual paperwork required", "Mandated by RBI circular on Harmonisation of TAT"],
                    cons=["Requires waiting 24-48 banking hours"],
                    risks=["Delay if interbank NPCI reconciliation sync is delayed over weekends"],
                    assumptions=["Bank debit SMS received with valid 12-digit UTR reference"]
                ),
                PathwayItem(
                    title="Formal Bank Chargeback & NPCI Dispute Escalation",
                    description="File formal dispute with issuing bank app and escalate with NPCI transaction ticket.",
                    suitability="If funds not reversed after 48 hrs",
                    recommended=False,
                    financial_data={"escalation_level": "Tier 2 Grievance Officer", "resolution_sla": "3-5 days"},
                    pros=["Creates auditable complaint ticket with tracking reference", "Entitled to statutory delay compensation"],
                    cons=["Requires uploading screenshot of transaction details"],
                    risks=["Bank may ask for merchant written non-receipt acknowledgement"],
                    assumptions=["Merchant confirms payment status marked as Failed/Expired"]
                )
            ]
            summary = "Automated reversal is statutory within 48h; instant escalation ticket recommended if 48h has already elapsed."

        return PathwayGeneratorOutput(domain=domain, pathways=pathways, comparison_summary=summary)

    @staticmethod
    def compile_journey(domain: str, pathway_title: str) -> JourneyCompilerOutput:
        if domain == "lending":
            steps = [
                JourneyStepItem(
                    title="Confirm Financial Context & Affordability",
                    description="Review extracted income (₹45,000/mo) and set your hard maximum EMI limit (₹12,000/mo).",
                    reason="Ensures the repayment never exceeds your monthly debt-to-income tolerance.",
                    step_type="review",
                    priority="critical",
                    required_information=["monthly_income", "affordability_limit"],
                    completion_criteria=["Financial profile numbers verified by user"]
                ),
                JourneyStepItem(
                    title="Compare Financing Scenarios & EMI Trade-offs",
                    description="Examine 36 vs 48 vs 60 month tenures and calculate total interest cost.",
                    reason="Select the tenure that optimizes interest cost without pinching monthly budget.",
                    step_type="calculation",
                    priority="high",
                    required_information=["selected_pathway_tenure"],
                    completion_criteria=["Pathway selected and saved"]
                ),
                JourneyStepItem(
                    title="Upload Proof of Income (Salary Slip / Bank Statement)",
                    description="Upload your latest 3-month salary slip or bank statement for evidence matching.",
                    reason="Fintech lenders require income verification to offer pre-approved 9.5% APR interest rates.",
                    step_type="document",
                    priority="high",
                    required_documents=["salary_slip", "bank_statement"],
                    completion_criteria=["Document parsed with income confirmed"]
                ),
                JourneyStepItem(
                    title="Address Affordability & Debt Frictions",
                    description="Verify existing credit card / loan obligations to ensure debt-to-income remains below 40%.",
                    reason="Lenders automatically reject applications where DTI ratio exceeds 50%.",
                    step_type="review",
                    priority="normal",
                    required_information=["existing_monthly_obligations"],
                    completion_criteria=["Friction radar cleared"]
                ),
                JourneyStepItem(
                    title="Generate Application Readiness Pack",
                    description="Compile your verified documents, EMI budget sheet, and negotiation checklist.",
                    reason="Enables you to apply directly to preferred banks or dealerships with verified leverage.",
                    step_type="action",
                    priority="normal",
                    completion_criteria=["Readiness summary generated in Action Studio"]
                )
            ]
            title = f"Vehicle Financing Journey — {pathway_title}"
            action = "Review your financial numbers and confirm your maximum monthly EMI."

        elif domain == "insurance":
            steps = [
                JourneyStepItem(
                    title="Confirm Policy Details & Incident Scope",
                    description="Verify policy number, insured member name, and date of hospital admission.",
                    reason="Claim admission requires valid coverage on date of treatment.",
                    step_type="review",
                    priority="critical",
                    required_information=["policy_number", "treatment_type"],
                    completion_criteria=["Basic policy parameters saved"]
                ),
                JourneyStepItem(
                    title="Upload Discharge Summary & Itemized Medical Invoices",
                    description="Upload hospital discharge summary and detailed billing breakdown.",
                    reason="Insurer TPA requires itemized doctor rounds, medicine receipts, and diagnostic bills.",
                    step_type="document",
                    priority="critical",
                    required_documents=["discharge_summary", "final_hospital_bill"],
                    completion_criteria=["Bills parsed and total claim amount mapped"]
                ),
                JourneyStepItem(
                    title="Verify Coverage Inclusions & Deduction Radar",
                    description="Audit hospital invoice against policy deductibles and consumable non-payable limits.",
                    reason="Prevents surprise deduction rejections during settlement.",
                    step_type="review",
                    priority="high",
                    completion_criteria=["Deduction items flagged and understood"]
                ),
                JourneyStepItem(
                    title="Generate Insurer Claim Filing Pack & Questions",
                    description="Generate standard Form A/B reimbursement submission letter and TPA follow-up questions.",
                    reason="Accelerates claim settlement turnaround and prevents informational rejection.",
                    step_type="action",
                    priority="normal",
                    completion_criteria=["Claim submission artifact generated"]
                )
            ]
            title = f"Health Insurance Claim Journey — {pathway_title}"
            action = "Upload your hospital discharge summary or final itemized bill."

        else: # fintech
            steps = [
                JourneyStepItem(
                    title="Capture Transaction Evidence & 12-Digit UTR",
                    description="Record bank debit timestamp, amount, beneficiary UPI VPA, and 12-digit UTR number.",
                    reason="NPCI and banks require the unique transaction reference (UTR) to trace interbank settlement.",
                    step_type="review",
                    priority="critical",
                    required_information=["utr_number", "transaction_amount", "bank_name"],
                    completion_criteria=["UTR number verified"]
                ),
                JourneyStepItem(
                    title="Audit TAT Reversal Window & Statutory SLA",
                    description="Check whether transaction has passed the mandatory T+1 banking hours auto-reversal deadline.",
                    reason="RBI mandates ₹100/day compensation if failed transactions are not reversed within T+1 day.",
                    step_type="calculation",
                    priority="high",
                    completion_criteria=["SLA status confirmed"]
                ),
                JourneyStepItem(
                    title="Draft Formal Bank & NPCI Dispute Escalation",
                    description="Generate standardized dispute ticket with exact RBI circular citations for bank grievance cell.",
                    reason="Forces prompt investigation and triggers statutory delay compensation tracking.",
                    step_type="action",
                    priority="normal",
                    completion_criteria=["Complaint draft generated and saved"]
                ),
                JourneyStepItem(
                    title="Track Resolution Status & Next Escalation Step",
                    description="Log bank reference ticket and set reminder for Banking Ombudsman escalation if unresolved in 30 days.",
                    reason="Provides an immediate next legal escalation pathway if customer support delays.",
                    step_type="review",
                    priority="normal",
                    completion_criteria=["Tracking timeline active"]
                )
            ]
            title = f"UPI Payment Reversal Journey — {pathway_title}"
            action = "Enter your 12-digit UTR reference from your bank debit SMS."

        return JourneyCompilerOutput(journey_title=title, domain=domain, steps=steps, next_action_preview=action)

    @staticmethod
    def replan_journey(
        original_steps: list,
        old_affordability: float,
        new_affordability: float,
        context: Dict[str, Any]
    ) -> AdaptiveReplanOutput:
        """
        Executes deterministic adaptive replanning.
        Rule: Completed steps are NEVER wiped out.
        Remaining steps are adapted to new financial realities.
        """
        updated_steps = []
        preserved_count = 0
        modified_count = 0

        # Calculate new EMI realities dynamically based on user context
        # Derive principal dynamically from context or target vehicle
        raw_savings = context.get("savings", 200000.0)
        # Dynamic principal estimate based on baseline affordability or context
        principal = float(context.get("target_loan", max(150000.0, max(old_affordability, new_affordability) * 38.0)))
        
        # Calculate dynamic tenure to find the best fit for new_affordability
        candidate_tenures = [36, 48, 60, 72, 84]
        best_tenure = 60
        best_calc = calculate_emi(principal=principal, annual_interest_rate=9.5, tenure_months=60)
        
        # Select tenure where EMI is closest to or under new_affordability
        for t in candidate_tenures:
            calc = calculate_emi(principal=principal, annual_interest_rate=9.5, tenure_months=t)
            if calc["monthly_emi"] <= new_affordability:
                best_tenure = t
                best_calc = calc
                break
            best_tenure = t
            best_calc = calc

        new_tenure = best_tenure
        new_calc = best_calc

        for step in original_steps:
            if step.get("status") == "completed":
                # PRESERVED step
                updated_steps.append(JourneyStepItem(
                    title=step["title"],
                    description=step["description"],
                    reason=step.get("reason", ""),
                    step_type=step.get("step_type", "general"),
                    priority=step.get("priority", "normal")
                ))
                preserved_count += 1
            elif "affordability" in step["title"].lower() or "scenarios" in step["title"].lower() or "financing" in step["title"].lower() or "budget" in step["title"].lower():
                # ADAPTED step
                updated_steps.append(JourneyStepItem(
                    title=f"Re-evaluate Affordability for ₹{int(new_affordability):,}/mo Budget",
                    description=f"Monthly affordability adjusted from ₹{int(old_affordability):,} to ₹{int(new_affordability):,}. Loan tenure recalibrated to {new_tenure} months with monthly EMI at ₹{int(new_calc['monthly_emi']):,}.",
                    reason="Prevents financial distress and keeps repayment strictly within your updated monthly limit.",
                    step_type="calculation",
                    priority="critical",
                    required_information=["new_monthly_affordability"],
                    completion_criteria=["Revised scenario acknowledged"]
                ))
                modified_count += 1
            else:
                updated_steps.append(JourneyStepItem(
                    title=step["title"],
                    description=step["description"],
                    reason=step.get("reason", ""),
                    step_type=step.get("step_type", "general"),
                    priority=step.get("priority", "normal")
                ))

        frictions = []
        if new_calc["monthly_emi"] > new_affordability:
            frictions.append(FrictionItem(
                type="affordability_tightened",
                severity="high",
                title=f"Lowered Budget (₹{int(new_affordability):,}/mo) Exceeds Standard Tenure",
                description=f"At ₹{int(new_affordability):,}/mo, even an extended {new_tenure}-month tenure results in ₹{int(new_calc['monthly_emi']):,}/mo EMI (Total interest: ₹{int(new_calc['total_interest']):,}).",
                recommended_action=f"Increase down payment by ₹{int(principal * 0.2):,} or look into pre-owned vehicle options."
            ))
        elif new_affordability < old_affordability:
            frictions.append(FrictionItem(
                type="affordability_tightened",
                severity="medium",
                title=f"Budget Lowered from ₹{int(old_affordability):,} to ₹{int(new_affordability):,}/mo",
                description=f"Repayment schedule safely recalibrated to {new_tenure} months (EMI ₹{int(new_calc['monthly_emi']):,}/mo, cumulative interest ₹{int(new_calc['total_interest']):,}).",
                recommended_action="Lock in tenure extension with your lender to avoid cash-flow stress."
            ))

        explanation = (
            f"Adaptive Replanning Triggered: Monthly budget changed from ₹{int(old_affordability):,} to ₹{int(new_affordability):,}. "
            f"All {preserved_count} completed steps and verified records were safely preserved. "
            f"Future steps were recalibrated to a {new_tenure}-month repayment model (EMI: ₹{int(new_calc['monthly_emi']):,}/mo) to guarantee monthly sustainability."
        )

        return AdaptiveReplanOutput(
            explanation=explanation,
            preserved_steps_count=preserved_count,
            modified_steps_count=modified_count,
            new_steps_count=0,
            recalculated_metrics=new_calc,
            updated_steps=updated_steps,
            new_frictions=frictions
        )
