import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  ShieldCheck, 
  PlusCircle, 
  FileText, 
  Upload, 
  ArrowRight, 
  Clock, 
  CheckCircle2, 
  RefreshCw, 
  Layers, 
  ChevronRight, 
  Scale, 
  Sparkles, 
  AlertCircle,
  FileCheck2,
  Copy,
  Check
} from 'lucide-react';
import api from '../services/api';

export const IncidentRecoveryPage: React.FC = () => {
  const [cases, setCases] = useState<any[]>([]);
  const [activeCase, setActiveCase] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);

  // New Case Form
  const [incidentType, setIncidentType] = useState('UPI_DEBIT_UNCREDITED');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [transactionDate, setTransactionDate] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [payerBank, setPayerBank] = useState('');
  const [merchant, setMerchant] = useState('');

  const currentUser = (() => {
    try {
      const saved = localStorage.getItem('finsahayak_user');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return { name: 'Rohan Sharma', email: 'demo@finsahayak.in' };
  })();

  const fetchCases = async () => {
    try {
      setLoading(true);
      const res = await api.get('/incidents');
      setCases(res.data);
      if (res.data.length > 0 && !activeCase) {
        setActiveCase(res.data[0]);
      } else if (res.data.length === 0) {
        setActiveCase(null);
      }
    } catch (err) {
      console.error('Failed to load incident cases:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCases();
  }, [currentUser.email]);

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    try {
      setSubmitting(true);
      const payload = {
        incident_type: incidentType,
        description: description.trim(),
        amount: amount ? parseFloat(amount) : null,
        transaction_date: transactionDate || null,
        transaction_id: transactionId.trim() || null,
        payer_bank: payerBank.trim() || null,
        payee_merchant: merchant.trim() || null,
        payment_method: 'UPI'
      };

      const res = await api.post('/incidents', payload);
      setShowNewModal(false);
      setDescription('');
      setAmount('');
      setTransactionDate('');
      setTransactionId('');
      setPayerBank('');
      setMerchant('');
      
      setCases([res.data, ...cases]);
      setActiveCase(res.data);
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to create incident case');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEvidenceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeCase) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);

      const res = await api.post(`/incidents/${activeCase.case_id}/evidence`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setActiveCase(res.data);
      setCases(cases.map(c => c.case_id === res.data.case_id ? res.data : c));
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to upload evidence');
    } finally {
      setUploading(false);
    }
  };

  const handleGeneratePack = async () => {
    if (!activeCase) return;
    try {
      setLoading(true);
      const res = await api.post(`/incidents/${activeCase.case_id}/generate-pack`);
      setActiveCase(res.data);
      setCases(cases.map(c => c.case_id === res.data.case_id ? res.data : c));
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to generate pack');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedDraft(true);
    setTimeout(() => setCopiedDraft(false), 2000);
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-600">
            <Scale className="w-4 h-4" /> Flagship Recovery Engine
          </div>
          <h2 className="text-2xl font-black text-navy-800 mt-1">
            Financial Incident Reconstruction & Resolution
          </h2>
          <p className="text-xs text-fin-muted">
            Recover failed UPI debits, uncredited merchant payments, and unresolved refunds using multi-document correlation & RBI statutory TAT rules.
          </p>
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className="px-4 py-2.5 rounded-xl bg-brand-blue hover:bg-blue-600 text-white font-semibold text-sm transition-all shadow-md flex items-center gap-2 flex-shrink-0"
        >
          <PlusCircle className="w-4 h-4" /> Report Payment Issue
        </button>
      </div>

      {loading && !activeCase ? (
        <div className="p-16 text-center text-xs text-gray-500">Loading incident cases...</div>
      ) : cases.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-gray-100 shadow-sm text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-navy-800">No Payment Incidents Reported</h3>
            <p className="text-xs text-gray-400 mt-1 max-w-md mx-auto">
              Did your money get deducted via UPI but merchant didn't receive it? Report a payment issue to reconstruct what happened and enforce statutory compensation.
            </p>
          </div>
          <button
            onClick={() => setShowNewModal(true)}
            className="px-5 py-2.5 bg-brand-blue text-white rounded-xl text-sm font-bold shadow-md hover:bg-blue-600"
          >
            Start Incident Reconstruction
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Case Selector & List */}
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-3">
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                Your Incident Cases ({cases.length})
              </h3>
              <div className="space-y-2">
                {cases.map((c) => (
                  <button
                    key={c.case_id}
                    onClick={() => setActiveCase(c)}
                    className={`w-full p-3 rounded-xl border text-left transition-all ${
                      activeCase?.case_id === c.case_id
                        ? 'border-brand-blue bg-blue-50/50 shadow-sm'
                        : 'border-gray-200/70 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold text-brand-blue bg-white px-2 py-0.5 rounded-full border border-blue-100">
                        {c.incident_type.replace(/_/g, ' ')}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        c.status === 'DISPUTE_READY' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {c.status}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-navy-800 mt-1.5 truncate">{c.case_title}</p>
                    <div className="flex items-center justify-between text-[11px] text-gray-400 mt-2">
                      <span>{c.evidence_documents?.length || 0} file(s) attached</span>
                      <span>{c.transaction?.amount ? `₹${c.transaction.amount}` : 'Amount TBD'}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Evidence Uploader Box */}
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-3">
              <h4 className="text-xs font-bold text-navy-800 flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-brand-blue" /> Upload Additional Evidence
              </h4>
              <p className="text-xs text-gray-500">
                Upload bank statements, UPI screenshots, or merchant receipts. Previous evidence is preserved.
              </p>
              <label className={`w-full py-2.5 px-3 border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center gap-2 cursor-pointer hover:border-brand-blue hover:bg-blue-50/30 transition-all text-xs font-bold text-navy-800 ${
                uploading ? 'opacity-50 pointer-events-none' : ''
              }`}>
                <Upload className="w-4 h-4 text-brand-blue" />
                <span>{uploading ? 'Analyzing Evidence...' : 'Choose File to Upload'}</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.txt"
                  className="hidden"
                  onChange={handleEvidenceUpload}
                />
              </label>
            </div>
          </div>

          {/* Right 2 Columns: Reconstructed Case Intelligence */}
          <div className="lg:col-span-2 space-y-6">
            {activeCase && (
              <>
                {/* Hero Card: Primary Next Action & Status */}
                <div className="bg-gradient-to-r from-navy-800 to-navy-900 rounded-2xl p-6 text-white shadow-md space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-navy-700/80 pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-brand-gold bg-navy-950/80 px-2 py-0.5 rounded-full">
                        {activeCase.incident_type.replace(/_/g, ' ')}
                      </span>
                      <h3 className="text-lg font-bold text-white mt-1">{activeCase.case_title}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-400/30">
                        {activeCase.resolution_stage}
                      </span>
                    </div>
                  </div>

                  {/* Prioritized Next Action Box */}
                  {activeCase.prioritized_next_action && (
                    <div className="bg-navy-950/70 rounded-xl p-4 border border-navy-700/80 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-brand-gold">
                        <Sparkles className="w-4 h-4 text-brand-gold animate-pulse" />
                        RECOMMENDED NEXT ACTION:
                      </div>
                      <p className="text-sm font-black text-white">
                        {activeCase.prioritized_next_action.title}
                      </p>
                      <p className="text-xs text-gray-300 leading-relaxed">
                        {activeCase.prioritized_next_action.description}
                      </p>
                      <p className="text-[11px] text-gray-400 italic">
                        Why: {activeCase.prioritized_next_action.reason}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex items-center gap-4 text-xs text-gray-300">
                      <span><strong>Debit Status:</strong> {activeCase.transaction?.debit_status || 'UNKNOWN'}</span>
                      <span><strong>UTR:</strong> {activeCase.transaction?.transaction_id || 'Not captured'}</span>
                    </div>
                    <button
                      onClick={handleGeneratePack}
                      className="px-4 py-2 bg-gradient-to-r from-brand-blue to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5"
                    >
                      <FileCheck2 className="w-4 h-4" />
                      Generate Resolution Pack
                    </button>
                  </div>
                </div>

                {/* Statutory Financial Rule Engine Card */}
                {activeCase.applicable_rules && activeCase.applicable_rules.length > 0 && (
                  <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-3">
                    <h4 className="text-xs font-bold text-navy-800 uppercase tracking-wider flex items-center gap-2">
                      <Scale className="w-4 h-4 text-brand-blue" />
                      Statutory Rule & Compensation Evaluation (RBI Framework)
                    </h4>
                    {activeCase.applicable_rules.map((rule: any, i: number) => (
                      <div key={i} className={`p-4 rounded-xl border text-xs space-y-2 ${
                        rule.current_status === 'BREACHED_TAT_COMPENSATION_DUE'
                          ? 'border-rose-200 bg-rose-50/50 text-rose-900'
                          : 'border-emerald-200 bg-emerald-50/50 text-emerald-900'
                      }`}>
                        <div className="flex items-center justify-between font-bold">
                          <span>{rule.rule_title}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase font-black ${
                            rule.current_status === 'BREACHED_TAT_COMPENSATION_DUE'
                              ? 'bg-rose-600 text-white'
                              : 'bg-emerald-600 text-white'
                          }`}>
                            {rule.current_status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="leading-relaxed">{rule.explanation}</p>
                        {rule.total_accrued_compensation > 0 && (
                          <div className="font-black text-rose-700 text-sm">
                            Statutory Compensation Accrued: ₹{rule.total_accrued_compensation.toLocaleString('en-IN')}
                          </div>
                        )}
                        <p className="text-[11px] text-gray-500"><strong>Statutory Recourse:</strong> {rule.statutory_recourse}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Evidence Findings & Multi-Doc Corroboration */}
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4">
                  <h4 className="text-xs font-bold text-navy-800 uppercase tracking-wider flex items-center gap-2">
                    <Layers className="w-4 h-4 text-brand-blue" />
                    Multi-Document Correlation Findings ({activeCase.findings?.length || 0})
                  </h4>

                  {/* Contradictions Alert */}
                  {activeCase.contradictions && activeCase.contradictions.length > 0 && (
                    <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl space-y-2 text-xs text-rose-800">
                      <div className="flex items-center gap-1.5 font-bold text-rose-900">
                        <AlertTriangle className="w-4 h-4 text-rose-600" />
                        Contradiction Detected Across Documents
                      </div>
                      {activeCase.contradictions.map((c: any, i: number) => (
                        <p key={i}>• {c.description}</p>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(activeCase.findings || []).map((f: any, i: number) => (
                      <div key={i} className="p-3.5 rounded-xl border border-gray-200 bg-fin-bg text-xs space-y-1.5">
                        <div className="flex items-center justify-between font-bold">
                          <span className="text-navy-800 truncate">{f.title}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                            f.status === 'VERIFIED' || f.status === 'CORROBORATED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {f.status}
                          </span>
                        </div>
                        <p className="text-fin-muted text-[11px] leading-relaxed">{f.explanation}</p>
                        <div className="text-[10px] text-gray-400">
                          Evidence: {f.supporting_evidence?.join(', ') || 'Direct Input'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Generated Complaint Pack View */}
                {activeCase.complaint_pack && (
                  <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-navy-800 uppercase tracking-wider flex items-center gap-2">
                        <FileCheck2 className="w-4 h-4 text-brand-blue" />
                        Generated Statutory Complaint Pack
                      </h4>
                      <button
                        onClick={() => copyToClipboard(activeCase.complaint_pack.formal_complaint_draft)}
                        className="px-3 py-1.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-bold text-navy-800 flex items-center gap-1.5"
                      >
                        {copiedDraft ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedDraft ? 'Copied' : 'Copy Draft'}
                      </button>
                    </div>

                    <pre className="p-4 bg-gray-900 text-gray-100 rounded-xl text-xs font-mono whitespace-pre-wrap max-h-96 overflow-y-auto leading-relaxed">
                      {activeCase.complaint_pack.formal_complaint_draft}
                    </pre>

                    <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 text-xs text-brand-blue space-y-1">
                      <p className="font-bold">Next Step for Submission:</p>
                      <p className="text-[11px] text-gray-600">{activeCase.complaint_pack.submission_instructions}</p>
                    </div>
                  </div>
                )}

                {/* Persistent Incident Timeline */}
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-3">
                  <h4 className="text-xs font-bold text-navy-800 uppercase tracking-wider flex items-center gap-2">
                    <Clock className="w-4 h-4 text-brand-blue" />
                    Persistent Incident Timeline ({activeCase.timeline?.length || 0})
                  </h4>
                  <div className="space-y-2 border-l-2 border-gray-100 ml-2 pl-4">
                    {(activeCase.timeline || []).map((evt: any, i: number) => (
                      <div key={i} className="text-xs space-y-0.5 relative">
                        <span className="w-2 h-2 rounded-full bg-brand-blue absolute -left-[21px] top-1"></span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-navy-800">{evt.title}</span>
                          <span className="text-[10px] text-gray-400">({evt.timestamp})</span>
                        </div>
                        <p className="text-[11px] text-fin-muted">{evt.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* New Incident Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full p-6 border border-gray-100 text-navy-900 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-lg font-bold text-navy-900">Report Payment Problem</h3>
                <p className="text-xs text-gray-500">Provide details for AI incident reconstruction and statutory recovery</p>
              </div>
              <button
                onClick={() => setShowNewModal(false)}
                className="text-gray-400 hover:text-gray-600 font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCase} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Issue Category</label>
                <select
                  value={incidentType}
                  onChange={(e) => setIncidentType(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-gray-300 text-navy-900 text-xs font-medium"
                >
                  <option value="UPI_DEBIT_UNCREDITED">Money deducted but recipient / merchant didn't receive it</option>
                  <option value="MERCHANT_PAYMENT_FAILURE">Merchant payment failed after bank debit</option>
                  <option value="DUPLICATE_PAYMENT">Duplicate / Double payment debited</option>
                  <option value="REFUND_NOT_RECEIVED">Refund not received after cancellation</option>
                  <option value="WRONG_AMOUNT_CHARGED">Wrong amount charged</option>
                  <option value="TRANSACTION_PENDING">Transaction stuck in pending state</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Describe What Happened in Plain English *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. I transferred ₹2,500 using UPI yesterday. Amount was deducted from my HDFC bank account, but Croma shows payment failed."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3 rounded-xl border border-gray-300 text-navy-900 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 2500"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-gray-300 text-navy-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Transaction Date</label>
                  <input
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-gray-300 text-navy-900 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">12-Digit Banking UTR / RRN (if known)</label>
                  <input
                    type="text"
                    placeholder="e.g. 430291847192"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-gray-300 text-navy-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Payer Bank</label>
                  <input
                    type="text"
                    placeholder="e.g. HDFC Bank, SBI"
                    value={payerBank}
                    onChange={(e) => setPayerBank(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-gray-300 text-navy-900 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Merchant / Payee Name</label>
                <input
                  type="text"
                  placeholder="e.g. Swiggy, Croma, Amazon, Friend"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-gray-300 text-navy-900 text-xs"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-brand-blue hover:bg-blue-600 text-white rounded-xl font-bold shadow-md"
                >
                  {submitting ? 'Creating Case...' : 'Reconstruct & Start Recovery'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
