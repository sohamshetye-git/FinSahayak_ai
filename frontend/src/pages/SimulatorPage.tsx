import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  TrendingUp, 
  Sliders, 
  AlertTriangle, 
  ArrowRight, 
  CheckCircle2, 
  RotateCcw, 
  Sparkles, 
  Activity, 
  DollarSign, 
  Layers, 
  Info, 
  ChevronRight,
  ExternalLink,
  Flame,
  Umbrella,
  Zap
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
  const runStressTest = async (overrideType?: string) => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const activeType = overrideType !== undefined ? overrideType : scenarioType;
      
      let scenario_params: any = {};
      if (activeType === 'income_reduction') {
        scenario_params = { reduction_percentage: Number(customIncomeReduction) || incomeReductionPct };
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

  // Apply Safer Plan to Journey with Zero Data Loss
  const handleApplySaferPlan = async (plan: any) => {
    if (!linkedJourneyId) {
      // If not directly linked via query params, update local simulator state to test it
      setPrincipal(plan.principal);
      setTenure(plan.tenure_months);
      setApplySuccessMessage(`Simulated safer plan parameters (₹${plan.principal.toLocaleString()} loan over ${plan.tenure_months} months).`);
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
    runStressTest('income_reduction');
  }, []);

  const baseline = stressData?.baseline;
  const scenario = stressData?.scenario;
  const comparison = scenario?.comparison_with_baseline;

  // Semantic Color Resolver
  const getHealthBadge = (health: any) => {
    if (!health) return null;
    const status = health.status;
    if (status === 'HEALTHY') {
      return <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300">Healthy</span>;
    } else if (status === 'MODERATE') {
      return <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300">Moderate Risk</span>;
    } else if (status === 'STRESSED') {
      return <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-orange-100 text-orange-800 border border-orange-300">Stressed</span>;
    } else {
      return <span className="px-2.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-red-100 text-red-800 border border-red-300">High Risk</span>;
    }
  };

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-8 font-sans">
      
      {/* 1. Header with Badge */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider bg-brand-blue/10 text-brand-blue border border-brand-blue/20">
              FINANCIAL RESILIENCE ANALYSIS
            </span>
            {linkedJourneyId && (
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-purple-100 text-purple-700">
                Linked to Active Journey
              </span>
            )}
          </div>
          <h1 className="text-2xl lg:text-3xl font-black text-navy-800 tracking-tight">
            Financial Stress Test & Loan Decision Engine
          </h1>
          <p className="text-xs lg:text-sm text-fin-muted mt-1">
            Understand your affordability today—and how your finances could change tomorrow.
          </p>
        </div>

        <button
          onClick={() => runStressTest()}
          disabled={loading}
          className="px-5 py-2.5 bg-brand-blue hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-2 self-start md:self-auto"
        >
          <Activity className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Recalculating Stress...' : 'Recalculate Stress Test'}
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" /> {errorMsg}
        </div>
      )}

      {applySuccessMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {applySuccessMessage}
        </div>
      )}

      {/* Main Grid: Inputs vs Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Input Panels (4 & Proposed Loan) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Income & Expenses Panel */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-5">
            <h3 className="text-xs font-black uppercase tracking-wider text-navy-800 flex items-center gap-2 border-b border-gray-100 pb-3">
              <DollarSign className="w-4 h-4 text-emerald-600" /> Your Financial Snapshot
            </h3>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-navy-800 flex justify-between">
                  <span>Monthly Net Income *</span>
                  <span className="text-brand-blue font-black">₹{income.toLocaleString()}</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={income}
                  onChange={(e) => setIncome(Math.max(0, Number(e.target.value)))}
                  className="w-full mt-1.5 p-2.5 rounded-xl border border-gray-200 text-sm font-bold text-navy-800 focus:ring-2 focus:ring-brand-blue outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-navy-800 flex justify-between">
                  <span>Additional Monthly Income (Optional)</span>
                  <span className="text-fin-muted font-bold">₹{additionalIncome.toLocaleString()}</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={additionalIncome}
                  onChange={(e) => setAdditionalIncome(Math.max(0, Number(e.target.value)))}
                  className="w-full mt-1.5 p-2.5 rounded-xl border border-gray-200 text-sm font-bold text-navy-800 focus:ring-2 focus:ring-brand-blue outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-bold text-navy-800 flex justify-between">
                    <span>Household Expenses</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={householdExpenses}
                    onChange={(e) => setHouseholdExpenses(Math.max(0, Number(e.target.value)))}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-gray-200 text-sm font-bold text-navy-800"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-navy-800 flex justify-between">
                    <span>Existing Loan EMIs</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={existingEmis}
                    onChange={(e) => setExistingEmis(Math.max(0, Number(e.target.value)))}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-gray-200 text-sm font-bold text-navy-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-navy-800">Other Commitments</label>
                  <input
                    type="number"
                    min="0"
                    value={otherCommitments}
                    onChange={(e) => setOtherCommitments(Math.max(0, Number(e.target.value)))}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-gray-200 text-sm font-bold text-navy-800"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-navy-800">Emergency Savings</label>
                  <input
                    type="number"
                    min="0"
                    value={emergencySavings}
                    onChange={(e) => setEmergencySavings(Math.max(0, Number(e.target.value)))}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-gray-200 text-sm font-bold text-navy-800"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Proposed Loan Parameters */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-5">
            <h3 className="text-xs font-black uppercase tracking-wider text-navy-800 flex items-center gap-2 border-b border-gray-100 pb-3">
              <Sliders className="w-4 h-4 text-brand-gold" /> Proposed Loan Parameters
            </h3>

            <div className="space-y-4 text-xs font-bold text-navy-800">
              <div>
                <div className="flex justify-between mb-1">
                  <span>Loan Amount (Principal):</span>
                  <span className="font-black text-brand-blue">₹{principal.toLocaleString()}</span>
                </div>
                <input
                  type="range"
                  min="50000"
                  max="2500000"
                  step="25000"
                  value={principal}
                  onChange={(e) => setPrincipal(Number(e.target.value))}
                  className="w-full accent-brand-blue"
                />
                <div className="flex justify-between text-[10px] text-fin-muted mt-0.5">
                  <span>₹50K</span>
                  <span>₹12.5L</span>
                  <span>₹25L</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span>Annual Interest Rate (%):</span>
                  <span className="font-black text-brand-blue">{rate}% p.a.</span>
                </div>
                <input
                  type="range"
                  min="6.0"
                  max="22.0"
                  step="0.25"
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className="w-full accent-brand-blue"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span>Loan Tenure:</span>
                  <span className="font-black text-brand-blue">{tenure} Months ({Math.round(tenure/12)} Years)</span>
                </div>
                <input
                  type="range"
                  min="12"
                  max="84"
                  step="6"
                  value={tenure}
                  onChange={(e) => setTenure(Number(e.target.value))}
                  className="w-full accent-brand-blue"
                />
              </div>
            </div>
          </div>

          {/* Core Feature: Scenario Selector (Section 7) */}
          <div className="bg-gradient-to-br from-navy-900 to-midnight-800 p-6 rounded-2xl text-white shadow-md space-y-4">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-brand-gold">
              <Flame className="w-4 h-4" /> What If Your Financial Situation Changes?
            </div>
            <p className="text-xs text-gray-300">
              Select an unexpected life shock to evaluate whether this loan configuration survives.
            </p>

            {/* Scenario Pills */}
            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <button
                onClick={() => { setScenarioType('income_reduction'); runStressTest('income_reduction'); }}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  scenarioType === 'income_reduction' 
                    ? 'bg-brand-blue border-blue-400 text-white shadow-sm' 
                    : 'bg-navy-800/80 border-gray-700 text-gray-300 hover:bg-navy-700'
                }`}
              >
                A. Income Reduction
              </button>

              <button
                onClick={() => { setScenarioType('unexpected_expense'); runStressTest('unexpected_expense'); }}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  scenarioType === 'unexpected_expense' 
                    ? 'bg-brand-blue border-blue-400 text-white shadow-sm' 
                    : 'bg-navy-800/80 border-gray-700 text-gray-300 hover:bg-navy-700'
                }`}
              >
                B. Emergency Expense
              </button>

              <button
                onClick={() => { setScenarioType('increased_existing_emi'); runStressTest('increased_existing_emi'); }}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  scenarioType === 'increased_existing_emi' 
                    ? 'bg-brand-blue border-blue-400 text-white shadow-sm' 
                    : 'bg-navy-800/80 border-gray-700 text-gray-300 hover:bg-navy-700'
                }`}
              >
                C. Increased Other EMI
              </button>

              <button
                onClick={() => { setScenarioType('income_interruption'); runStressTest('income_interruption'); }}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  scenarioType === 'income_interruption' 
                    ? 'bg-brand-blue border-blue-400 text-white shadow-sm' 
                    : 'bg-navy-800/80 border-gray-700 text-gray-300 hover:bg-navy-700'
                }`}
              >
                D. Income Interruption
              </button>
            </div>

            {/* Scenario Details Config */}
            <div className="pt-2 text-xs">
              {scenarioType === 'income_reduction' && (
                <div className="space-y-2">
                  <span className="text-gray-300 font-medium">Select Reduction Depth:</span>
                  <div className="flex gap-2">
                    {[10, 20, 30].map((p) => (
                      <button
                        key={p}
                        onClick={() => { setIncomeReductionPct(p); setCustomIncomeReduction(String(p)); }}
                        className={`px-3 py-1.5 rounded-lg font-bold ${
                          incomeReductionPct === p ? 'bg-brand-gold text-navy-900' : 'bg-navy-800 text-gray-300'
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
                      className="w-24 p-1.5 rounded-lg bg-navy-800 border border-gray-700 text-center font-bold text-white outline-none"
                    />
                  </div>
                </div>
              )}

              {scenarioType === 'unexpected_expense' && (
                <div className="space-y-2">
                  <span className="text-gray-300 font-medium">Emergency Outflow:</span>
                  <div className="flex gap-2 mb-2">
                    {[5000, 10000, 25000].map((amt) => (
                      <button
                        key={amt}
                        onClick={() => setUnexpectedExpenseAmount(amt)}
                        className={`px-3 py-1.5 rounded-lg font-bold ${
                          unexpectedExpenseAmount === amt ? 'bg-brand-gold text-navy-900' : 'bg-navy-800 text-gray-300'
                        }`}
                      >
                        ₹{amt/1000}k
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={isRecurringExpense}
                      onChange={(e) => setIsRecurringExpense(e.target.checked)}
                      className="accent-brand-blue"
                    />
                    <span className="text-[11px] text-gray-300 font-semibold">Treat as recurring permanent monthly expense</span>
                  </label>
                </div>
              )}

              {scenarioType === 'increased_existing_emi' && (
                <div className="space-y-2">
                  <span className="text-gray-300 font-medium">Existing Debt Increase:</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={increasedEmiAmount}
                      onChange={(e) => setIncreasedEmiAmount(Number(e.target.value))}
                      className="p-1.5 rounded-lg bg-navy-800 border border-gray-700 text-white font-bold w-36 outline-none"
                    />
                    <span className="text-gray-400">₹/mo increase</span>
                  </div>
                </div>
              )}

              {scenarioType === 'income_interruption' && (
                <div className="space-y-2">
                  <span className="text-gray-300 font-medium">Duration without income:</span>
                  <div className="flex gap-2">
                    {[1, 2, 3].map((m) => (
                      <button
                        key={m}
                        onClick={() => setInterruptionMonths(m)}
                        className={`px-3 py-1.5 rounded-lg font-bold ${
                          interruptionMonths === m ? 'bg-brand-gold text-navy-900' : 'bg-navy-800 text-gray-300'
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
                className="w-full mt-3 py-2 bg-brand-gold hover:bg-amber-600 text-navy-900 font-black rounded-xl text-xs uppercase tracking-wider transition-all"
              >
                Run Selected Shock Simulation
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Calculations, Stress Results, AI Explanation & Safer Plans */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Section 6: Current Loan Assessment & Health Status */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-fin-muted">
                  SECTION 6 • AFFORDABILITY ASSESSMENT
                </span>
                <h2 className="text-lg font-black text-navy-800">Your Current Loan Assessment</h2>
              </div>
              <div>{getHealthBadge(baseline?.health)}</div>
            </div>

            <div className="p-4 bg-fin-bg rounded-xl border border-gray-200/60 text-xs text-navy-800 leading-relaxed font-medium">
              {baseline?.health?.reason || "Calculations completed deterministically."}
            </div>

            <p className="text-[11px] text-fin-muted italic">
              * Note: This is an educational affordability assessment—not a lender approval or financial guarantee.
            </p>
          </div>

          {/* Section 8 & 9: Baseline vs Scenario Side-by-Side Comparison */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-sm font-black uppercase tracking-wider text-navy-800 flex items-center gap-2">
                <Layers className="w-4 h-4 text-brand-blue" /> Stress Test Results (Side-by-Side)
              </h3>
              <span className="text-xs text-fin-muted font-bold">
                Shock: {scenario?.scenario_description}
              </span>
            </div>

            {/* Comparison Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-gray-200 text-fin-muted uppercase text-[10px] font-black tracking-wider">
                    <th className="py-2.5">Financial Metric</th>
                    <th className="py-2.5 text-right font-black text-navy-800">Current (Baseline)</th>
                    <th className="py-2.5 text-right font-black text-brand-blue">Stress Scenario</th>
                    <th className="py-2.5 text-right">Net Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-bold text-navy-800">
                  <tr>
                    <td className="py-3 text-fin-muted">Monthly Net Income</td>
                    <td className="py-3 text-right">₹{baseline?.monthly_net_income?.toLocaleString()}</td>
                    <td className="py-3 text-right text-brand-blue">₹{scenario?.monthly_net_income?.toLocaleString()}</td>
                    <td className="py-3 text-right text-[11px] text-red-600">
                      {scenario?.monthly_net_income < baseline?.monthly_net_income 
                        ? `-₹${(baseline?.monthly_net_income - scenario?.monthly_net_income).toLocaleString()}`
                        : '₹0'}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-3 text-fin-muted">Proposed Loan EMI</td>
                    <td className="py-3 text-right text-brand-blue font-black">₹{baseline?.proposed_emi?.toLocaleString()}</td>
                    <td className="py-3 text-right text-brand-blue font-black">₹{scenario?.proposed_emi?.toLocaleString()}</td>
                    <td className="py-3 text-right text-fin-muted font-medium">Unchanged</td>
                  </tr>

                  <tr>
                    <td className="py-3 text-fin-muted">Total Monthly Debt (DTI)</td>
                    <td className="py-3 text-right">
                      {baseline?.dti_percentage}%
                    </td>
                    <td className="py-3 text-right font-black">
                      <span className={scenario?.dti_percentage > 45 ? 'text-red-600' : 'text-emerald-700'}>
                        {scenario?.dti_percentage}%
                      </span>
                    </td>
                    <td className="py-3 text-right text-[11px] font-bold">
                      {comparison?.dti_change > 0 ? `+${comparison.dti_change}%` : `${comparison?.dti_change}%`}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-3 text-fin-muted">Living & Commitments</td>
                    <td className="py-3 text-right">₹{baseline?.household_expenses?.toLocaleString()}</td>
                    <td className="py-3 text-right">₹{scenario?.household_expenses?.toLocaleString()}</td>
                    <td className="py-3 text-right text-[11px]">
                      {scenario?.household_expenses > baseline?.household_expenses 
                        ? `+₹${(scenario?.household_expenses - baseline?.household_expenses).toLocaleString()}`
                        : '₹0'}
                    </td>
                  </tr>

                  <tr className="bg-fin-bg/80">
                    <td className="py-3 text-navy-800 font-black">Monthly Cash Buffer (Surplus)</td>
                    <td className="py-3 text-right font-black text-emerald-700">₹{baseline?.monthly_surplus?.toLocaleString()}</td>
                    <td className="py-3 text-right font-black">
                      <span className={scenario?.monthly_surplus < 0 ? 'text-red-600' : 'text-navy-800'}>
                        ₹{scenario?.monthly_surplus?.toLocaleString()}
                      </span>
                    </td>
                    <td className="py-3 text-right text-xs font-black text-red-600">
                      {comparison?.surplus_change < 0 
                        ? `-₹${Math.abs(comparison?.surplus_change).toLocaleString()}`
                        : `+₹${comparison?.surplus_change?.toLocaleString()}`}
                    </td>
                  </tr>

                  <tr>
                    <td className="py-3 text-fin-muted">Financial Health Rating</td>
                    <td className="py-3 text-right">{getHealthBadge(baseline?.health)}</td>
                    <td className="py-3 text-right">{getHealthBadge(scenario?.health)}</td>
                    <td className="py-3 text-right text-[11px] font-bold text-fin-muted">
                      {comparison?.health_shift}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Visual Income Allocation Bar (Section 9) */}
            <div className="space-y-2 pt-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-fin-muted flex justify-between">
                <span>Monthly Cash Flow Allocation Breakdown</span>
                <span>Surplus: {baseline?.savings_buffer_ratio}%</span>
              </span>

              {/* Stacked Percentage Bar */}
              <div className="h-5 w-full bg-gray-100 rounded-lg overflow-hidden flex shadow-inner">
                <div 
                  style={{ width: `${Math.min(100, (baseline?.household_expenses / (baseline?.monthly_net_income || 1)) * 100)}%` }} 
                  className="bg-navy-800 h-full title='Household Expenses'"
                />
                <div 
                  style={{ width: `${Math.min(100, (baseline?.total_existing_debt / (baseline?.monthly_net_income || 1)) * 100)}%` }} 
                  className="bg-amber-600 h-full title='Existing Debt'"
                />
                <div 
                  style={{ width: `${Math.min(100, (baseline?.proposed_emi / (baseline?.monthly_net_income || 1)) * 100)}%` }} 
                  className="bg-brand-blue h-full title='Proposed EMI'"
                />
                <div 
                  style={{ width: `${Math.max(0, (baseline?.monthly_surplus / (baseline?.monthly_net_income || 1)) * 100)}%` }} 
                  className="bg-emerald-500 h-full title='Remaining Buffer'"
                />
              </div>

              {/* Legend */}
              <div className="flex flex-wrap gap-4 text-[10px] font-bold text-navy-800 pt-1">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-navy-800" /> Expenses</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-amber-600" /> Existing Debt</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-brand-blue" /> Proposed EMI</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Monthly Surplus</span>
              </div>
            </div>

            {/* Income Interruption Runway Check */}
            {scenario?.scenario_type === 'income_interruption' && (
              <div className="p-4 bg-orange-50 border border-orange-200 rounded-xl space-y-1 text-xs">
                <span className="font-bold text-orange-900 flex items-center gap-1.5">
                  <Umbrella className="w-4 h-4 text-orange-600" /> Survival Runway Analysis
                </span>
                <p className="text-orange-800">
                  {scenario?.emergency_savings_provided ? (
                    `With ₹${emergencySavings.toLocaleString()} in liquid emergency savings, your family has approximately ${scenario.runway_months} month(s) of total runway before defaulting on debt or living costs.`
                  ) : (
                    "Emergency savings not provided. You have 0 months of financial runway during a complete income disruption."
                  )}
                </p>
              </div>
            )}
          </div>

          {/* Section 10: Grounded AI Resilience Explanation */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-brand-blue flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-brand-gold" /> AI Resilience Briefing & Analysis
              </span>
              <span className="text-[10px] font-bold text-fin-muted uppercase bg-gray-100 px-2 py-0.5 rounded">
                Provider: {stressData?.ai_provider || 'Grounded Gemini Fallback'}
              </span>
            </div>

            <div className="text-xs leading-relaxed text-navy-800 font-medium whitespace-pre-line p-4 bg-blue-50/40 rounded-xl border border-blue-100">
              {stressData?.ai_explanation || "Run stress test to generate grounded resilience intelligence."}
            </div>
          </div>

          {/* Section 11 & 12: Safer Loan Plan Engine & Adaptive Replanning */}
          <div className="bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-brand-gold">
                  DECISION ENGINE • SECTION 11 & 12
                </span>
                <h3 className="text-base font-black text-navy-800">
                  Discover Mathematically Safer Loan Plans
                </h3>
              </div>

              <button
                onClick={handleFindSaferPlans}
                disabled={loadingSafer}
                className="px-4 py-2 bg-navy-800 hover:bg-navy-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5 self-start sm:self-auto"
              >
                <Zap className="w-3.5 h-3.5 text-brand-gold" />
                {loadingSafer ? 'Calculating Alternatives...' : 'Find a Safer Loan Plan'}
              </button>
            </div>

            {saferPlans.length > 0 ? (
              <div className="space-y-3 pt-1">
                {saferPlans.map((plan) => (
                  <div 
                    key={plan.id}
                    className="p-4 rounded-xl border border-gray-200 hover:border-brand-blue bg-white transition-all space-y-3 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-black text-sm text-navy-800">{plan.title}</h4>
                        <p className="text-xs text-fin-muted font-medium">{plan.strategy}</p>
                      </div>
                      <div>{getHealthBadge(plan.health)}</div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-fin-bg p-3 rounded-lg text-xs font-bold text-navy-800">
                      <div>
                        <span className="text-[10px] text-fin-muted uppercase block">New EMI</span>
                        <span className="text-sm font-black text-brand-blue">₹{plan.monthly_emi.toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-fin-muted uppercase block">Tenure</span>
                        <span>{plan.tenure_months} Mo</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-fin-muted uppercase block">Total Interest</span>
                        <span>₹{plan.total_interest.toLocaleString()}</span>
                      </div>
                    </div>

                    <p className="text-xs text-brand-darkgold font-semibold leading-relaxed">
                      💡 {plan.trade_off}
                    </p>

                    <button
                      onClick={() => handleApplySaferPlan(plan)}
                      disabled={applyingPlanId === plan.id}
                      className="w-full py-2.5 bg-gradient-to-r from-brand-blue to-blue-600 hover:shadow-md text-white font-black text-xs rounded-xl transition-all flex items-center justify-center gap-2"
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
              <div className="p-6 bg-fin-bg rounded-xl border border-dashed border-gray-300 text-center space-y-2">
                <Info className="w-5 h-5 text-fin-muted mx-auto" />
                <p className="text-xs text-fin-muted font-medium">
                  Click <span className="font-bold text-navy-800">"Find a Safer Loan Plan"</span> to calculate resilient loan configurations that preserve healthy monthly buffers.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
