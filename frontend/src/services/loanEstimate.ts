export interface LoanEstimate {
  monthlyPayment: number;
  totalInterest: number;
  totalRepayment: number;
}

export function estimateLoan(principal: number, annualRate: number, months: number): LoanEstimate | undefined {
  if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(annualRate) || annualRate < 0
    || !Number.isSafeInteger(months) || months <= 0) return undefined;

  const monthlyRate = annualRate / 1200;
  const monthlyPayment = monthlyRate === 0
    ? principal / months
    : principal * (monthlyRate / -Math.expm1(-months * Math.log1p(monthlyRate)));
  const totalRepayment = monthlyRate === 0 ? principal : monthlyPayment * months;
  if (!Number.isFinite(totalRepayment)) return undefined;
  return { monthlyPayment, totalRepayment, totalInterest: Math.max(0, totalRepayment - principal) };
}
