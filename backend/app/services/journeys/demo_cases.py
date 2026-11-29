from typing import Dict, Any, List
from app.schemas.requirement_schemas import (
    JourneyType, ExtractedRequirement, DocumentEvidenceMetadata, RequirementStatus
)

class DemoCaseRepository:
    """
    Standard Demo Cases A, B, and C as required:
    CASE A — Insurance: Provider requests final hospital bill and discharge summary. Customer has final bill but no discharge summary.
    CASE B — Lending: Required bank statements April-August. Customer has April, May, June, August. July is missing.
    CASE C — Payment: ₹1,800 entitlement. ₹900 successful, ₹600 pending, ₹300 incorrectly recorded. System audits each portion.
    """

    @staticmethod
    def get_case_a_insurance() -> Dict[str, Any]:
        requirements = [
            ExtractedRequirement(
                id="req_final_hospital_bill",
                name="Itemized Final Hospital Bill",
                description="Final stamped invoice with medicine, room rent, and treatment itemization.",
                required_document="final_hospital_bill",
                required_information=["total_amount", "hospital_gstin", "breakdown"],
                amount=78500.0,
                priority="critical",
                status=RequirementStatus.MISSING
            ),
            ExtractedRequirement(
                id="req_discharge_summary",
                name="Hospital Discharge Summary",
                description="Physician signed discharge summary stating clinical diagnosis, admission date, and treatment plan.",
                required_document="discharge_summary",
                required_information=["doctor_signature", "diagnosis", "admission_date", "discharge_date"],
                priority="critical",
                status=RequirementStatus.MISSING
            ),
            ExtractedRequirement(
                id="req_diagnostic_lab_reports",
                name="Diagnostic & Lab Test Reports",
                description="Blood reports, scans, and pathology tests prescribed during hospitalization.",
                required_document="lab_report",
                required_information=["lab_name", "test_date"],
                priority="normal",
                status=RequirementStatus.MISSING
            )
        ]

        # Customer uploaded: ONLY Final Hospital Bill (discharge summary is MISSING)
        evidence = [
            DocumentEvidenceMetadata(
                document_id="doc_hosp_bill_01",
                file_name="Apollo_Final_Itemized_Bill_78500.pdf",
                document_type="final_hospital_bill",
                extracted_fields={
                    "hospital_name": "Apollo Multispeciality Hospitals",
                    "patient_name": "Rohan Sharma",
                    "total_amount": 78500.0,
                    "admission_date": "2026-10-14",
                    "discharge_date": "2026-10-17",
                    "payment_mode": "Online / Netbanking"
                },
                relevant_dates=["2026-10-14", "2026-10-17"],
                financial_amounts=[78500.0],
                document_period="14-Oct-2026 to 17-Oct-2026",
                confidence=0.96,
                is_valid=True
            )
        ]

        return {
            "id": "case_a_insurance_hospitalization",
            "journey_type": JourneyType.INSURANCE_CLAIM,
            "title": "Star Health Hospitalization Reimbursement Claim",
            "provider_name": "Star Health & Allied Insurance TPA",
            "provider_request_text": "Please provide your itemized final hospital bill, original discharge summary signed by treating consultant, and diagnostic reports.",
            "requirements": requirements,
            "evidence": evidence
        }

    @staticmethod
    def get_case_b_lending() -> Dict[str, Any]:
        requirements = [
            ExtractedRequirement(
                id="req_bank_statements_apr_aug",
                name="Bank Statements (April to August)",
                description="Consecutive 5-month bank account statements showing salary credits and daily balance history.",
                required_document="bank_statement",
                required_information=["salary_credits", "account_number", "opening_closing_balance"],
                date_or_period="April 2026 to August 2026",
                priority="critical",
                status=RequirementStatus.MISSING
            ),
            ExtractedRequirement(
                id="req_salary_slips_3_months",
                name="Latest 3 Months Salary Slips",
                description="Employer generated pay slips with gross and net deductions.",
                required_document="salary_slip",
                required_information=["employer_name", "net_pay"],
                priority="high",
                status=RequirementStatus.MISSING
            )
        ]

        # Customer uploaded: April, May, June, and August (JULY IS MISSING)
        evidence = [
            DocumentEvidenceMetadata(
                document_id="doc_stmt_apr",
                file_name="HDFC_Bank_Statement_April_2026.pdf",
                document_type="bank_statement",
                extracted_fields={"account": "XXXX4912", "salary_credit": 45000.0},
                document_period="April 2026",
                financial_amounts=[45000.0],
                confidence=0.98,
                is_valid=True
            ),
            DocumentEvidenceMetadata(
                document_id="doc_stmt_may",
                file_name="HDFC_Bank_Statement_May_2026.pdf",
                document_type="bank_statement",
                extracted_fields={"account": "XXXX4912", "salary_credit": 45000.0},
                document_period="May 2026",
                financial_amounts=[45000.0],
                confidence=0.98,
                is_valid=True
            ),
            DocumentEvidenceMetadata(
                document_id="doc_stmt_jun",
                file_name="HDFC_Bank_Statement_June_2026.pdf",
                document_type="bank_statement",
                extracted_fields={"account": "XXXX4912", "salary_credit": 45000.0},
                document_period="June 2026",
                financial_amounts=[45000.0],
                confidence=0.98,
                is_valid=True
            ),
            DocumentEvidenceMetadata(
                document_id="doc_stmt_aug",
                file_name="HDFC_Bank_Statement_August_2026.pdf",
                document_type="bank_statement",
                extracted_fields={"account": "XXXX4912", "salary_credit": 45000.0},
                document_period="August 2026",
                financial_amounts=[45000.0],
                confidence=0.98,
                is_valid=True
            ),
            # Also uploaded salary slips
            DocumentEvidenceMetadata(
                document_id="doc_payslip_aug",
                file_name="TCS_Salary_Slip_August_2026.pdf",
                document_type="salary_slip",
                extracted_fields={"employer": "TCS Ltd", "net_salary": 45000.0},
                document_period="August 2026",
                financial_amounts=[45000.0],
                confidence=0.99,
                is_valid=True
            )
        ]

        return {
            "id": "case_b_lending_auto_loan",
            "journey_type": JourneyType.LOAN_APPLICATION,
            "title": "Car Purchase Financing — 5-Month Income Verification",
            "provider_name": "HDFC Bank Retail Lending Cell",
            "provider_request_text": "Please provide your consecutive bank statements for the period April 2026 to August 2026 and your latest 3-month salary slips.",
            "requirements": requirements,
            "evidence": evidence
        }

    @staticmethod
    def get_case_c_payment() -> Dict[str, Any]:
        requirements = [
            ExtractedRequirement(
                id="req_refund_amount_match",
                name="Entitlement Refund Audit (₹1,800)",
                description="Complete reconciliation of ₹1,800 refund entitlement from cancelled order #ORD-9281.",
                required_document="transaction_ledger",
                required_information=["refund_status", "utr_number", "breakdown"],
                amount=1800.0,
                priority="critical",
                status=RequirementStatus.MISSING
            ),
            ExtractedRequirement(
                id="req_utr_verification",
                name="NPCI Bank UTR Confirmation",
                description="12-digit UTR confirmation showing settlement status at issuing bank.",
                required_document="bank_sms_or_passbook",
                required_information=["utr_number"],
                priority="high",
                status=RequirementStatus.MISSING
            )
        ]

        # Customer uploaded ledger: ₹1,800 broken into ₹900 success, ₹600 pending, ₹300 incorrect
        evidence = [
            DocumentEvidenceMetadata(
                document_id="doc_dispute_ledger_01",
                file_name="Merchant_Refund_Reconciliation_Ledger.pdf",
                document_type="transaction_ledger",
                extracted_fields={
                    "total_entitlement": 1800.0,
                    "portion_successful": 900.0,
                    "portion_pending": 600.0,
                    "portion_incorrect_charge": 300.0,
                    "successful_utr": "430291847192",
                    "status_breakdown": {
                        "successful": "₹900 refunded on 25-Nov",
                        "pending": "₹600 pending bank reversal (statutory SLA T+1)",
                        "incorrect": "₹300 mistakenly debited as cancellation penalty"
                    }
                },
                financial_amounts=[1800.0, 900.0, 600.0, 300.0],
                confidence=0.97,
                is_valid=True
            )
        ]

        return {
            "id": "case_c_payment_refund_dispute",
            "journey_type": JourneyType.PAYMENT_DISPUTE,
            "title": "Failed Payment & Split Refund Dispute (₹1,800 Entitlement)",
            "provider_name": "Paytm Payment Gateway Grievance Desk",
            "provider_request_text": "Customer claims ₹1,800 total refund entitlement. Provide transaction ledger and verify settled vs pending portions.",
            "requirements": requirements,
            "evidence": evidence
        }

    @classmethod
    def get_case_by_id(cls, case_id: str) -> Dict[str, Any]:
        if "case_a" in case_id or "insurance" in case_id:
            return cls.get_case_a_insurance()
        elif "case_b" in case_id or "lending" in case_id:
            return cls.get_case_b_lending()
        elif "case_c" in case_id or "payment" in case_id:
            return cls.get_case_c_payment()
        return cls.get_case_a_insurance()
