import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  TrendingUp, 
  Sliders, 
  AlertTriangle, 
  ArrowRight, 
  CheckCircle2, 
  Sparkles, 
  Activity, 
  DollarSign, 
  Layers, 
  Info, 
  ChevronRight,
  Flame,
  Umbrella,
  Zap,
  TrendingDown,
  BarChart3,
  PieChart as PieChartIcon,
  RefreshCw
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';

export const SimulatorPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const linkedJourneyId = searchParams.get('journey_id');

  // Profile Inputs
  const [income, setIncome] = useState<number>(45000);
  const [additionalIncome, setAdditionalIncome] = useState<number>(0);
  const [householdExpenses, setHouseholdExpenses] = useState<number>(15000);
  const [existingEmis, setExistingEmis] = useState<number>(5000);
  const [otherCommitments, setOtherCommitments] = useState<number>(0);
  const [emergencySavings, setEmergencySavings] = useState<number>(50000);

  // Proposed Loan
  const [principal, setPrincipal] = useState<number>(450000);
  const [rate, setRate] = useState<number>(9.5);
  const [tenure, setTenure] = useState<number>(48);

  // Scenarios State
  const [scenarioType, setScenarioType] = useState<string>('income_reduction');
  const [incomeReductionPct, setIncomeReductionPct] = useState<number>(20);
  const [customIncomeReduction, setCustomIncomeReduction] = useState<string>('20');
  
  const [unexpectedExpenseAmount, setUnexpectedExpenseAmount] = useState<number>(10000);
  const [isRecurringExpense, setIsRecurringExpense] = useState<boolean>(false);
  
  const [increasedEmiAmount, setIncreasedEmiAmount] = useState<number>(3000);
  const [interruptionMonths, setInterruptionMonths] = useState<number>(2);

  // Processing & Results
  const [loading, setLoading] = useState<boolean>(false);
  const [stressData, setStressData] = useState<any>(null);
  const [saferPlans, setSaferPlans] = useState<any[]>([]);
  const [loadingSafer, setLoadingSafer] = useState<boolean>(false);
  const [applyingPlanId, setApplyingPlanId] = useState<string | null>(null);
  const [applySuccessMessage, setApplySuccessMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Run stress test calculation
  const runStressTest = async (overrideType?: string, overridePct?: number) => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const activeType = overrideType !== undefined ? overrideType : scenarioType;
      
      let scenario_params: any = {};
      if (activeType === 'income_reduction') {
        const pct = overridePct !== undefined ? overridePct : (Number(customIncomeReduction) || incomeReductionPct);
        scenario_params = { reduction_percentage: pct };
      } else if (activeType === 'unexpected_expense') {
        scenario_params = { expense_amount: Number(unexpectedExpenseAmount), is_recurring: isRecurringExpense };
      } else if (activeType === 'increased_existing_emi') {
        scenario_params = { emi_increase: Number(increasedEmiAmount) };
      } else if (activeType === 'income_interruption') {
        scenario_params = { interruption_months: Number(interruptionMonths) };
      }

      const res = await api.post('/calculator/stress-test', {
        monthly_income: Math.max(0, Number(income)),
        additional_income: Math.max(0, Number(additionalIncome)),
        household_expenses: Math.max(0, Number(householdExpenses)),
        existing_emis: Math.max(0, Number(existingEmis)),
        other_commitments: Math.max(0, Number(otherCommitments)),
        loan_principal: Math.max(10000, Number(principal)),
        annual_interest_rate: Math.max(0, Number(rate)),
        loan_tenure_months: Math.max(6, Number(tenure)),
        emergency_savings: Math.max(0, Number(emergencySavings)),
        scenario_type: activeType,
        scenario_params
      });

      setStressData(res.data);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.response?.data?.detail || "Failed to execute financial stress test.");
    } finally {
      setLoading(false);
    }
  };

  // Find Safer Loan Plans
  const handleFindSaferPlans = async () => {
    try {
      setLoadingSafer(true);
      const res = await api.post('/calculator/safer-plans', {
        monthly_income: Number(income) + Number(additionalIncome),
        household_expenses: Number(householdExpenses),
        existing_debt: Number(existingEmis) + Number(otherCommitments),
        current_principal: Number(principal),
        current_rate: Number(rate),
        current_tenure: Number(tenure),
        target_dti: 35.0
      });
      setSaferPlans(res.data.alternatives || []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoadingSafer(false);
    }
  };

  // Apply Safer Plan to Journey
  const handleApplySaferPlan = async (plan: any) => {
    if (!linkedJourneyId) {
      setPrincipal(plan.principal);
      setTenure(plan.tenure_months);
      setApplySuccessMessage(`Applied safer loan configuration: ₹${plan.principal.toLocaleString()} loan over ${plan.tenure_months} months.`);
      setTimeout(() => setApplySuccessMessage(null), 5000);
      runStressTest();
      return;
    }

    try {
      setApplyingPlanId(plan.id);
      const res = await api.post('/calculator/apply-safer-plan', {
        journey_id: linkedJourneyId,
        safer_plan: plan
      });
      setApplySuccessMessage(res.data.explanation);
      setTimeout(() => {
        navigate(`/journey/${linkedJourneyId}`);
      }, 2500);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.response?.data?.detail || "Could not apply safer plan to journey.");
    } finally {
      setApplyingPlanId(null);
    }
  };

  // Run on mount
  useEffect(() => {
    runStressTest('income_reduction', 20);
  }, []);

  const baseline = stressData?.baseline;
  const scenario = stressData?.scenario;
  const comparison = scenario?.comparison_with_baseline;

  // Semantic Status Badges
  const renderHealthBadge = (health: any) => {
    if (!health) return null;
    const status = health.status;
    if (status === 'HEALTHY') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-600 border border-emerald-500/30">
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Healthy
        </span>
      );
    } else if (status === 'MODERATE') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-500/10 text-amber-600 border border-amber-500/30">
          <span className="w-2 h-2 rounded-full bg-amber-500"></span> Moderate Risk
        </span>
      );
    } else if (status === 'STRESSED') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-orange-500/10 text-orange-600 border border-orange-500/30">
          <span className="w-2 h-2 rounded-full bg-orange-500"></span> Stressed
        </span>
      );
    } else {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-rose-500/10 text-rose-600 border border-rose-500/30">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span> High Risk
        </span>
      );
    }
  };

  // Max value for comparison bar scaling
  const maxBarValue = Math.max(
    baseline?.monthly_net_income || 45000,
    scenario?.monthly_net_income || 36000
  );

  return (
    <div className="min-h-screen bg-[#F5F7FB] p-4 lg:p-8 space-y-6 text-[#0F172A] font-sans">
      
      {/* Top Header Card */}
      <div className="bg-[#0B1730] text-white p-6 lg:p-8 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="space-y-2 relative z-10">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-400/30">
              FINANCIAL RESILIENCE ENGINE
            </span>
            {linkedJourneyId && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-400/30">
                Connected to Active Journey
              </span>
            )}
          </div>
          <h1 className="text-2xl lg:text-3xl font-black tracking-tight text-white">
            Financial Stress Test & Loan Decision Engine
          </h1>
          <p className="text-xs lg:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Test whether your financing plan survives real-world financial disruptions. Zero arithmetic hallucinations.
          </p>
        </div>

        <button
          onClick={() => runStressTest()}
          disabled={loading}
          className="relative z-10 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-900/40 transition-all flex items-center gap-2 self-start md:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Evaluating Resilience...' : 'Recalculate Stress Test'}
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-bold flex items-center gap-2 shadow-xs">
          <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" /> {errorMsg}
        </div>
      )}

      {applySuccessMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 font-bold flex items-center gap-2 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" /> {applySuccessMessage}
        </div>
      )}

      {/* Primary 3-Column Fintech Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN (5 Cols): Inputs & Shock Trigger */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Card 1: Financial Snapshot */}
          <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-600" /> Your Financial Snapshot
              </h2>
              <span className="text-[10px] text-slate-400 font-bold">Monthly Cash Inflow & Outflow</span>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-600">Monthly Net Salary</span>
                  <span className="text-blue-600 font-black">₹{income.toLocaleString()}</span>
                </div>
                <input
                  type="number"
                  min="0"
                  value={income}
                  onChange={(e) => setIncome(Math.max(0, Number(e.target.value)))}
                  className="w-full p-2.5 rounded-xl border border-gray-200 bg-slate-50/50 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-slate-600">Additional Monthly Income (Optional)</span>
                  <span className="text-slate-500 font-bold">₹{additionalIncome.toLocaleString()}</span>
                </div>
                <input
                  type="number"
                  min="0"
                  value={additionalIncome}
                  onChange={(e) => setAdditionalIncome(Math.max(0, Number(e.target.value)))}
                  className="w-full p-2.5 rounded-xl border border-gray-200 bg-slate-50/50 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Household Expenses</label>
                  <input
                    type="number"
                    min="0"
                    value={householdExpenses}
                    onChange={(e) => setHouseholdExpenses(Math.max(0, Number(e.target.value)))}
                    className="w-full p-2.5 rounded-xl border border-gray-200 bg-slate-50/50 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Existing Loan EMIs</label>
                  <input
                    type="number"
                    min="0"
                    value={existingEmis}
                    onChange={(e) => setExistingEmis(Math.max(0, Number(e.target.value)))}
                    className="w-full p-2.5 rounded-xl border border-gray-200 bg-slate-50/50 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Other Commitments</label>
                  <input
                    type="number"
                    min="0"
                    value={otherCommitments}
                    onChange={(e) => setOtherCommitments(Math.max(0, Number(e.target.value)))}
                    className="w-full p-2.5 rounded-xl border border-gray-200 bg-slate-50/50 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Emergency Savings</label>
                  <input
                    type="number"
                    min="0"
                    value={emergencySavings}
                    onChange={(e) => setEmergencySavings(Math.max(0, Number(e.target.value)))}
                    className="w-full p-2.5 rounded-xl border border-gray-200 bg-slate-50/50 text-sm font-bold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Proposed Loan Configuration */}
          <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-600" /> Proposed Loan Parameters
              </h2>
              <span className="text-[10px] text-slate-400 font-bold">Adjust To Simulate</span>
            </div>

            <div className="space-y-4 text-xs font-bold text-slate-700">
              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600">Loan Principal</span>
                  <span className="text-blue-600 font-black text-sm">₹{principal.toLocaleString()}</span>
                </div>
                <input
                  type="range"
                  min="50000"
                  max="2500000"
                  step="25000"
                  value={principal}
                  onChange={(e) => setPrincipal(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1 font-semibold">
                  <span>₹50K</span>
                  <span>₹12.5L</span>
                  <span>₹25L</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600">Annual Interest Rate</span>
                  <span className="text-blue-600 font-black text-sm">{rate}% p.a.</span>
                </div>
                <input
                  type="range"
                  min="6.0"
                  max="22.0"
                  step="0.25"
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-slate-600">Loan Tenure</span>
                  <span className="text-blue-600 font-black text-sm">{tenure} Months ({Math.round(tenure/12)} Yrs)</span>
                </div>
                <input
                  type="range"
                  min="12"
                  max="84"
                  step="6"
                  value={tenure}
                  onChange={(e) => setTenure(Number(e.target.value))}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Card 3: Interactive Shock Selector */}
          <div className="bg-[#132442] text-white p-6 rounded-2xl shadow-lg space-y-4 border border-slate-700/60">
            <div className="flex items-center justify-between border-b border-slate-700/80 pb-3">
              <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Flame className="w-4 h-4" /> Simulate Financial Shocks
              </span>
              <span className="text-[10px] text-slate-400 uppercase font-bold">What-If Scenarios</span>
            </div>
            
            <p className="text-xs text-slate-300 leading-relaxed">
              Choose an unexpected shock to stress-test your financing plan in real time:
            </p>

            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <button
                onClick={() => { setScenarioType('income_reduction'); runStressTest('income_reduction'); }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  scenarioType === 'income_reduction' 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-md' 
                    : 'bg-[#0B1730]/90 border-slate-700 text-slate-300 hover:bg-[#0B1730]'
                }`}
              >
                A. Income Reduction
              </button>

              <button
                onClick={() => { setScenarioType('unexpected_expense'); runStressTest('unexpected_expense'); }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  scenarioType === 'unexpected_expense' 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-md' 
                    : 'bg-[#0B1730]/90 border-slate-700 text-slate-300 hover:bg-[#0B1730]'
                }`}
              >
                B. Emergency Expense
              </button>

              <button
                onClick={() => { setScenarioType('increased_existing_emi'); runStressTest('increased_existing_emi'); }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  scenarioType === 'increased_existing_emi' 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-md' 
                    : 'bg-[#0B1730]/90 border-slate-700 text-slate-300 hover:bg-[#0B1730]'
                }`}
              >
                C. Increased Other EMI
              </button>

              <button
                onClick={() => { setScenarioType('income_interruption'); runStressTest('income_interruption'); }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  scenarioType === 'income_interruption' 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-md' 
                    : 'bg-[#0B1730]/90 border-slate-700 text-slate-300 hover:bg-[#0B1730]'
                }`}
              >
                D. Income Interruption
              </button>
            </div>

            {/* Shock Parameters Sub-controls */}
            <div className="pt-2 text-xs bg-[#0B1730]/70 p-4 rounded-xl border border-slate-700">
              {scenarioType === 'income_reduction' && (
                <div className="space-y-3">
                  <div className="flex justify-between items-center text-slate-300">
                    <span className="font-semibold">Income Cut Depth:</span>
                    <span className="font-bold text-amber-400">{incomeReductionPct}% Salary Drop</span>
                  </div>
                  <div className="flex gap-2">
                    {[10, 20, 30].map((p) => (
                      <button
                        key={p}
                        onClick={() => { setIncomeReductionPct(p); setCustomIncomeReduction(String(p)); runStressTest('income_reduction', p); }}
                        className={`flex-1 py-2 rounded-lg font-bold transition-all cursor-pointer ${
                          incomeReductionPct === p ? 'bg-amber-500 text-slate-900 shadow-sm' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {p}% Drop
                      </button>
                    ))}
                    <input
                      type="number"
                      placeholder="Custom %"
                      value={customIncomeReduction}
                      onChange={(e) => {
                        setCustomIncomeReduction(e.target.value);
                        setIncomeReductionPct(Number(e.target.value));
                      }}
                      className="w-24 p-2 rounded-lg bg-slate-800 border border-slate-600 text-center font-bold text-white outline-none"
                    />
                  </div>
                </div>
              )}

              {scenarioType === 'unexpected_expense' && (
                <div className="space-y-3">
                  <span className="text-slate-300 font-semibold block">Select Emergency Outflow:</span>
                  <div className="flex gap-2">
                    {[5000, 10000, 25000].map((amt) => (
                      <button
                        key={amt}
                        onClick={() => setUnexpectedExpenseAmount(amt)}
                        className={`flex-1 py-2 rounded-lg font-bold transition-all cursor-pointer ${
                          unexpectedExpenseAmount === amt ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        ₹{(amt/1000)}k
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer pt-1 text-[11px] text-slate-300 font-medium">
                    <input
                      type="checkbox"
                      checked={isRecurringExpense}
                      onChange={(e) => setIsRecurringExpense(e.target.checked)}
                      className="accent-blue-500 rounded"
                    />
                    Treat as recurring permanent monthly cost
                  </label>
                </div>
              )}

              {scenarioType === 'increased_existing_emi' && (
                <div className="space-y-2">
                  <span className="text-slate-300 font-semibold block">Existing Obligation Surge:</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={increasedEmiAmount}
                      onChange={(e) => setIncreasedEmiAmount(Number(e.target.value))}
                      className="p-2 rounded-lg bg-slate-800 border border-slate-600 text-white font-bold w-36 outline-none"
                    />
                    <span className="text-slate-400 font-medium">₹/month increase</span>
                  </div>
                </div>
              )}

              {scenarioType === 'income_interruption' && (
                <div className="space-y-2">
                  <span className="text-slate-300 font-semibold block">Disruption Duration:</span>
                  <div className="flex gap-2">
                    {[1, 2, 3].map((m) => (
                      <button
                        key={m}
                        onClick={() => setInterruptionMonths(m)}
                        className={`flex-1 py-2 rounded-lg font-bold transition-all cursor-pointer ${
                          interruptionMonths === m ? 'bg-amber-500 text-slate-900' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {m} Month{m > 1 ? 's' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={() => runStressTest()}
                className="w-full mt-3 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer"
              >
                Apply Shock Simulation
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (7 Cols): Visual Charts, Comparisons & Grounded AI Briefing */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Card 4: Top KPI Scorecard */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Monthly EMI</span>
              <p className="text-xl font-black text-blue-600">₹{baseline?.proposed_emi?.toLocaleString()}</p>
              <span className="text-[10px] text-slate-500 font-medium">{tenure} Months @ {rate}%</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Baseline Buffer</span>
              <p className="text-xl font-black text-emerald-600">₹{baseline?.monthly_surplus?.toLocaleString()}</p>
              <span className="text-[10px] text-emerald-700 font-bold">{baseline?.savings_buffer_ratio}% of income</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Stressed Buffer</span>
              <p className={`text-xl font-black ${scenario?.monthly_surplus < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                ₹{scenario?.monthly_surplus?.toLocaleString()}
              </p>
              <span className="text-[10px] text-rose-600 font-bold">
                {comparison?.surplus_change < 0 ? `-₹${Math.abs(comparison?.surplus_change).toLocaleString()}` : '₹0'}
              </span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-1 flex flex-col justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Health Shift</span>
              <div className="pt-1">{renderHealthBadge(scenario?.health)}</div>
              <span className="text-[10px] text-slate-500 font-bold">DTI: {scenario?.dti_percentage}%</span>
            </div>
          </div>

          {/* Card 5: Visual Financial Resilience Chart (Section 9) */}
          <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-blue-600" /> Financial Resilience Visualization
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Visual cash-flow buffer comparison: Current situation vs {scenario?.scenario_description}
                </p>
              </div>
              <span className="text-[10px] font-bold text-slate-400 uppercase">Live Deterministic Graph</span>
            </div>

            {/* Visual Bar Comparison */}
            <div className="space-y-4 pt-1">
              {/* Baseline Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-sm bg-blue-600"></span>
                    Current Baseline (₹{baseline?.monthly_net_income?.toLocaleString()}/mo)
                  </span>
                  <span className="text-emerald-600 font-black">
                    Surplus: ₹{baseline?.monthly_surplus?.toLocaleString()} ({baseline?.savings_buffer_ratio}%)
                  </span>
                </div>

                <div className="h-6 w-full bg-slate-100 rounded-xl overflow-hidden flex shadow-inner">
                  {/* Living expenses */}
                  <div 
                    style={{ width: `${Math.min(100, (baseline?.household_expenses / (baseline?.monthly_net_income || 1)) * 100)}%` }} 
                    className="bg-[#0B1730] h-full transition-all duration-500"
                    title={`Living Expenses: ₹${baseline?.household_expenses?.toLocaleString()}`}
                  />
                  {/* Existing Debt */}
                  <div 
                    style={{ width: `${Math.min(100, (baseline?.total_existing_debt / (baseline?.monthly_net_income || 1)) * 100)}%` }} 
                    className="bg-amber-500 h-full transition-all duration-500"
                    title={`Existing Debt: ₹${baseline?.total_existing_debt?.toLocaleString()}`}
                  />
                  {/* Proposed EMI */}
                  <div 
                    style={{ width: `${Math.min(100, (baseline?.proposed_emi / (baseline?.monthly_net_income || 1)) * 100)}%` }} 
                    className="bg-blue-600 h-full transition-all duration-500"
                    title={`Proposed EMI: ₹${baseline?.proposed_emi?.toLocaleString()}`}
                  />
                  {/* Remaining Buffer */}
                  <div 
                    style={{ width: `${Math.max(0, (baseline?.monthly_surplus / (baseline?.monthly_net_income || 1)) * 100)}%` }} 
                    className="bg-emerald-500 h-full transition-all duration-500"
                    title={`Remaining Buffer: ₹${baseline?.monthly_surplus?.toLocaleString()}`}
                  />
                </div>
              </div>

              {/* Stress Scenario Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-500"></span>
                    Stress Event: {scenario?.scenario_description}
                  </span>
                  <span className={`font-black ${scenario?.monthly_surplus < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                    Buffer: ₹{scenario?.monthly_surplus?.toLocaleString()} ({scenario?.savings_buffer_ratio}%)
                  </span>
                </div>

                <div className="h-6 w-full bg-slate-100 rounded-xl overflow-hidden flex shadow-inner">
                  {/* Living expenses */}
                  <div 
                    style={{ width: `${Math.min(100, (scenario?.household_expenses / (maxBarValue || 1)) * 100)}%` }} 
                    className="bg-[#0B1730] h-full transition-all duration-500"
                  />
                  {/* Existing Debt */}
                  <div 
                    style={{ width: `${Math.min(100, (scenario?.existing_debt / (maxBarValue || 1)) * 100)}%` }} 
                    className="bg-amber-500 h-full transition-all duration-500"
                  />
                  {/* Proposed EMI */}
                  <div 
                    style={{ width: `${Math.min(100, (scenario?.proposed_emi / (maxBarValue || 1)) * 100)}%` }} 
                    className="bg-blue-600 h-full transition-all duration-500"
                  />
                  {/* Remaining Buffer or Deficit */}
                  {scenario?.monthly_surplus > 0 ? (
                    <div 
                      style={{ width: `${Math.max(0, (scenario?.monthly_surplus / (maxBarValue || 1)) * 100)}%` }} 
                      className="bg-emerald-500 h-full transition-all duration-500"
                    />
                  ) : (
                    <div 
                      style={{ width: '10%' }} 
                      className="bg-rose-500 h-full animate-pulse" 
                      title="Deficit"
                    />
                  )}
                </div>
              </div>

              {/* Interactive Legend */}
              <div className="flex flex-wrap gap-4 text-[11px] font-bold text-slate-700 pt-1 border-t border-gray-100">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#0B1730]" /> Living Costs (₹{baseline?.household_expenses?.toLocaleString()})</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Existing Debt (₹{baseline?.total_existing_debt?.toLocaleString()})</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-600" /> Proposed EMI (₹{baseline?.proposed_emi?.toLocaleString()})</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Monthly Surplus</span>
              </div>
            </div>

            {/* Income Interruption Runway Callout */}
            {scenario?.scenario_type === 'income_interruption' && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5 text-xs text-amber-950">
                <span className="font-bold flex items-center gap-2 text-amber-900">
                  <Umbrella className="w-4 h-4 text-amber-600" /> Emergency Runway Analysis
                </span>
                <p className="leading-relaxed">
                  {scenario?.emergency_savings_provided ? (
                    `With ₹${emergencySavings.toLocaleString()} in liquid reserves, your family has approximately ${scenario.runway_months} months of survival runway before debt default.`
                  ) : (
                    "Emergency savings not provided. You have zero months of runway during a complete income disruption."
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Card 6: Side-by-Side Financial Metric Table */}
          <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600" /> Stress Test Metric Comparison
              </h3>
              <span className="text-[10px] text-slate-400 font-bold">Side-By-Side Auditing</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-gray-200 text-slate-400 uppercase text-[10px] font-black tracking-wider">
                    <th className="py-2.5">Financial Metric</th>
                    <th className="py-2.5 text-right font-black text-slate-800">Current (Baseline)</th>
                    <th className="py-2.5 text-right font-black text-blue-600">Stress Scenario</th>
                    <th className="py-2.5 text-right">Net Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-bold text-slate-800">
                  <tr>
                    <td className="py-3 text-slate-500">Monthly Net Income</td>
                    <td className="py-3 text-right">₹{baseline?.monthly_net_income?.toLocaleString()}</td>
                    <td className="py-3 text-right text-blue-600 font-black">₹{scenario?.monthly_net_income?.toLocaleString()}</td>
                    <td className="py-3 text-right text-[11px] text-rose-600">
                      {scenario?.monthly_net_income < baseline?.monthly_net_income 
                        ? `-₹${(baseline?.monthly_net_income - scenario?.monthly_net_income).toLocaleString()}`
                        : '₹0'}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-3 text-slate-500">Proposed Loan EMI</td>
                    <td className="py-3 text-right text-blue-600 font-black">₹{baseline?.proposed_emi?.toLocaleString()}</td>
                    <td className="py-3 text-right text-blue-600 font-black">₹{scenario?.proposed_emi?.toLocaleString()}</td>
                    <td className="py-3 text-right text-slate-400 font-medium">Unchanged</td>
                  </tr>

                  <tr>
                    <td className="py-3 text-slate-500">Total Monthly Debt (DTI)</td>
                    <td className="py-3 text-right">{baseline?.dti_percentage}%</td>
                    <td className="py-3 text-right font-black">
                      <span className={scenario?.dti_percentage > 45 ? 'text-rose-600' : 'text-emerald-700'}>
                        {scenario?.dti_percentage}%
                      </span>
                    </td>
                    <td className="py-3 text-right text-[11px] font-bold">
                      {comparison?.dti_change > 0 ? `+${comparison.dti_change}%` : `${comparison?.dti_change}%`}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-3 text-slate-500">Living Costs & Commitments</td>
                    <td className="py-3 text-right">₹{baseline?.household_expenses?.toLocaleString()}</td>
                    <td className="py-3 text-right">₹{scenario?.household_expenses?.toLocaleString()}</td>
                    <td className="py-3 text-right text-[11px]">
                      {scenario?.household_expenses > baseline?.household_expenses 
                        ? `+₹${(scenario?.household_expenses - baseline?.household_expenses).toLocaleString()}`
                        : '₹0'}
                    </td>
                  </tr>

                  <tr className="bg-slate-50">
                    <td className="py-3 text-slate-900 font-black">Monthly Cash Buffer (Surplus)</td>
                    <td className="py-3 text-right font-black text-emerald-600">₹{baseline?.monthly_surplus?.toLocaleString()}</td>
                    <td className="py-3 text-right font-black">
                      <span className={scenario?.monthly_surplus < 0 ? 'text-rose-600' : 'text-slate-900'}>
                        ₹{scenario?.monthly_surplus?.toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3 text-right text-xs font-black text-rose-600">
                      {comparison?.surplus_change < 0 
                        ? `-₹${Math.abs(comparison?.surplus_change).toLocaleString()}`
                        : `+₹${comparison?.surplus_change?.toLocaleString()}`}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-3 text-slate-500">Financial Resilience Rating</td>
                    <td className="py-3 text-right">{renderHealthBadge(baseline?.health)}</td>
                    <td className="py-3 text-right">{renderHealthBadge(scenario?.health)}</td>
                    <td className="py-3 text-right text-[11px] font-bold text-slate-500">
                      {comparison?.health_shift}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Card 7: Grounded AI Resilience Briefing */}
          <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <span className="text-xs font-black uppercase tracking-wider text-blue-600 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" /> AI Resilience Intelligence Briefing
              </span>
              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                Grounded Gemini Fallback Engine
              </span>
            </div>

            <div className="text-xs leading-relaxed text-slate-700 font-medium whitespace-pre-line p-4 bg-blue-50/40 rounded-xl border border-blue-100">
              {stressData?.ai_explanation || "Run stress test to generate grounded resilience intelligence."}
            </div>

            <p className="text-[10px] text-slate-400 italic">
              * Educational resilience assessment. Calculations strictly computed deterministically via Python decimal banking formula.
            </p>
          </div>

          {/* Card 8: Safer Loan Alternatives (Section 11 & 12) */}
          <div className="bg-white p-6 rounded-2xl border border-[#E2E8F0] shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-600">
                  DECISION ENGINE • SECTION 11 & 12
                </span>
                <h3 className="text-sm font-black text-slate-800">
                  Discover Mathematically Safer Loan Configurations
                </h3>
              </div>

              <button
                onClick={handleFindSaferPlans}
                disabled={loadingSafer}
                className="px-4 py-2 bg-[#0B1730] hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                {loadingSafer ? 'Calculating Alternatives...' : 'Find a Safer Loan Plan'}
              </button>
            </div>

            {saferPlans.length > 0 ? (
              <div className="space-y-3 pt-1">
                {saferPlans.map((plan) => (
                  <div 
                    key={plan.id}
                    className="p-5 rounded-xl border border-gray-200 hover:border-blue-500 bg-white transition-all space-y-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-black text-sm text-slate-900">{plan.title}</h4>
                        <p className="text-xs text-slate-500 font-medium">{plan.strategy}</p>
                      </div>
                      <div>{renderHealthBadge(plan.health)}</div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl text-xs font-bold text-slate-800">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase block">New EMI</span>
                        <span className="text-sm font-black text-blue-600">₹{plan.monthly_emi.toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase block">Tenure</span>
                        <span>{plan.tenure_months} Months</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase block">Total Interest</span>
                        <span>₹{plan.total_interest.toLocaleString()}</span>
                      </div>
                    </div>

                    <p className="text-xs text-amber-900 bg-amber-50/60 p-2.5 rounded-lg border border-amber-200/50 font-semibold leading-relaxed">
                      💡 {plan.trade_off}
                    </p>

                    <button
                      onClick={() => handleApplySaferPlan(plan)}
                      disabled={applyingPlanId === plan.id}
                      className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      {applyingPlanId === plan.id ? (
                        'Connecting to Adaptive Replanning Engine...'
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> Use Safer Plan & Update Journey
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-gray-300 text-center space-y-2">
                <Info className="w-5 h-5 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500 font-medium">
                  Click <span className="font-bold text-slate-800">"Find a Safer Loan Plan"</span> to generate resilient loan alternatives that protect your monthly cash flow.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
