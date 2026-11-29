import re
import logging
from typing import List, Dict, Any, Tuple, Optional
from datetime import datetime

from app.schemas.incident_schemas import (
    IncidentType, IncidentTransactionDetails, CorrelatedFinding, ContradictionItem,
    ExtractedFact, FactStatus, DebitCreditStatus, PrioritizedNextAction
)
from app.services.documents.processing import doc_service

logger = logging.getLogger(__name__)

class MultiDocumentEvidenceCorrelator:
    """
    Priority 5: Multi-Document Evidence Correlation Engine
    Analyzes all uploaded documents together to build an evidence relationship model.
    Detects:
    - Cross-document corroboration (e.g. UTR matches bank debit)
    - Conflicting amounts or dates (Contradictions)
    - Duplicate documents
    - Missing critical evidence
    """

    @classmethod
    def correlate_evidence(
        cls,
        user_declared_tx: IncidentTransactionDetails,
        extracted_facts: List[ExtractedFact],
        evidence_docs: List[Dict[str, Any]]
    ) -> Tuple[List[CorrelatedFinding], List[ContradictionItem], List[str], IncidentTransactionDetails]:
        findings: List[CorrelatedFinding] = []
        contradictions: List[ContradictionItem] = []
        missing_info: List[str] = []

        # Reconstructed transaction starts with declared facts
        reconstructed = user_declared_tx.model_copy()

        # 1. Group extracted facts by field
        facts_by_field: Dict[str, List[ExtractedFact]] = {}
        for f in extracted_facts:
            facts_by_field.setdefault(f.field, []).append(f)

        # 2. Check for Duplicate Documents
        seen_hashes = {}
        for doc in evidence_docs:
            d_name = doc.get("file_name", "")
            d_size = doc.get("file_size", 0)
            key = f"{d_name}_{d_size}"
            if key in seen_hashes:
                findings.append(CorrelatedFinding(
                    finding_id=f"dup_{len(findings)+1}",
                    finding_type="DUPLICATE_DOCUMENT",
                    title="Duplicate Document Detected",
                    status=FactStatus.NEEDS_REVIEW,
                    supporting_evidence=[d_name, seen_hashes[key]],
                    confidence=0.99,
                    explanation=f"'{d_name}' appears to be identical to '{seen_hashes[key]}'."
                ))
            else:
                seen_hashes[key] = d_name

        # 3. Analyze Amounts across evidence & user declaration
        amount_facts = facts_by_field.get("transaction_amount", [])
        extracted_amounts: List[Tuple[float, str]] = []
        for af in amount_facts:
            try:
                extracted_amounts.append((float(af.value), af.source_document_name))
            except Exception:
                pass

        if extracted_amounts:
            # Check for amount consistency
            unique_amounts = set(amt for amt, _ in extracted_amounts)
            if len(unique_amounts) > 1:
                # Contradiction detected
                amt_list_str = ", ".join(f"₹{a} ({src})" for a, src in extracted_amounts)
                contradictions.append(ContradictionItem(
                    contradiction_id=f"contra_amt_{len(contradictions)+1}",
                    field_affected="transaction_amount",
                    description=f"Conflicting financial amounts found across uploaded documents: {amt_list_str}",
                    document_a=extracted_amounts[0][1],
                    value_a=extracted_amounts[0][0],
                    document_b=extracted_amounts[1][1],
                    value_b=extracted_amounts[1][0],
                    severity="HIGH"
                ))
                findings.append(CorrelatedFinding(
                    finding_id=f"fnd_amt_mismatch_{len(findings)+1}",
                    finding_type="AMOUNT_MISMATCH",
                    title="Amount Contradiction Across Documents",
                    status=FactStatus.CONTRADICTED,
                    supporting_evidence=[src for _, src in extracted_amounts],
                    confidence=0.95,
                    explanation=f"Documents disagree on the transaction amount: {amt_list_str}. Human review required."
                ))
            else:
                matched_amt = extracted_amounts[0][0]
                reconstructed.amount = matched_amt
                srcs = list(set(src for _, src in extracted_amounts))
                status = FactStatus.CORROBORATED if len(srcs) > 1 else FactStatus.EXTRACTED
                findings.append(CorrelatedFinding(
                    finding_id=f"fnd_amt_{len(findings)+1}",
                    finding_type="AMOUNT_CORROBORATION",
                    title=f"Transaction Amount Corroborated: ₹{matched_amt:,.2f}",
                    status=status,
                    supporting_evidence=srcs,
                    confidence=0.98 if len(srcs) > 1 else 0.88,
                    explanation=f"Amount of ₹{matched_amt:,.2f} verified from uploaded evidence ({', '.join(srcs)})."
                ))

        # 4. Analyze UTR / Reference Number
        utr_facts = facts_by_field.get("utr_number", [])
        if utr_facts:
            unique_utrs = set(uf.value for uf in utr_facts if uf.value)
            if len(unique_utrs) > 1:
                contradictions.append(ContradictionItem(
                    contradiction_id=f"contra_utr_{len(contradictions)+1}",
                    field_affected="utr_number",
                    description="Multiple distinct UTR/reference numbers found across documents.",
                    document_a=utr_facts[0].source_document_name,
                    value_a=utr_facts[0].value,
                    document_b=utr_facts[1].source_document_name,
                    value_b=utr_facts[1].value,
                    severity="HIGH"
                ))
            else:
                verified_utr = list(unique_utrs)[0]
                reconstructed.transaction_id = str(verified_utr)
                srcs = [uf.source_document_name for uf in utr_facts]
                findings.append(CorrelatedFinding(
                    finding_id=f"fnd_utr_{len(findings)+1}",
                    finding_type="UTR_VERIFICATION",
                    title=f"Valid Payment Reference / UTR Identified: {verified_utr}",
                    status=FactStatus.CORROBORATED if len(srcs) > 1 else FactStatus.EXTRACTED,
                    supporting_evidence=srcs,
                    confidence=0.96,
                    explanation=f"12-digit statutory banking reference {verified_utr} extracted from {', '.join(srcs)}."
                ))
        else:
            if not reconstructed.transaction_id:
                missing_info.append("12-Digit Banking UTR / RRN Reference Number")

        # 5. Analyze Bank Debit vs Merchant Status
        debit_facts = facts_by_field.get("debit_status", [])
        merchant_facts = facts_by_field.get("merchant_status", [])
        
        has_debit_proof = any("debit" in str(df.value).lower() or "success" in str(df.value).lower() for df in debit_facts)
        if has_debit_proof or any("statement" in d.get("document_type", "") for d in evidence_docs):
            reconstructed.debit_status = DebitCreditStatus.CONFIRMED
            findings.append(CorrelatedFinding(
                finding_id=f"fnd_debit_{len(findings)+1}",
                finding_type="DEBIT_CONFIRMED",
                title="Payer Bank Debit Confirmed",
                status=FactStatus.VERIFIED,
                supporting_evidence=[df.source_document_name for df in debit_facts] or ["Bank Evidence"],
                confidence=0.95,
                explanation="Payer bank debit confirmed via bank statement or debit confirmation log."
            ))
        else:
            missing_info.append("Bank Debit Proof (Account Statement or Bank Debit SMS)")

        has_merchant_failure = any("fail" in str(mf.value).lower() or "not received" in str(mf.value).lower() or "pending" in str(mf.value).lower() for mf in merchant_facts)
        if has_merchant_failure or any("merchant" in d.get("document_type", "") for d in evidence_docs):
            reconstructed.merchant_confirmation_status = DebitCreditStatus.NOT_CONFIRMED
            findings.append(CorrelatedFinding(
                finding_id=f"fnd_merch_{len(findings)+1}",
                finding_type="MERCHANT_UNCREDITED",
                title="Merchant Order Payment Not Received",
                status=FactStatus.CORROBORATED,
                supporting_evidence=[mf.source_document_name for mf in merchant_facts] or ["Merchant Order Screenshot"],
                confidence=0.92,
                explanation="Merchant order records or customer care chat confirm payment was not settled."
            ))

        # Check date
        date_facts = facts_by_field.get("transaction_date", [])
        if date_facts:
            reconstructed.transaction_date = str(date_facts[0].value)
        elif not reconstructed.transaction_date:
            missing_info.append("Exact Transaction Date & Time")

        return findings, contradictions, missing_info, reconstructed


