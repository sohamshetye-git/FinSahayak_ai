import React, { useState } from 'react';
import { FileText, Download, Copy, Sparkles, Check, ArrowRight } from 'lucide-react';
import api from '../services/api';

export const ArtifactsPage: React.FC = () => {
  const [copied, setCopied] = useState(false);
  const [selectedArtifact, setSelectedArtifact] = useState<string>('complaint');

  const currentUser = (() => {
    try {
      const saved = localStorage.getItem('finsahayak_user');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return { name: 'Rohan Sharma', email: 'demo@finsahayak.in' };
  })();

  const complaintDraft = `FORMAL GRIEVANCE ESCALATION — UPI TRANSACTION DISPUTE
Date: 29 November 2026
To: Nodal Grievance Officer, Customer Care Cell

Subject: Urgent Dispute regarding Unreversed Failed UPI Debit - UTR #430291847192

Dear Sir/Madam,

I am writing to lodge a formal dispute regarding a failed transaction initiated from my linked bank account on 28-Nov-2026 for amount ₹4,200.00.
The amount was debited from my account under UTR Reference 430291847192, but merchant confirmation failed.

As per RBI Circular DPSS.CO.PD No.629/02.01.014/2019-20 (Harmonisation of Turn Around Time (TAT) and customer compensation for failed transactions), such transactions must be reversed within T+1 day, failing which statutory compensation of ₹100 per day is payable.

Kindly credit the debited amount immediately or provide the interbank settlement reconciliation certificate.

Complainant: ${currentUser.name}
Registered Email: ${currentUser.email}
Reference: FinSahayak Dispute #4302`;

  const checklistDraft = `FINANCIAL READINESS & DEALERSHIP NEGOTIATION CHECKLIST

✓ Verified Monthly Income: ₹45,000 (TCS Salary Slip verified)
✓ Approved EMI Budget Cap: ₹12,000 / month
✓ Down Payment Reserve: ₹2,00,000
✓ Target Loan: ₹4,50,000 @ 9.5% APR over 48 Months

Dealership & Banker Inquiries:
1. Is the quoted 9.5% interest rate on diminishing balance or flat balance?
2. Confirm zero prepayment or foreclosure penalty after the first 12 monthly payments.
3. Are loan processing fees capped at ₹2,500 + GST?`;

  const currentContent = selectedArtifact === 'complaint' ? complaintDraft : checklistDraft;

  const handleCopy = () => {
    navigator.clipboard.writeText(currentContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-gold">
            <Sparkles className="w-4 h-4" /> Action Studio
          </div>
          <h2 className="text-2xl font-black text-navy-800 mt-1">
            Generated Financial Artifacts & Drafts
          </h2>
          <p className="text-xs text-fin-muted">
            Practical letters, checklists, and dispute escalations generated strictly from verified context.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedArtifact('complaint')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              selectedArtifact === 'complaint'
                ? 'bg-brand-blue text-white shadow-sm'
                : 'bg-fin-bg text-navy-800 hover:bg-gray-200'
            }`}
          >
            UPI Grievance Draft
          </button>
          <button
            onClick={() => setSelectedArtifact('checklist')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              selectedArtifact === 'checklist'
                ? 'bg-brand-blue text-white shadow-sm'
                : 'bg-fin-bg text-navy-800 hover:bg-gray-200'
            }`}
          >
            Loan Negotiation Checklist
          </button>
        </div>
      </div>

      <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center font-bold">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-navy-800">
                {selectedArtifact === 'complaint' ? 'Statutory RBI Dispute Escalation Letter' : 'Dealership Negotiation & Loan Readiness Pack'}
              </h3>
              <p className="text-[11px] text-fin-muted">Generated with verified user evidence</p>
            </div>
          </div>

          <button
            onClick={handleCopy}
            className="px-4 py-2 bg-navy-800 hover:bg-navy-700 text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5"
          >
            {copied ? <Check className="w-4 h-4 text-fin-success" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy to Clipboard'}
          </button>
        </div>

        <pre className="p-6 bg-fin-bg rounded-xl text-xs text-navy-800 font-mono whitespace-pre-wrap leading-relaxed border border-gray-200/60 overflow-x-auto">
          {currentContent}
        </pre>
      </div>
    </div>
  );
};
