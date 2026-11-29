import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  FileCheck2, 
  AlertTriangle, 
  Sparkles, 
  ArrowRight,
  Upload,
  RefreshCw,
  HelpCircle,
  FileText,
  Layers,
  ChevronRight
} from 'lucide-react';
import api from '../services/api';

export const RequirementEvidencePage: React.FC = () => {
  const [activeCaseId, setActiveCaseId] = useState<string>('case_a_insurance');
  const [caseData, setCaseData] = useState<any>(null);
  const [matches, setMatches] = useState<any[]>([]);
  const [preflight, setPreflight] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const currentUser = (() => {
    try {
      const saved = localStorage.getItem('finsahayak_user');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return { name: 'Rohan Sharma', email: 'demo@finsahayak.in' };
  })();

  const isCustomUser = currentUser.email !== 'demo@finsahayak.in';

  useEffect(() => {
    if (isCustomUser) {
      setActiveCaseId('case_custom_user');
    }
  }, [currentUser.email]);

  const fetchCaseDetails = async (caseId: string) => {
    try {
      setLoading(true);
      // 1. Fetch case requirements & evidence
      const res = await api.get(`/requirement-engine/cases/${caseId}`);
      setCaseData(res.data);

      // 2. Run Requirement-Evidence Matching analysis
      const analysisRes = await api.post(`/requirement-engine/cases/${caseId}/analyze`);
      setMatches(analysisRes.data);

      // 3. Run Preflight readiness
      const preflightRes = await api.post(`/requirement-engine/cases/${caseId}/preflight`);
      setPreflight(preflightRes.data);
    } catch (err) {
      console.error("Error loading case:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCaseDetails(activeCaseId);
  }, [activeCaseId]);
  }, [activeCaseId]);

  const handleSimulateUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      await api.post(`/requirement-engine/cases/${activeCaseId}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      await fetchCaseDetails(activeCaseId);
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-gold">
            <Sparkles className="w-4 h-4" /> Core USP: Requirement–Evidence Intelligence
          </div>
          <h2 className="text-2xl font-black text-navy-800 mt-1">
            Requirement–Evidence Matching & Preflight Workspace
          </h2>
          <p className="text-xs text-fin-muted">
            The AI compares provider demands against uploaded documents, identifies exact missing pieces, and preserves verified progress.
          </p>
        </div>

        {/* Live Case Switchers */}
        <div className="flex flex-wrap items-center gap-2">
          {isCustomUser && (
            <button
              onClick={() => setActiveCaseId('case_custom_user')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeCaseId === 'case_custom_user'
                  ? 'bg-brand-blue text-white shadow-sm ring-2 ring-brand-gold/60'
                  : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              ⭐ {currentUser.name.split(' ')[0]}'s Live Case
            </button>
          )}
          <button
            onClick={() => setActiveCaseId('case_a_insurance')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeCaseId === 'case_a_insurance'
                ? 'bg-brand-blue text-white shadow-sm'
                : 'bg-fin-bg text-navy-800 hover:bg-gray-200'
            }`}
          >
            Case A (Insurance)
          </button>
          <button
            onClick={() => setActiveCaseId('case_b_lending')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeCaseId === 'case_b_lending'
                ? 'bg-brand-blue text-white shadow-sm'
                : 'bg-fin-bg text-navy-800 hover:bg-gray-200'
            }`}
          >
            Case B (Lending)
          </button>
          <button
            onClick={() => setActiveCaseId('case_c_payment')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              activeCaseId === 'case_c_payment'
                ? 'bg-brand-blue text-white shadow-sm'
                : 'bg-fin-bg text-navy-800 hover:bg-gray-200'
            }`}
          >
            Case C (Payment)
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-fin-muted">Loading case intelligence...</div>
      ) : (
        <>
          {/* Hero: Provider Demand & Next Best Action */}
          <div className="bg-gradient-to-r from-navy-800 to-navy-900 rounded-2xl p-6 text-white shadow-md space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-navy-700/80 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-gold bg-navy-950/80 px-2 py-0.5 rounded-full">
                  {caseData?.provider_name || 'Financial Institution'}
                </span>
                <h3 className="text-lg font-bold text-white mt-1">{caseData?.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider ${
                  preflight?.readiness_status === 'READY'
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                }`}>
                  Preflight Status: {preflight?.readiness_status || 'ANALYZING'}
                </span>
              </div>
            </div>

            <div className="bg-navy-950/60 p-3.5 rounded-xl border border-navy-700 text-xs text-gray-300">
              <span className="text-[11px] font-bold text-brand-gold uppercase">Provider Request: </span>
              "{caseData?.provider_request_text}"
            </div>

            {/* Next Best Action Banner */}
            <div className="p-4 bg-brand-blue/20 rounded-xl border border-brand-blue/40 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-brand-gold mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-[10px] uppercase font-bold text-brand-gold tracking-wider">
                  Recommended Next Best Action (Smallest Step):
                </p>
                <p className="text-sm font-bold text-white mt-0.5">
                  {preflight?.next_best_action?.primary_action}
                </p>
                <p className="text-xs text-gray-300 mt-1">
                  Why: {preflight?.next_best_action?.reason}
                </p>
              </div>
            </div>
          </div>

          {/* Preflight Metrics Dashboard */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center">
              <span className="text-[10px] uppercase font-semibold text-fin-muted">Total Demanded</span>
              <p className="text-2xl font-black text-navy-800 mt-0.5">{preflight?.total_requirements ?? 0}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center">
              <span className="text-[10px] uppercase font-semibold text-fin-success">Satisfied (Preserved)</span>
              <p className="text-2xl font-black text-fin-success mt-0.5">{preflight?.completed_requirements ?? 0}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center">
              <span className="text-[10px] uppercase font-semibold text-amber-600">Partially Satisfied</span>
              <p className="text-2xl font-black text-amber-600 mt-0.5">{preflight?.partial_requirements ?? 0}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center">
              <span className="text-[10px] uppercase font-semibold text-red-600">Unresolved / Missing</span>
              <p className="text-2xl font-black text-red-600 mt-0.5">{preflight?.missing_requirements ?? 0}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm text-center col-span-2 md:col-span-1">
              <span className="text-[10px] uppercase font-semibold text-fin-muted">Dossier Readiness</span>
              <p className={`text-sm font-black mt-2 uppercase ${
                preflight?.readiness_status === 'READY' ? 'text-fin-success' : 'text-amber-600'
              }`}>
                {preflight?.readiness_status}
              </p>
            </div>
          </div>

          {/* Main Grid: Requirements on Left, Uploaded Evidence on Right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Extracted Requirements & Evaluated Match Status */}
            <div className="lg:col-span-8 space-y-4">
              <h3 className="text-base font-bold text-navy-800 flex items-center justify-between">
                <span>Extracted Requirements & Live Evidence Matches</span>
                <span className="text-xs font-normal text-fin-muted">Deterministic validation verified</span>
              </h3>

              {matches?.map((m) => {
                const isSatisfied = m.status === 'SATISFIED';
                const isPartial = m.status === 'PARTIALLY_SATISFIED';
                const isMissing = m.status === 'MISSING';

                return (
                  <div
                    key={m.requirement_id}
                    className={`bg-white p-5 rounded-2xl border-2 transition-all ${
                      isSatisfied
                        ? 'border-emerald-200 bg-emerald-50/20'
                        : isPartial
                        ? 'border-amber-300 bg-amber-50/30'
                        : 'border-red-200 bg-red-50/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-bold text-navy-800">{m.requirement_name}</h4>
                          <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                            isSatisfied
                              ? 'bg-emerald-100 text-fin-success'
                              : isPartial
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-700'
                          }`}>
                            {m.status}
                          </span>
                        </div>
                        <p className="text-xs text-fin-text mt-1">{m.match_explanation}</p>

                        {m.exact_missing_information && (
                          <div className="mt-2 p-2 bg-amber-100/70 border border-amber-200 rounded-lg text-xs font-semibold text-amber-900">
                            🔍 Missing Segment: {m.exact_missing_information}
                          </div>
                        )}

                        <div className="mt-2 flex items-center gap-2 text-[11px] text-fin-muted">
                          <span className="font-semibold text-navy-800">Action:</span>
                          <span>{m.recommended_next_action}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        {isSatisfied ? (
                          <div className="w-8 h-8 rounded-full bg-emerald-100 text-fin-success flex items-center justify-center font-bold">
                            <CheckCircle2 className="w-5 h-5" />
                          </div>
                        ) : isPartial ? (
                          <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                            <AlertTriangle className="w-5 h-5" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-bold">
                            <AlertCircle className="w-5 h-5" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right: Uploaded Evidence Dossier */}
            <div className="lg:col-span-4 space-y-4">
              <h3 className="text-base font-bold text-navy-800 flex items-center justify-between">
                <span>Customer Uploaded Evidence</span>
                <span className="text-xs text-brand-blue font-semibold">{caseData?.evidence?.length || 0} files</span>
              </h3>

              <div className="space-y-3">
                {caseData?.evidence?.map((ev: any) => (
                  <div key={ev.document_id} className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold text-brand-blue bg-blue-50 px-2 py-0.5 rounded-full">
                        {ev.document_type}
                      </span>
                      <span className="text-[11px] font-bold text-fin-success flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                      </span>
                    </div>

                    <h4 className="font-bold text-xs text-navy-800 truncate">{ev.file_name}</h4>

                    {ev.document_period && (
                      <p className="text-[11px] text-fin-muted">Period: <span className="font-bold text-navy-800">{ev.document_period}</span></p>
                    )}

                    <div className="bg-fin-bg p-2 rounded-lg text-[11px] text-fin-muted space-y-0.5">
                      {Object.entries(ev.extracted_fields || {}).slice(0, 3).map(([k, v]: any) => (
                        <div key={k} className="flex justify-between">
                          <span className="capitalize">{k.replace(/_/g, ' ')}:</span>
                          <span className="font-bold text-navy-800">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Upload missing document box */}
                <div className="p-4 bg-white rounded-xl border-2 border-dashed border-gray-300 text-center space-y-2">
                  <FileText className="w-8 h-8 text-fin-muted mx-auto" />
                  <p className="text-xs font-bold text-navy-800">Upload Unresolved Document</p>
                  <p className="text-[11px] text-fin-muted">PDF or image to satisfy remaining requirements</p>
                  <label className="inline-block mt-2 px-4 py-2 bg-brand-blue hover:bg-blue-600 text-white font-bold text-xs rounded-xl cursor-pointer transition-all shadow-sm">
                    {uploading ? 'Processing & Matching...' : 'Upload File'}
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.txt"
                      onChange={handleSimulateUpload}
                      className="hidden"
                      disabled={uploading}
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