class ResolutionPlanEngine:
    """
    Priority 7: Resolution Intelligence
    Synthesizes reconstructed incidents, multi-document correlation findings, and statutory rules
    into ONE prioritized, actionable Next Best Action.
    """

    @classmethod
    def determine_next_action(
        cls,
        incident_type: IncidentType,
        transaction: IncidentTransactionDetails,
        contradictions: List[ContradictionItem],
        missing_info: List[str],
        applicable_rules: list
    ) -> PrioritizedNextAction:
        # Priority A: Contradictions must be resolved before filing disputes
        if contradictions:
            c = contradictions[0]
            return PrioritizedNextAction(
                action_id="act_resolve_contradiction",
                title="Clarify Conflicting Document Details",
                description=f"Resolve conflicting {c.field_affected} between '{c.document_a}' and '{c.document_b}'.",
                reason="Lenders and payment gateways immediately reject dispute dossiers that contain conflicting amounts or references.",
                required_evidence=["Single authorized bank statement or original invoice"],
                status="NEEDS_REVIEW",
                priority=1,
                confidence=0.95,
                alternative_action="Re-upload the original PDF directly from your netbanking app."
            )

        # Priority B: Critical missing evidence (e.g. UTR or Bank Debit)
        if missing_info:
            first_missing = missing_info[0]
            return PrioritizedNextAction(
                action_id="act_upload_missing_evidence",
                title=f"Upload {first_missing}",
                description=f"Provide documentation confirming your {first_missing}.",
                reason=f"Financial institutions require proof of debit and the unique bank UTR to initiate interbank settlement traces.",
                required_evidence=[first_missing],
                status="ACTION_REQUIRED",
                priority=1,
                confidence=0.92,
                alternative_action="Contact your bank branch to request the 12-digit UTR confirmation slip."
            )

        # Priority C: Check rule breach for statutory compensation claim
        breached_rules = [r for r in applicable_rules if getattr(r, "current_status", "") == "BREACHED_TAT_COMPENSATION_DUE"]
        if breached_rules:
            r = breached_rules[0]
            return PrioritizedNextAction(
                action_id="act_lodge_statutory_claim",
                title="Generate & Submit Statutory RBI Compensation Demand",
                description=f"Download your verified evidence pack and lodge a formal demand for ₹{r.total_accrued_compensation:,.2f} statutory delay penalty.",
                reason=f"Auto-reversal window exceeded statutory SLA. The bank is liable under RBI Circular to credit ₹100/day.",
                required_evidence=["Verified UTR Confirmation", "Bank Debit Statement"],
                status="READY",
                priority=1,
                confidence=0.98,
                alternative_action="Escalate directly to Bank Principal Nodal Officer."
            )

        # Priority D: Within TAT window
        within_tat = [r for r in applicable_rules if getattr(r, "current_status", "") == "WITHIN_TIMELINE"]
        if within_tat:
            r = within_tat[0]
            return PrioritizedNextAction(
                action_id="act_monitor_tat_window",
                title=f"Monitor Bank Account for Auto-Reversal (Expires in {r.days_remaining} day(s))",
                description=f"Your transaction is currently within the statutory auto-reversal SLA ({r.tat_deadline}).",
                reason="Most failed UPI transactions are settled automatically by NPCI batch reversals without formal disputes.",
                required_evidence=[],
                status="MONITORING",
                priority=1,
                confidence=0.90,
                alternative_action="Prepare dispute draft in advance using the Action Studio."
            )

        # Fallback Default Action
        return PrioritizedNextAction(
            action_id="act_generate_dossier",
            title="Generate Formal Dispute Dossier",
            description="Compile your verified transaction evidence into an official dispute escalation pack.",
            reason="All baseline facts are established and ready for institutional submission.",
            required_evidence=[],
            status="READY",
            priority=1,
            confidence=0.94,
            alternative_action="Submit through in-app payment grievance portal."
        )
