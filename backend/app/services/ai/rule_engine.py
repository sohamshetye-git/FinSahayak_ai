from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from app.schemas.incident_schemas import (
    IncidentType, ApplicableFinancialRule, IncidentTransactionDetails, DebitCreditStatus
)

class DeterministicFinancialRuleEngine:
    """
    Priority 6: Deterministic Financial Rule Engine
    Never asks an LLM to calculate financial deadlines, compensation, eligibility, or resolution status.
    All rules are explicitly defined, versioned, source-backed, and independently verifiable.
    """

    RBI_TAT_CIRCULAR = "RBI DPSS.CO.PD No.629/02.01.014/2019-20 (Harmonisation of Turn Around Time (TAT) and customer compensation for failed transactions)"
    NPCI_UPI_CIRCULAR = "NPCI UPI Operating Guidelines v3.1 / Dispute Management System (DMS) Standard"
    CARDS_CHARGEBACK_RULE = "RBI Master Direction on Credit and Debit Card Issuance & Conduct 2022 / Chargeback Guidelines"

    @classmethod
    def evaluate_rules(
        cls,
        incident_type: IncidentType,
        transaction: IncidentTransactionDetails,
        complaint_history_date: Optional[str] = None
    ) -> List[ApplicableFinancialRule]:
        rules: List[ApplicableFinancialRule] = []

        # 1. Evaluate UPI Failure Rule (T+1 Reversal Rule)
        upi_rule = cls._evaluate_upi_failure_rule(incident_type, transaction)
        if upi_rule:
            rules.append(upi_rule)

        # 2. Evaluate Merchant Double Debit Rule
        double_debit_rule = cls._evaluate_double_debit_rule(incident_type, transaction)
        if double_debit_rule:
            rules.append(double_debit_rule)

        # 3. Evaluate Failed Reversal Escalation to Banking Ombudsman (30-day escalation rule)
        ombudsman_rule = cls._evaluate_ombudsman_escalation_rule(complaint_history_date)
        if ombudsman_rule:
            rules.append(ombudsman_rule)

        return rules

    @classmethod
    def _parse_date(cls, date_str: Optional[str]) -> Optional[datetime]:
        if not date_str:
            return None
        # Try common formats
        for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%dT%H:%M:%S", "%d-%b-%Y"):
            try:
                return datetime.strptime(date_str[:10], fmt)
            except Exception:
                continue
        return None

    @classmethod
    def _evaluate_upi_failure_rule(
        cls,
        incident_type: IncidentType,
        transaction: IncidentTransactionDetails
    ) -> Optional[ApplicableFinancialRule]:
        is_upi = (transaction.payment_method or "").upper() == "UPI" or "UPI" in incident_type.value
        if not is_upi and incident_type not in (
            IncidentType.UPI_DEBIT_UNCREDITED,
            IncidentType.MERCHANT_PAYMENT_FAILURE,
            IncidentType.TRANSACTION_PENDING
        ):
            return None

        # Determine TAT days (T + 1 business day for Auto-Reversal in UPI P2M/P2P)
        tat_days = 1
        tx_dt = cls._parse_date(transaction.transaction_date)
        now = datetime.now()

        if not tx_dt:
            return ApplicableFinancialRule(
                rule_id="RBI_UPI_TAT_001",
                rule_version="2019.1",
                source=cls.RBI_TAT_CIRCULAR,
                rule_title="RBI Statutory TAT for Failed UPI Transactions (T+1 Reversal)",
                applicable=True,
                tat_days=tat_days,
                tat_deadline=None,
                current_status="NEEDS_REVIEW",
                days_elapsed=0,
                days_remaining=0,
                compensation_per_day=100.0,
                total_accrued_compensation=0.0,
                compensation_eligibility="NEEDS_REVIEW",
                explanation="Transaction date could not be established deterministically from uploaded evidence. Upload statement/SMS with exact transaction date to evaluate SLA.",
                statutory_recourse="Submit transaction reference with timestamp to customer care."
            )

        deadline = tx_dt + timedelta(days=tat_days + 1)
        deadline_str = deadline.strftime("%Y-%m-%d")
        elapsed_days = (now - tx_dt).days

        if now > deadline:
            # TAT breached: Customer is eligible for ₹100 per day compensation
            overdue_days = max(1, (now - deadline).days)
            accrued = overdue_days * 100.0
            return ApplicableFinancialRule(
                rule_id="RBI_UPI_TAT_001",
                rule_version="2019.1",
                source=cls.RBI_TAT_CIRCULAR,
                rule_title="RBI Statutory TAT for Failed UPI Transactions (T+1 Reversal)",
                applicable=True,
                tat_days=tat_days,
                tat_deadline=deadline_str,
                current_status="BREACHED_TAT_COMPENSATION_DUE",
                days_elapsed=elapsed_days,
                days_remaining=0,
                compensation_per_day=100.0,
                total_accrued_compensation=accrued,
                compensation_eligibility="ELIGIBLE",
                explanation=(
                    f"Statutory auto-reversal deadline ({deadline_str}) has elapsed by {overdue_days} day(s). "
                    f"Under RBI Circular DPSS.CO.PD No.629/02.01.014/2019-20, the issuer/acquirer is liable to pay "
                    f"statutory compensation of ₹100 per day of delay beyond T+1, currently amounting to ₹{accrued:,.2f}."
                ),
                statutory_recourse="Issue formal regulatory demand letter citing Section 4 of RBI Circular with claim for penalty."
            )
        else:
            days_left = max(1, (deadline - now).days)
            return ApplicableFinancialRule(
                rule_id="RBI_UPI_TAT_001",
                rule_version="2019.1",
                source=cls.RBI_TAT_CIRCULAR,
                rule_title="RBI Statutory TAT for Failed UPI Transactions (T+1 Reversal)",
                applicable=True,
                tat_days=tat_days,
                tat_deadline=deadline_str,
                current_status="WITHIN_TIMELINE",
                days_elapsed=elapsed_days,
                days_remaining=days_left,
                compensation_per_day=100.0,
                total_accrued_compensation=0.0,
                compensation_eligibility="NOT_YET_ELIGIBLE",
                explanation=f"Transaction is currently within statutory auto-reversal window (T+1). Deadline expires on {deadline_str} ({days_left} day(s) remaining).",
                statutory_recourse="Monitor account statement for automated settlement or bank credit."
            )

    @classmethod
    def _evaluate_double_debit_rule(
        cls,
        incident_type: IncidentType,
        transaction: IncidentTransactionDetails
    ) -> Optional[ApplicableFinancialRule]:
        if incident_type != IncidentType.DUPLICATE_PAYMENT and incident_type != IncidentType.WRONG_AMOUNT_CHARGED:
            return None

        tx_dt = cls._parse_date(transaction.transaction_date) or datetime.now()
        deadline = tx_dt + timedelta(days=2)
        now = datetime.now()
        overdue = now > deadline

        return ApplicableFinancialRule(
            rule_id="RBI_DUP_DEBIT_002",
            rule_version="2019.1",
            source=cls.RBI_TAT_CIRCULAR,
            rule_title="RBI Point of Sale / E-Commerce Duplicate Debit Auto-Reversal",
            applicable=True,
            tat_days=1,
            tat_deadline=deadline.strftime("%Y-%m-%d"),
            current_status="BREACHED_TAT_COMPENSATION_DUE" if overdue else "WITHIN_TIMELINE",
            days_elapsed=(now - tx_dt).days,
            days_remaining=0 if overdue else (deadline - now).days,
            compensation_per_day=100.0,
            total_accrued_compensation=max(0, (now - deadline).days) * 100.0 if overdue else 0.0,
            compensation_eligibility="ELIGIBLE" if overdue else "NOT_YET_ELIGIBLE",
            explanation="Multiple debits for single merchant order must be auto-credited back to payer account within T+1 day.",
            statutory_recourse="File Chargeback claim citing duplicate transaction sequence and UTR logs."
        )

    @classmethod
    def _evaluate_ombudsman_escalation_rule(
        cls,
        complaint_history_date: Optional[str]
    ) -> Optional[ApplicableFinancialRule]:
        if not complaint_history_date:
            return None

        comp_dt = cls._parse_date(complaint_history_date)
        if not comp_dt:
            return None

        now = datetime.now()
        elapsed = (now - comp_dt).days
        ombudsman_deadline_days = 30
        eligible = elapsed >= ombudsman_deadline_days

        return ApplicableFinancialRule(
            rule_id="RBI_OMBUDSMAN_003",
            rule_version="2021.1",
            source="RBI Integrated Ombudsman Scheme (RB-IOS, 2021)",
            rule_title="RBI Integrated Ombudsman Scheme Escalation Right (30-day non-redressal)",
            applicable=True,
            tat_days=ombudsman_deadline_days,
            tat_deadline=(comp_dt + timedelta(days=ombudsman_deadline_days)).strftime("%Y-%m-%d"),
            current_status="ESCALATION_ELIGIBLE" if eligible else "WITHIN_INTERNAL_REDRESSAL",
            days_elapsed=elapsed,
            days_remaining=max(0, ombudsman_deadline_days - elapsed),
            compensation_per_day=0.0,
            total_accrued_compensation=0.0,
            compensation_eligibility="NOT_APPLICABLE",
            explanation=(
                f"Complaint lodged {elapsed} days ago. Lenders/Banks have 30 days to resolve grievances. "
                + ("You are now eligible to file directly on the RBI CMS (Complaint Management System) portal."
                   if eligible else f"Bank has {30 - elapsed} days remaining before mandatory Ombudsman escalation.")
            ),
            statutory_recourse="Escalate directly to RBI Ombudsman portal (https://cms.rbi.org.in)." if eligible else "Follow up with Bank Principal Nodal Officer."
        )
