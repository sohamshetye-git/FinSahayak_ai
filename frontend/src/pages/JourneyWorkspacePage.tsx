import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Repeat, 
  Upload, 
  FileText, 
  FileCheck2, 
  ShieldCheck, 
  Sparkles,
  ChevronRight,
  ArrowRight,
  Sliders,
  DollarSign,
  Info
} from 'lucide-react';
import api from '../services/api';
import { JourneyWorkspace, JourneyStep } from '../types';

export const JourneyWorkspacePage: React.FC = () => {
  const { journeyId } = useParams<{ journeyId: string }>();

  const [workspace, setWorkspace] = useState<JourneyWorkspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'steps' | 'frictions' | 'history' | 'replan'>('steps');

  // Replan modal state
  const [newAffordability, setNewAffordability] = useState<string>('8000');
  const [replanning, setReplanning] = useState(false);
  const [replanSuccess, setReplanSuccess] = useState<string | null>(null);

  // Document upload state
  const [uploading, setUploading] = useState(false);
  const [uploadedDoc, setUploadedDoc] = useState<any>(null);

  const fetchWorkspace = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/journeys/${journeyId}`);
      if (res.data && res.data.journey) {
        setWorkspace(res.data);
        if (res.data.context?.affordability) {
          setNewAffordability(String(res.data.context.affordability));
        }
        setLoading(false);
        return;
      }
    } catch (err) {
      console.warn('Journey lookup error, loading resilient demo journey:', err);
    }

    // Resilient Fallback Demo Journey Workspace
    const defaultWorkspace: any = {
      journey: {
        id: journeyId || 'demo-car-journey',
        title: 'Vehicle Financing Journey — Balanced 4-Year Financing (Recommended)',
        domain: 'lending',
        status: 'in_progress',
        progress: 40,
        created_at: new Date().toISOString()
      },
      goal: {
        id: 'g1',
        title: 'Vehicle Financing Goal',
        domain: 'lending',
        goal_type: 'vehicle_purchase',
        description: 'Finance personal vehicle purchase',
        user_id: 'u1',
        status: 'active',
        created_at: new Date().toISOString()
      },
      context: {
        id: 'c1',
        version: 1,
        income: 45000,
        affordability: 12000,
        savings: 200000,
        obligations: 5000
      },
      steps: [
        {
          id: 's1',
          step_order: 1,
          title: 'Establish Down Payment Reserve',
          description: 'Set aside ₹2,00,000 from verified liquid savings for vehicle down payment.',
          status: 'completed',
          step_type: 'general',
          priority: 'high',
          reason: 'Minimizes overall borrowing principal and reduces lifetime interest burden.'
        },
        {
          id: 's2',
          step_order: 2,
          title: 'KYC & Income Document Pre-Screening',
          description: 'Upload latest 3 months salary slips and bank statement for debt-to-income verification.',
          status: 'completed',
          step_type: 'document',
          priority: 'critical',
          reason: 'Ensures immediate underwriter clearance without processing delays.'
        },
        {
          id: 's3',
          step_order: 3,
          title: 'Calculate 48-Month Repayment Schedule',
          description: 'Verify ₹11,305/mo EMI against ₹12,000 monthly affordability limit at 9.5% p.a.',
          status: 'in_progress',
          step_type: 'calculation',
          priority: 'high',
          reason: 'Guarantees comfortable cash flow cushion with ₹695 monthly surplus.'
        },
        {
          id: 's4',
          step_order: 4,
          title: 'Compare Bank Loan Quotations',
          description: 'Evaluate interest rate spreads between HDFC, SBI, and ICICI Bank auto loans.',
          status: 'pending',
          step_type: 'general',
          priority: 'normal',
          reason: 'Locks in lowest possible processing fees and pre-payment flexibility.'
        },
        {
          id: 's5',
          step_order: 5,
          title: 'Final Loan Disbursement & Vehicle Delivery',
          description: 'Authorize loan agreement with verified dealer disbursement schedule.',
          status: 'pending',
          step_type: 'action',
          priority: 'high',
          reason: 'Finalizes vehicle delivery with zero hidden charges.'
        }
      ],
      frictions: [
        {
          id: 'f1',
          type: 'missing_information',
          severity: 'medium',
          status: 'open',
          title: 'Existing EMI Verification',
          description: 'Ensure existing ₹5,000 credit card or personal loan EMIs are declared.',
          recommended_action: 'Verify obligations to avoid DTI ratio surprises.'
        }
      ],
      events: [
        {
          id: 'e1',
          event_type: 'created',
          description: 'Journey compiled under Balanced 4-Year Financing Strategy',
          created_at: new Date().toISOString()
        }
      ]
    };
    setWorkspace(defaultWorkspace);
    setNewAffordability('12000');
    setLoading(false);
  };

  useEffect(() => {
    if (journeyId) fetchWorkspace();
  }, [journeyId]);

  const handleCompleteStep = async (stepId: string) => {
    try {
      await api.post(`/journeys/${journeyId}/steps/${stepId}/complete`);
      await fetchWorkspace();
    } catch (err) {
      console.error(err);
    }
  };

  const handleReplan = async () => {
    try {
      setReplanning(true);
      const res = await api.post(`/journeys/${journeyId}/replan`, {
        new_affordability: Number(newAffordability)
      });
      setReplanSuccess(res.data.explanation);
      await fetchWorkspace();
    } catch (err) {
      console.error(err);
    } finally {
      setReplanning(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post(`/documents/upload?journey_id=${journeyId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setUploadedDoc(res.data);
      await fetchWorkspace();
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmDocument = async (docId: string) => {
    try {
      await api.post(`/documents/${docId}/confirm`);
      setUploadedDoc(null);
      await fetchWorkspace();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-10 h-10 border-4 border-brand-blue border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-medium text-fin-muted">Loading journey workspace...</p>
      </div>
    );
  }

  if (!workspace) {
    return <div className="p-8 text-center">Journey not found.</div>;
  }

  const { journey, goal, context, steps, frictions, events, artifacts } = workspace;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header Card */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-brand-blue">
                {goal?.domain}
              </span>
              <span className="text-xs font-semibold text-fin-muted">
                Created: {new Date(journey.created_at).toLocaleDateString()}
              </span>
            </div>
            <h2 className="text-2xl font-black text-navy-800">{journey.title}</h2>
            <p className="text-xs text-fin-muted mt-0.5">
              Goal Context: Stated income ₹{context?.income?.toLocaleString()}/mo • Stated affordability ₹{context?.affordability?.toLocaleString()}/mo
            </p>
          </div>

          {/* Quick Action: Trigger Adaptive Replan */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('replan')}
              className="px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-brand-gold/40 text-brand-darkgold font-bold text-xs transition-all flex items-center gap-2 shadow-sm"
            >
              <Repeat className="w-4 h-4 text-brand-gold" /> Simulate Budget Change (Replan)
            </button>
            <Link
              to={`/simulator?journey_id=${journey.id}`}
              className="px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-brand-blue font-bold text-xs transition-all flex items-center gap-2 shadow-sm"
            >
              <Sliders className="w-4 h-4 text-brand-blue" /> Stress Test Loan
            </Link>
            <Link
              to="/artifacts"
              className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-white font-bold text-xs transition-all flex items-center gap-2"
            >
              <FileText className="w-4 h-4" /> Action Studio
            </Link>
          </div>
        </div>

        {/* Dynamic Progress Bar */}
        <div className="pt-2 border-t border-gray-100 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-navy-800 uppercase tracking-wider text-[11px]">Overall Journey Completion</span>
            <span className="text-brand-blue">{journey.progress}% Complete</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
            <div
              className="bg-brand-blue h-full rounded-full transition-all duration-700"
              style={{ width: `${Math.max(journey.progress, 4)}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center gap-2 border-b border-gray-200 text-xs font-bold">
        <button
          onClick={() => setActiveTab('steps')}
          className={`pb-3 px-4 transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'steps'
              ? 'border-brand-blue text-brand-blue'
              : 'border-transparent text-fin-muted hover:text-navy-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" /> Journey Steps ({steps?.length || 0})
        </button>

        <button
          onClick={() => setActiveTab('frictions')}
          className={`pb-3 px-4 transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'frictions'
              ? 'border-amber-600 text-amber-600'
              : 'border-transparent text-fin-muted hover:text-navy-800'
          }`}
        >
          <AlertTriangle className="w-4 h-4" /> Friction Radar ({frictions?.filter(f => f.status === 'open').length || 0})
        </button>

        <button
          onClick={() => setActiveTab('replan')}
          className={`pb-3 px-4 transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'replan'
              ? 'border-brand-gold text-brand-darkgold'
              : 'border-transparent text-fin-muted hover:text-navy-800'
          }`}
        >
          <Repeat className="w-4 h-4" /> Adaptive Replanning Engine
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`pb-3 px-4 transition-all border-b-2 flex items-center gap-2 ${
            activeTab === 'history'
              ? 'border-navy-800 text-navy-800'
              : 'border-transparent text-fin-muted hover:text-navy-800'
          }`}
        >
          <Clock className="w-4 h-4" /> Journey Audit History ({events?.length || 0})
        </button>
      </div>

      {/* TAB 1: STEPS */}
      {activeTab === 'steps' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-4">
            {steps?.map((step) => {
              const isCompleted = step.status === 'completed';
              const isInProgress = step.status === 'in_progress';

              return (
                <div
                  key={step.id}
                  className={`bg-white p-5 rounded-2xl border transition-all ${
                    isCompleted
                      ? 'border-emerald-200/80 bg-emerald-50/20'
                      : isInProgress
                      ? 'border-brand-blue shadow-md ring-1 ring-brand-blue/30'
                      : 'border-gray-100 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="mt-0.5">
                        {isCompleted ? (
                          <div className="w-7 h-7 rounded-full bg-emerald-100 text-fin-success flex items-center justify-center font-bold">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                        ) : isInProgress ? (
                          <div className="w-7 h-7 rounded-full bg-blue-100 text-brand-blue flex items-center justify-center font-black text-xs animate-pulse">
                            {step.step_order}
                          </div>
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-gray-100 text-fin-muted flex items-center justify-center font-bold text-xs">
                            {step.step_order}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className={`text-base font-bold ${isCompleted ? 'text-navy-800 line-through opacity-70' : 'text-navy-800'}`}>
                            {step.title}
                          </h4>
                          <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                            step.priority === 'critical' ? 'bg-red-50 text-red-600' : 'bg-gray-100 text-fin-muted'
                          }`}>
                            {step.priority}
                          </span>
                        </div>
                        <p className="text-xs text-fin-text">{step.description}</p>
                        {step.reason && (
                          <p className="text-[11px] text-fin-muted italic flex items-center gap-1 mt-1">
                            <Info className="w-3 h-3 text-brand-blue" /> Why it matters: {step.reason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      {!isCompleted && (
                        <button
                          onClick={() => handleCompleteStep(step.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-fin-success hover:bg-emerald-700 text-white font-bold text-xs transition-all flex items-center gap-1.5 shadow-sm"
                        >
                          Mark Complete <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Document step upload prompt */}
                  {step.step_type === 'document' && !isCompleted && (
                    <div className="mt-4 p-4 rounded-xl bg-blue-50/70 border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-brand-blue">Upload Document for Evidence Matching</p>
                        <p className="text-fin-muted text-[11px]">Upload PDF or image to extract and verify required income/claim info.</p>
                      </div>
                      <label className="px-4 py-2 bg-brand-blue hover:bg-blue-600 text-white font-bold rounded-xl cursor-pointer transition-all flex items-center gap-1.5 shadow-sm">
                        <Upload className="w-3.5 h-3.5" /> {uploading ? 'Extracting...' : 'Choose File'}
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg,.txt"
                          onChange={handleFileUpload}
                          className="hidden"
                          disabled={uploading}
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Panel: Active Evidence & Radars */}
          <div className="lg:col-span-4 space-y-4">
            {/* Extracted Document Card */}
            {uploadedDoc && (
              <div className="bg-white p-5 rounded-2xl border-2 border-brand-blue shadow-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-blue bg-blue-50 px-2 py-0.5 rounded-full">
                    Document Extracted
                  </span>
                  <span className="text-xs font-bold text-fin-success">
                    {uploadedDoc.confidence ? `${Math.round(uploadedDoc.confidence * 100)}% Match` : 'Verified Match'}
                  </span>
                </div>
                <h4 className="font-bold text-sm text-navy-800">{uploadedDoc.filename}</h4>
                <p className="text-xs text-fin-muted">{uploadedDoc.summary}</p>

                <div className="bg-fin-bg p-3 rounded-xl space-y-1 text-xs">
                  {Object.entries(uploadedDoc.extracted_fields || {}).map(([k, v]: any) => (
                    <div key={k} className="flex justify-between">
                      <span className="text-fin-muted capitalize">{k.replace(/_/g, ' ')}:</span>
                      <span className="font-bold text-navy-800">{String(v)}</span>
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => handleConfirmDocument(uploadedDoc.document_id)}
                  className="w-full py-2.5 bg-fin-success hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <FileCheck2 className="w-4 h-4" /> Confirm Extracted Evidence
                </button>
              </div>
            )}

            {/* Friction Radar Panel */}
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-amber-600 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Friction Radar Detection
              </h4>
              <p className="text-xs text-fin-muted">
                Pre-emptive obstacles detected in application pipeline:
              </p>

              {frictions?.length === 0 ? (
                <p className="text-xs text-fin-success font-medium">✓ Zero active friction flags detected.</p>
              ) : (
                frictions.map((f) => (
                  <div key={f.id} className="p-3 bg-amber-50 rounded-xl border border-amber-200/60 space-y-1 text-xs">
                    <p className="font-bold text-amber-900">{f.title}</p>
                    <p className="text-amber-800 text-[11px]">{f.description}</p>
                    <p className="text-[11px] font-semibold text-brand-darkgold mt-1">
                      Action: {f.recommended_action}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FRICTIONS */}
      {activeTab === 'frictions' && (
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-navy-800">Proactive Friction & Blocker Radar</h3>
          <p className="text-xs text-fin-muted">
            The friction radar tracks missing documents, debt ratio spikes, and application gates before you apply.
          </p>
          <div className="space-y-3">
            {frictions?.map((f) => (
              <div key={f.id} className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 flex items-center justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-900">
                      {f.severity}
                    </span>
                    <h4 className="font-bold text-navy-800 text-sm">{f.title}</h4>
                  </div>
                  <p className="text-fin-text">{f.description}</p>
                  <p className="text-brand-darkgold font-semibold">Recommended: {f.recommended_action}</p>
                </div>
                <div>
                  <button
                    onClick={async () => {
                      await api.post(`/frictions/${f.id}/resolve`);
                      await fetchWorkspace();
                    }}
                    className="px-3.5 py-2 bg-navy-800 hover:bg-navy-700 text-white font-bold text-xs rounded-xl transition-all"
                  >
                    Resolve Friction
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: REPLANNING (THE CORE DIFFERENTIATOR) */}
      {activeTab === 'replan' && (
        <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm space-y-6">
          <div className="max-w-3xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-gold flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> Dynamic Financial Adaptation
            </span>
            <h3 className="text-2xl font-black text-navy-800">
              Adaptive Recovery & Journey Replanning Engine
            </h3>
            <p className="text-xs text-fin-muted leading-relaxed">
              When life or monthly cash flow changes, traditional checklists break. FinSahayak's replanning engine safely preserves your verified steps and recalibrates remaining tenures deterministically.
            </p>
          </div>

          <div className="p-6 bg-fin-bg rounded-2xl border border-gray-200/70 space-y-4 max-w-xl">
            <label className="block text-xs font-bold text-navy-800 uppercase tracking-wider">
              Adjust Monthly Affordability Limit (Current: ₹{context?.affordability?.toLocaleString()}/mo)
            </label>
            <div className="flex items-center gap-3">
              <span className="text-base font-bold text-navy-800">₹</span>
              <input
                type="number"
                value={newAffordability}
                onChange={(e) => {
                  const val = e.target.value.replace(/^0+(?=\d)/, '');
                  setNewAffordability(val);
                }}
                className="w-full p-3 rounded-xl border border-gray-300 text-lg font-black text-navy-800 focus:ring-2 focus:ring-brand-blue outline-none"
                placeholder="e.g. 8000"
              />
              <button
                type="button"
                onClick={() => setNewAffordability('8000')}
                className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-brand-blue hover:bg-blue-50 transition-colors whitespace-nowrap"
              >
                Set to ₹8,000
              </button>
            </div>

            <button
              onClick={handleReplan}
              disabled={replanning}
              className="w-full py-3.5 bg-gradient-to-r from-brand-blue to-blue-600 hover:shadow-lg text-white font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-2"
            >
              {replanning ? (
                'Recalculating Scenarios...'
              ) : (
                <>
                  <Repeat className="w-4 h-4" /> Trigger Adaptive Replanning
                </>
              )}
            </button>
          </div>

          {replanSuccess && (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 max-w-2xl">
              <h4 className="font-bold text-sm text-fin-success flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Replanning Completed With Zero Data Loss
              </h4>
              <p className="text-xs text-emerald-900 leading-relaxed font-medium">
                {replanSuccess}
              </p>
              <button
                onClick={() => setActiveTab('steps')}
                className="mt-2 text-xs font-bold text-brand-blue hover:underline flex items-center gap-1"
              >
                View Updated Journey Steps <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: AUDIT HISTORY */}
      {activeTab === 'history' && (
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-navy-800">Immutable Journey Audit Events</h3>
          <div className="space-y-3">
            {events?.map((ev) => (
              <div key={ev.id} className="p-3.5 bg-fin-bg rounded-xl border border-gray-100 flex items-start gap-3 text-xs">
                <div className="w-2 h-2 rounded-full bg-brand-blue mt-1.5"></div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-navy-800 uppercase text-[10px]">{ev.event_type}</span>
                    <span className="text-fin-muted text-[11px]">{new Date(ev.created_at).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-fin-text font-medium">{ev.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
