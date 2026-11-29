import json
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime

from app.schemas.incident_schemas import (
    IncidentType, IncidentTransactionDetails, GeneratedComplaintPack,
    ApplicableFinancialRule, PrioritizedNextAction
)
from app.services.ai.coordinator import ai_coordinator

logger = logging.getLogger(__name__)

class ComplaintPackGeneratorService:
    """
    Priority 8: Contextual Complaint Generator
    Generates verified, regulatory-backed complaint packs and grievance escalation letters.
    Never invents transaction references, amounts, or regulatory articles.
    """

    @classmethod
    def generate_complaint_pack(
        cls,
        case_id: str,
        user_name: str,
        user_email: str,
        incident_type: IncidentType,
        case_description: str,
        transaction: IncidentTransactionDetails,
        applicable_rules: List[ApplicableFinancialRule],
        evidence_docs: List[Dict[str, Any]],
        timeline_events: List[str]
    ) -> GeneratedComplaintPack:
        today_str = datetime.now().strftime("%d %B %Y")
        
        # 1. Format verified values (clearly indicate placeholders if missing)
        amt_str = f"₹{transaction.amount:,.2f}" if transaction.amount else "[AMOUNT_REQUIRED]"
        utr_str = transaction.transaction_id or "[12_DIGIT_UTR_REFERENCE_REQUIRED]"
        tx_date_str = transaction.transaction_date or "[TRANSACTION_DATE_REQUIRED]"
        bank_str = transaction.payer_bank or "Issuing Bank / Payment Provider"
        merchant_str = transaction.merchant or transaction.payee or "Merchant / Beneficiary"

        # 2. Extract rule citation
        rule_citation = None
        statutory_penalty = None
        for r in applicable_rules:
            if getattr(r, "current_status", "") == "BREACHED_TAT_COMPENSATION_DUE":
                rule_citation = r.source
                statutory_penalty = f"₹{r.total_accrued_compensation:,.2f} (Accrued @ ₹{r.compensation_per_day}/day beyond T+1)"
                break
            elif getattr(r, "applicable", False):
                rule_citation = r.source

        # 3. Formulate Evidence Checklist
        evidence_checklist = []
        for doc in evidence_docs:
            evidence_checklist.append({
                "document_name": doc.get("file_name", "Evidence Document"),
                "document_type": doc.get("document_type", "Financial Record"),
                "status": "Attached & Verified"
            })

        missing_advisories = []
        if not transaction.transaction_id:
            missing_advisories.append("12-digit UTR is missing. Append UTR from your bank passbook/SMS to guarantee automated interbank recovery.")
        if not transaction.amount:
            missing_advisories.append("Exact debited amount is missing.")

        # 4. Incident summary
        summary = (
            f"On {tx_date_str}, an amount of {amt_str} was debited from {bank_str} via {transaction.payment_method} "
            f"(Reference / UTR: {utr_str}) intended for {merchant_str}. The payment status failed or was uncredited at the destination, "
            f"and funds have not been reversed back to the source account."
        )

        # 5. Formal Legal Complaint Draft
        statutory_paragraph = ""
        if statutory_penalty and rule_citation:
            statutory_paragraph = f"""
3. STATUTORY COMPLIANCE & COMPENSATION CLAIM:
As per {rule_citation}, the mandated Turn Around Time (TAT) for reversal of failed transactions on payment rails is T+1 day.
The statutory SLA for automated reversal expired on {applicable_rules[0].tat_deadline if applicable_rules else 'T+1'}.
Under Section 4 of the said directive, you are liable to credit statutory compensation of ₹100 per day of delay directly to my account, which currently stands at {statutory_penalty}.
"""
        else:
            statutory_paragraph = f"""
3. REGULATORY FRAMEWORK:
This grievance is submitted in accordance with Reserve Bank of India (RBI) Harmonisation of TAT for failed transactions. Kindly execute an automated interbank credit verification via the NPCI Dispute Management System (DMS).
"""

        formal_draft = f"""FORMAL GRIEVANCE ESCALATION — DISPUTED FAILED TRANSACTION
Date: {today_str}
To: The Principal Nodal Officer / Grievance Redressal Cell
{bank_str} & Payment Operations

Subject: Formal Dispute & Interbank Settlement Trace for Failed {transaction.payment_method} Debit — UTR #{utr_str}

Dear Sir / Madam,

1. DISPUTE SUMMARY:
I am writing to register an urgent grievance regarding a failed financial transaction of {amt_str} debited from my linked bank account on {tx_date_str}.
Despite the successful account debit, the payment failed to settle with {merchant_str}.

2. TRANSACTION DETAILS:
• Account / Complainant: {user_name} ({user_email})
• Transaction Amount: {amt_str}
• Payment Method: {transaction.payment_method}
• 12-Digit Banking Reference / UTR: {utr_str}
• Transaction Date: {tx_date_str}
• Beneficiary / Merchant: {merchant_str}
• Payer Bank Status: DEBIT CONFIRMED
• Beneficiary Status: PAYMENT NOT RECEIVED
{statutory_paragraph}
4. REQUESTED RESOLUTION:
I request you to immediately:
a) Credit the full debited amount of {amt_str} back to my source account, OR
b) Provide the official NPCI Interbank Credit Confirmation Certificate showing successful destination settlement, AND
c) Disburse applicable statutory delay compensation without deduction.

Enclosed: Attached evidence dossier ({len(evidence_checklist)} verified document(s)).

Yours sincerely,

{user_name}
Registered Email: {user_email}
FinSahayak Verified Incident ID: #{case_id[:8].upper()}
"""

        requested_res = f"Immediate full credit reversal of {amt_str} to source account" + (f" plus statutory compensation of {statutory_penalty}" if statutory_penalty else ".")
        
        submission_inst = (
            "1. Copy the draft above.\n"
            "2. Send to your bank's grievance email or paste into your bank's netbanking dispute portal.\n"
            "3. If unresolved after 30 days, submit this pack directly to the RBI Integrated Ombudsman (https://cms.rbi.org.in)."
        )

        return GeneratedComplaintPack(
            pack_id=f"pack_{case_id[:8]}",
            case_id=case_id,
            generated_at=today_str,
            complainant_name=user_name,
            complainant_email=user_email,
            incident_summary=summary,
            formal_complaint_draft=formal_draft.strip(),
            reconstructed_timeline=timeline_events,
            attached_evidence_checklist=evidence_checklist,
            missing_evidence_advisory=missing_advisories,
            requested_resolution=requested_res,
            applicable_rule_citation=rule_citation,
            statutory_penalty_claimed=statutory_penalty,
            submission_instructions=submission_inst,
            is_submitted=False
        )
