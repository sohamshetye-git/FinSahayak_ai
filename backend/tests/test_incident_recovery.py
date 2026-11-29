import pytest
from datetime import datetime, timedelta
from app.schemas.incident_schemas import (
    IncidentType, IncidentTransactionDetails, ExtractedFact, FactStatus,
    DebitCreditStatus, PrioritizedNextAction
)
from app.services.ai.rule_engine import DeterministicFinancialRuleEngine
from app.services.ai.incident_correlator import MultiDocumentEvidenceCorrelator, ResolutionPlanEngine
from app.services.ai.complaint_generator import ComplaintPackGeneratorService

def test_rbi_tat_overdue_compensation_accrual():
    """Test RBI T+1 statutory TAT breach calculation and accrued penalty."""
    past_date = (datetime.now() - timedelta(days=6)).strftime("%Y-%m-%d")
    tx = IncidentTransactionDetails(
        amount=2500.0,
        transaction_date=past_date,
        transaction_id="TEST-UTR-999888",
        payment_method="UPI"
    )

    rules = DeterministicFinancialRuleEngine.evaluate_rules(
        IncidentType.UPI_DEBIT_UNCREDITED,
        tx
    )

    upi_rule = next(r for r in rules if r.rule_id == "RBI_UPI_TAT_001")
    assert upi_rule.applicable is True
    assert upi_rule.current_status == "BREACHED_TAT_COMPENSATION_DUE"
    assert upi_rule.compensation_eligibility == "ELIGIBLE"
    assert upi_rule.total_accrued_compensation >= 400.0  # At least 4 days overdue * ₹100/day
    assert "DPSS.CO.PD No.629" in upi_rule.source

def test_multi_document_correlation_amount_mismatch_contradiction():
    """Test contradictory amounts across bank statement and merchant screenshot."""
    user_tx = IncidentTransactionDetails(amount=2500.0)
    facts = [
        ExtractedFact(
            field="transaction_amount",
            value=2500.0,
            source_document_id="doc_bank_stmt",
            source_document_name="HDFC_Account_Statement.pdf"
        ),
        ExtractedFact(
            field="transaction_amount",
            value=2000.0,
            source_document_id="doc_merchant_order",
            source_document_name="Merchant_Invoice_Receipt.pdf"
        )
    ]
    docs = [
        {"document_id": "doc_bank_stmt", "file_name": "HDFC_Account_Statement.pdf"},
        {"document_id": "doc_merchant_order", "file_name": "Merchant_Invoice_Receipt.pdf"}
    ]

    findings, contradictions, missing, reconstructed = MultiDocumentEvidenceCorrelator.correlate_evidence(
        user_declared_tx=user_tx,
        extracted_facts=facts,
        evidence_docs=docs
    )

    assert len(contradictions) >= 1
    assert contradictions[0].field_affected == "transaction_amount"
    assert contradictions[0].severity == "HIGH"
    
    # Next best action must prioritize resolving the contradiction
    action = ResolutionPlanEngine.determine_next_action(
        IncidentType.UPI_DEBIT_UNCREDITED,
        reconstructed,
        contradictions=contradictions,
        missing_info=missing,
        applicable_rules=[]
    )
    assert action.status == "NEEDS_REVIEW"
    assert "contradiction" in action.action_id.lower() or "contradict" in action.title.lower()

def test_multi_document_corroboration_utr_and_debit():
    """Test matching UTR and bank debit confirmation across two documents."""
    user_tx = IncidentTransactionDetails(amount=1800.0)
    facts = [
        ExtractedFact(
            field="utr_number",
            value="430291847192",
            source_document_id="doc_sms",
            source_document_name="Bank_Debit_SMS.txt"
        ),
        ExtractedFact(
            field="utr_number",
            value="430291847192",
            source_document_id="doc_upi",
            source_document_name="Paytm_UPI_Transfer.pdf"
        ),
        ExtractedFact(
            field="debit_status",
            value="DEBIT_CONFIRMED",
            source_document_id="doc_sms",
            source_document_name="Bank_Debit_SMS.txt"
        )
    ]
    docs = [
        {"document_id": "doc_sms", "file_name": "Bank_Debit_SMS.txt", "document_type": "bank_statement"},
        {"document_id": "doc_upi", "file_name": "Paytm_UPI_Transfer.pdf", "document_type": "payment_receipt"}
    ]

    findings, contradictions, missing, reconstructed = MultiDocumentEvidenceCorrelator.correlate_evidence(
        user_declared_tx=user_tx,
        extracted_facts=facts,
        evidence_docs=docs
    )

    assert len(contradictions) == 0
    assert reconstructed.transaction_id == "430291847192"
    assert reconstructed.debit_status == DebitCreditStatus.CONFIRMED

    # UTR finding must be marked CORROBORATED
    utr_finding = next(f for f in findings if f.finding_type == "UTR_VERIFICATION")
    assert utr_finding.status == FactStatus.CORROBORATED
    assert len(utr_finding.supporting_evidence) == 2

def test_contextual_complaint_pack_generation():
    """Test regulatory grievance pack generation without hallucinating citations."""
    past_date = (datetime.now() - timedelta(days=5)).strftime("%Y-%m-%d")
    tx = IncidentTransactionDetails(
        amount=3499.0,
        transaction_date=past_date,
        transaction_id="430291847192",
        payment_method="UPI",
        payer_bank="State Bank of India",
        merchant="Flipkart Internet Pvt Ltd",
        debit_status=DebitCreditStatus.CONFIRMED,
        merchant_confirmation_status=DebitCreditStatus.NOT_CONFIRMED
    )

    rules = DeterministicFinancialRuleEngine.evaluate_rules(IncidentType.UPI_DEBIT_UNCREDITED, tx)
    pack = ComplaintPackGeneratorService.generate_complaint_pack(
        case_id="case_test_99",
        user_name="Atharva Desai",
        user_email="atharva@example.com",
        incident_type=IncidentType.UPI_DEBIT_UNCREDITED,
        case_description="UPI debited from SBI account but Flipkart order shows failed.",
        transaction=tx,
        applicable_rules=rules,
        evidence_docs=[{"file_name": "SBI_Passbook.pdf", "document_type": "bank_statement"}],
        timeline_events=["24 Nov: Payment initiated", "24 Nov: Bank debit confirmed"]
    )

    assert "Atharva Desai" in pack.formal_complaint_draft
    assert "430291847192" in pack.formal_complaint_draft
    assert "₹3,499.00" in pack.formal_complaint_draft
    assert "DPSS.CO.PD No.629" in pack.formal_complaint_draft
    assert pack.statutory_penalty_claimed is not None
    assert "SBI_Passbook.pdf" in pack.attached_evidence_checklist[0]["document_name"]
