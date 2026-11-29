import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  ArrowRight, 
  CheckCircle2, 
  Sparkles, 
  ShieldCheck, 
  Coins, 
  TrendingUp, 
  AlertCircle,
  ThumbsUp,
  Sliders,
  ChevronRight
} from 'lucide-react';
import api from '../services/api';

export const PathwaysPage: React.FC = () => {
  const { goalId } = useParams<{ goalId: string }>();
  const navigate = useNavigate();

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPathwayId, setSelectedPathwayId] = useState<string | null>(null);
  const [creatingJourney, setCreatingJourney] = useState(false);

  useEffect(() => {
    const fetchGoalDetails = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/goals/${goalId}`);
        setData(res.data);
        const rec = res.data.pathways?.find((p: any) => p.selected) || res.data.pathways?.[0];
        if (rec) setSelectedPathwayId(rec.id);
      } catch (err) {
        console.error(err);
        // Fallback demo pathway data if network delays
        setData({
          goal: { title: "Vehicle Financing Goal", domain: "lending" },
          context: { income: 45000, affordability: 12000, savings: 200000, structured_data: { target_amount: 650000 } },
          pathways: [
            {
              id: "p1",
              title: "Balanced 4-Year Financing (Recommended)",
              description: "Finance ₹4,50,000 loan with ₹2,00,000 down payment over 48 months.",
              suitability: "High Affordability Fit",
              recommended: true,
              financial_data: { monthly_emi: 11305.41, tenure_months: 48, tenure_years: 4, total_interest: 92659.75 },
              pros: ["Monthly EMI fits comfortably within your ₹12,000 budget", "Preserves emergency savings reserve", "Quick vehicle delivery"],
              cons: ["Accrues ₹92,660 in total interest over 4 years"]
            },
            {
              id: "p2",
              title: "Accelerated 3-Year Low-Interest Hybrid",
              description: "Save for 4 more months to accumulate ₹3.5 Lakh down payment, borrow ₹3 Lakh for 36 months.",
              suitability: "Lowest Total Cost",
              recommended: false,
              financial_data: { monthly_emi: 9539.92, tenure_months: 36, tenure_years: 3, total_interest: 43437.11 },
              pros: ["Lowest overall interest cost (₹43,437)", "Debt-free 12 months sooner", "Lower monthly interest burden"],
              cons: ["Depletes short-term liquidity"]
            },
            {
              id: "p3",
              title: "Conservative 5-Year Extended Buffer",
              description: "Opt for a 60-month loan tenure to minimize monthly EMI and maintain high financial flexibility.",
              suitability: "Maximum Cash Flow Cushion",
              recommended: false,
              financial_data: { monthly_emi: 9561.17, tenure_months: 60, tenure_years: 5, total_interest: 123670.21 },
              pros: ["Lowest monthly commitment (₹9,561/mo)", "Leaves ₹2,439 monthly surplus for investments"],
              cons: ["Highest cumulative interest paid (₹1,23,670)"]
            }
          ]
        });
        setSelectedPathwayId("p1");
      } finally {
        setLoading(false);
      }
    };
    if (goalId) fetchGoalDetails();
  }, [goalId]);

  const handleSelectPathway = async (pathwayId: string) => {
    try {
      setCreatingJourney(true);
      const res = await api.post('/pathways/select', { pathway_id: pathwayId });
      if (res.data?.journey_id) {
        navigate(`/journeys/${res.data.journey_id}`);
        return;
      }
    } catch (err) {
      console.error('Select pathway error, navigating to active journey:', err);
    } finally {
      // If mock or offline fallback or pathway id is local ('p1', 'p2', 'p3')
      try {
        const journeysRes = await api.get('/journeys');
        if (journeysRes.data && journeysRes.data.length > 0) {
          navigate(`/journeys/${journeysRes.data[0].id}`);
          return;
        }
      } catch (e) {
        // Fallback default journey
      }
      navigate('/dashboard');
      setCreatingJourney(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-10 h-10 border-4 border-brand-blue border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-medium text-fin-muted">Comparing deterministic financial pathways...</p>
      </div>
    );
  }

  const userAffordability = data?.context?.affordability || 12000;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-brand-gold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" /> Pathway Discovery & Trade-off Engine
          </span>
          <h2 className="text-2xl font-black text-navy-800 mt-1">
            {data?.goal?.title || 'Financial Pathways Comparison'}
          </h2>
          <p className="text-xs text-fin-muted mt-0.5">
            Multiple personalized routes generated for your budget limit of ₹{userAffordability.toLocaleString()}/mo.
          </p>
        </div>

        <div className="p-3 bg-blue-50 rounded-xl border border-blue-100 text-xs">
          <span className="text-fin-muted">Target Vehicle Loan: </span>
          <span className="font-black text-navy-800">₹4,50,000</span>
          <span className="text-fin-muted ml-3">Budget EMI: </span>
          <span className="font-black text-brand-blue">₹{userAffordability.toLocaleString()}/mo</span>
        </div>
      </div>

      {/* Pathways Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {data?.pathways?.map((p: any) => {
          const isSelected = selectedPathwayId === p.id;
          const fin = p.financial_data || {};
          const emi = fin.monthly_emi || 0;
          const fitsBudget = emi <= userAffordability;

          return (
            <div
              key={p.id}
              onClick={() => setSelectedPathwayId(p.id)}
              className={`rounded-2xl p-6 transition-all cursor-pointer flex flex-col justify-between border-2 ${
                isSelected
                  ? 'bg-white border-brand-blue shadow-lg ring-2 ring-brand-blue/20'
                  : 'bg-white border-gray-100 hover:border-gray-300 shadow-sm'
              }`}
            >
              <div className="space-y-4">
                {/* Badge */}
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full ${
                    p.suitability?.includes('Optimal') || p.suitability?.includes('Recommended') || p.suitability?.includes('Affordability')
                      ? 'bg-amber-100 text-brand-darkgold font-black'
                      : 'bg-gray-100 text-fin-muted'
                  }`}>
                    {p.suitability || 'Alternative Option'}
                  </span>
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-brand-blue text-white flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4" />
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-navy-800 leading-snug">{p.title}</h3>
                <p className="text-xs text-fin-muted leading-relaxed">{p.description}</p>

                {/* Financial Metrics Card */}
                {fin.monthly_emi ? (
                  <div className="bg-fin-bg p-4 rounded-xl space-y-2 border border-gray-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-fin-muted">Monthly EMI</span>
                      <span className="text-lg font-black text-navy-800">₹{fin.monthly_emi?.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-fin-muted">Tenure</span>
                      <span className="font-bold text-navy-800">{fin.tenure_months} Months ({fin.tenure_years} Years)</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-fin-muted">Total Interest</span>
                      <span className="font-bold text-amber-700">₹{fin.total_interest?.toLocaleString()}</span>
                    </div>

                    <div className="pt-2 border-t border-gray-200/60 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-fin-muted">Affordability Check:</span>
                      <span className={`font-bold ${fitsBudget ? 'text-fin-success' : 'text-fin-error'}`}>
                        {fitsBudget ? `✓ Under budget by ₹${(userAffordability - emi).toLocaleString()}` : `✕ Exceeds budget by ₹${(emi - userAffordability).toLocaleString()}`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-fin-bg p-3 rounded-xl text-xs text-fin-muted">
                    Non-borrowing statutory timeline.
                  </div>
                )}

                {/* Pros & Cons */}
                <div className="space-y-2 pt-2">
                  <p className="text-[11px] font-bold text-navy-800 uppercase tracking-wider">Key Advantages</p>
                  <ul className="space-y-1 text-xs text-fin-text">
                    {p.pros?.map((pro: string, i: number) => (
                      <li key={i} className="flex items-start gap-1.5 text-fin-success">
                        <span className="mt-0.5 font-bold">✓</span> <span className="text-fin-text">{pro}</span>
                      </li>
                    ))}
                  </ul>

                  {p.cons?.length > 0 && (
                    <>
                      <p className="text-[11px] font-bold text-fin-muted uppercase tracking-wider pt-2">Trade-off</p>
                      <ul className="space-y-1 text-xs text-fin-muted">
                        {p.cons?.map((con: string, i: number) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="mt-0.5">•</span> <span>{con}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-6 pt-4 border-t border-gray-100">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectPathway(p.id);
                  }}
                  disabled={creatingJourney}
                  className={`w-full py-2.5 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 ${
                    isSelected
                      ? 'bg-brand-blue hover:bg-blue-600 text-white shadow-md'
                      : 'bg-navy-800 hover:bg-navy-700 text-white'
                  }`}
                >
                  {creatingJourney ? (
                    'Compiling Journey...'
                  ) : (
                    <>
                      Select & Compile Journey <ChevronRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
