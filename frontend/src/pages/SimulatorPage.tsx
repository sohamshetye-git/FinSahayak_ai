import { useState } from 'react';
import { Calculator } from 'lucide-react';
import { estimateLoan } from '../services/loanEstimate';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const percent = new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 });

export function SimulatorPage() {
  const [principal, setPrincipal] = useState('450000');
  const [rate, setRate] = useState('9.5');
  const [tenure, setTenure] = useState('48');
  const [income, setIncome] = useState('45000');
  const result = estimateLoan(Number(principal), rate === '' ? NaN : Number(rate), Number(tenure));
  const salary = Number(income);
  const incomeShare = result && Number.isFinite(salary) && salary > 0
    ? result.monthlyPayment / salary : undefined;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8">
      <header>
        <div className="flex items-center gap-2 font-semibold text-amber-800">
          <Calculator size={20} aria-hidden="true" /> Loan calculator
        </div>
        <h1 className="mt-2 text-3xl font-bold text-navy-900">Estimate your monthly payment</h1>
        <p className="mt-2 text-fin-muted">Enter any loan amount. Your estimate updates as you type.</p>
      </header>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5" aria-labelledby="loan-details">
          <h2 id="loan-details" className="text-xl font-bold">Loan details</h2>
          <NumberField label="Loan amount (₹)" value={principal} onChange={setPrincipal} min="0.01" />
          <NumberField label="Annual interest rate (%)" value={rate} onChange={setRate} min="0" />
          <NumberField label="Loan term (months)" value={tenure} onChange={setTenure} min="1" step="1" />
          <NumberField label="Monthly take-home pay (₹, optional)" value={income} onChange={setIncome} min="0.01" />
        </section>

        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5" aria-labelledby="estimate-results">
          <h2 id="estimate-results" className="text-xl font-bold">Live estimate</h2>
          <div aria-live="polite" aria-atomic="true">
            {result ? <dl className="grid gap-3 sm:grid-cols-2">
              <Metric label="Monthly EMI" value={currency.format(result.monthlyPayment)} />
              <Metric label="Total interest" value={currency.format(result.totalInterest)} />
              <Metric label="Total repayment" value={currency.format(result.totalRepayment)} />
              <Metric label="Share of monthly pay" value={incomeShare !== undefined && Number.isFinite(incomeShare) ? percent.format(incomeShare) : '—'} />
            </dl> : <p className="text-fin-muted">Enter a positive loan amount, a rate of zero or more, and a term of at least one whole month.</p>}
          </div>
          <p className="text-sm text-fin-muted">This estimate assumes a fixed interest rate and excludes fees. Share of pay includes this loan only.</p>
        </section>
      </div>
    </div>
  );
}

function NumberField({ label, value, onChange, min, step = 'any' }: {
  label: string; value: string; onChange: (value: string) => void; min: string; step?: string;
}) {
  return <label className="grid gap-1 font-semibold text-navy-800">
    {label}
    <input className="min-h-11 w-full rounded-lg border border-slate-400 px-3 font-normal focus-visible:outline-2 focus-visible:outline-amber-700"
      type="number" inputMode={step === '1' ? 'numeric' : 'decimal'} min={min} step={step} value={value}
      onChange={(event) => onChange(event.target.value)} />
  </label>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-lg bg-fin-bg p-3">
    <dt className="text-sm font-semibold text-fin-muted">{label}</dt>
    <dd className="break-words text-2xl font-bold text-navy-900">{value}</dd>
  </div>;
}
