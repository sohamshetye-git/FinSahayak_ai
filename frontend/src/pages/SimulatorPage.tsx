import React, { useState } from 'react';
import { Calculator, ArrowRight, ShieldCheck, TrendingUp, Sliders } from 'lucide-react';
import api from '../services/api';

export const SimulatorPage: React.FC = () => {
  const [principal, setPrincipal] = useState<number>(450000);
  const [rate, setRate] = useState<number>(9.5);
  const [tenure, setTenure] = useState<number>(48);
  const [income, setIncome] = useState<number>(45000);
  const [result, setResult] = useState<any>({
    principal: 450000,
    annual_interest_rate: 9.5,
    tenure_months: 48,
    tenure_years: 4,
    monthly_emi: 11316.0,
    total_interest: 93179.0,
    total_payment: 543179.0
  });

  const handleCalculate = async () => {
    try {
      const res = await api.post('/calculator/emi', {
        principal: Number(principal),
        annual_interest_rate: Number(rate),
        tenure_months: Number(tenure)
      });
      setResult(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const dti = result?.monthly_emi ? Math.round((result.monthly_emi / income) * 100) : 0;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-blue">
          <Calculator className="w-4 h-4" /> Deterministic Financial Simulator
        </div>
        <h2 className="text-2xl font-black text-navy-800 mt-1">
          Loan Repayment & Debt-to-Income (DTI) Simulator
        </h2>
        <p className="text-xs text-fin-muted">
          Adjust loan amounts, tenures, and interest rates. Zero AI arithmetic hallucinations.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Controls */}
        <div className="lg:col-span-6 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-5">
          <h3 className="text-sm font-bold text-navy-800 uppercase tracking-wider flex items-center gap-2">
            <Sliders className="w-4 h-4 text-brand-gold" /> Loan Parameters
          </h3>

          <div className="space-y-4 text-xs font-semibold text-navy-800">
            <div>
              <div className="flex justify-between mb-1">
                <span>Principal Amount:</span>
                <span className="font-bold text-brand-blue">₹{Number(principal).toLocaleString()}</span>
              </div>
              <input
                type="range"
                min="50000"
                max="2000000"
                step="25000"
                value={principal}
                onChange={(e) => {
                  setPrincipal(Number(e.target.value));
                }}
                className="w-full accent-brand-blue"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Annual Interest Rate (%):</span>
                <span className="font-bold text-brand-blue">{rate}% p.a.</span>
              </div>
              <input
                type="range"
                min="6"
                max="24"
                step="0.25"
                value={rate}
                onChange={(e) => {
                  setRate(Number(e.target.value));
                }}
                className="w-full accent-brand-blue"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Loan Tenure:</span>
                <span className="font-bold text-brand-blue">{tenure} Months ({Math.round(tenure/12)} Yrs)</span>
              </div>
              <input
                type="range"
                min="12"
                max="84"
                step="6"
                value={tenure}
                onChange={(e) => {
                  setTenure(Number(e.target.value));
                }}
                className="w-full accent-brand-blue"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span>Monthly Net Salary (For DTI Check):</span>
                <span className="font-bold text-navy-800">₹{Number(income).toLocaleString()}</span>
              </div>
              <input
                type="number"
                value={income}
                onChange={(e) => setIncome(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl border border-gray-200 text-sm font-bold"
              />
            </div>

            <button
              onClick={handleCalculate}
              className="w-full py-3 bg-brand-blue hover:bg-blue-600 text-white font-bold text-sm rounded-xl transition-all shadow-sm"
            >
              Update Calculation
            </button>
          </div>
        </div>

        {/* Output Metrics */}
        <div className="lg:col-span-6 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-navy-800 uppercase tracking-wider flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-brand-blue" /> Calculation Results
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-fin-bg rounded-xl border border-gray-100">
                <span className="text-[10px] font-bold text-fin-muted uppercase tracking-wider">Monthly EMI</span>
                <p className="text-2xl font-black text-brand-blue mt-1">₹{result?.monthly_emi?.toLocaleString()}</p>
              </div>

              <div className="p-4 bg-fin-bg rounded-xl border border-gray-100">
                <span className="text-[10px] font-bold text-fin-muted uppercase tracking-wider">Total Interest</span>
                <p className="text-2xl font-black text-amber-700 mt-1">₹{result?.total_interest?.toLocaleString()}</p>
              </div>

              <div className="p-4 bg-fin-bg rounded-xl border border-gray-100">
                <span className="text-[10px] font-bold text-fin-muted uppercase tracking-wider">Total Repayment</span>
                <p className="text-2xl font-black text-navy-800 mt-1">₹{result?.total_payment?.toLocaleString()}</p>
              </div>

              <div className="p-4 bg-fin-bg rounded-xl border border-gray-100">
                <span className="text-[10px] font-bold text-fin-muted uppercase tracking-wider">Debt-to-Income (DTI)</span>
                <p className={`text-2xl font-black mt-1 ${dti > 40 ? 'text-red-600' : 'text-fin-success'}`}>
                  {dti}%
                </p>
              </div>
            </div>

            <div className="p-4 bg-blue-50/70 rounded-xl border border-blue-100 text-xs text-navy-800 space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-brand-blue">
                <ShieldCheck className="w-4 h-4" /> Underwriter Affordability Assessment
              </p>
              <p className="text-fin-text leading-relaxed">
                {dti <= 35 ? (
                  "Safe & Healthy. Lenders will readily approve this loan tenure with minimal scrutiny."
                ) : dti <= 45 ? (
                  "Moderate. Within permissible limits, but existing credit card debt could push you over 50% DTI."
                ) : (
                  "High Risk of Rejection. Banks typically reject uncollateralized loans exceeding 45-50% DTI."
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
