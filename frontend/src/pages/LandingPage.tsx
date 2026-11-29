import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ArrowRight, 
  ShieldCheck, 
  Sparkles, 
  TrendingUp, 
  FileCheck2, 
  HelpCircle,
  Car,
  HeartPulse,
  CreditCard,
  Layers,
  Repeat
} from 'lucide-react';
import api from '../services/api';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();

  const handleLaunchScenario = async (scenario: string) => {
    try {
      const res = await api.post(`/demo/seed/${scenario}`);
      if (res.data.journey_id) {
        navigate(`/journeys/${res.data.journey_id}`);
      } else {
        navigate('/dashboard');
      }
    } catch (e) {
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-navy-900 text-white flex flex-col justify-between selection:bg-brand-gold selection:text-navy-900">
      {/* Top Bar */}
      <header className="border-b border-navy-700/60 px-8 py-5 flex items-center justify-between max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-blue to-brand-gold flex items-center justify-center font-black text-xl shadow-lg">
            FS
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">FinSahayak</h1>
            <p className="text-xs text-brand-gold tracking-wide font-medium">From financial confusion to confident action</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Link
            to="/dashboard"
            className="text-sm font-semibold text-gray-300 hover:text-white transition-colors"
          >
            Dashboard
          </Link>
          <Link
            to="/copilot"
            className="px-4 py-2 rounded-xl bg-brand-blue hover:bg-blue-600 font-semibold text-sm transition-all shadow-md flex items-center gap-2"
          >
            Open Copilot <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <section className="px-8 py-16 max-w-5xl mx-auto text-center space-y-8">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-navy-800 border border-brand-gold/30 text-brand-gold text-xs font-semibold tracking-wide">
          <Sparkles className="w-3.5 h-3.5" /> Hackathon-Ready AI Financial Journey Companion
        </div>

        <h2 className="text-4xl md:text-5xl font-black text-white leading-tight tracking-tight">
          Every financial journey starts with a question.
        </h2>

        <p className="text-lg md:text-xl text-gray-300 max-w-3xl mx-auto leading-relaxed">
          Tell us what you're trying to accomplish. We'll help you understand your options, calculate exact numbers, prepare required evidence, and dynamically adapt when your budget changes.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <Link
            to="/copilot"
            className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-brand-blue to-blue-600 text-white font-bold text-base hover:shadow-lg hover:shadow-brand-blue/30 transition-all flex items-center gap-2.5"
          >
            Start My Journey <ArrowRight className="w-5 h-5" />
          </Link>
          <Link
            to="/dashboard"
            className="px-6 py-3.5 rounded-xl bg-navy-800 hover:bg-navy-700 border border-navy-600 text-gray-200 font-bold text-base transition-all"
          >
            Explore Dashboard
          </Link>
        </div>

        {/* Live One-Click Demo Launchers */}
        <div className="pt-10">
          <p className="text-xs uppercase tracking-widest text-brand-gold font-bold mb-4">
            Instant Hackathon Demo Scenarios
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
            <button
              onClick={() => handleLaunchScenario('lending')}
              className="p-5 rounded-2xl bg-navy-800/80 border border-navy-700 hover:border-brand-gold/60 transition-all group cursor-pointer text-left hover:shadow-lg"
            >
              <div className="w-10 h-10 rounded-xl bg-brand-blue/20 text-brand-blue flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <Car className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base text-white group-hover:text-brand-gold transition-colors">
                1. Lending & Financing
              </h3>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                "Car purchase with ₹2 Lakh savings, ₹45k income, ₹12k EMI cap. Complete adaptive replan flow."
              </p>
            </button>

            <button
              onClick={() => handleLaunchScenario('insurance')}
              className="p-5 rounded-2xl bg-navy-800/80 border border-navy-700 hover:border-brand-gold/60 transition-all group cursor-pointer text-left hover:shadow-lg"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <HeartPulse className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base text-white group-hover:text-brand-gold transition-colors">
                2. Health Claim Guidance
              </h3>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                "Hospitalization reimbursement, document parsing, itemized deduction detection."
              </p>
            </button>

            <button
              onClick={() => handleLaunchScenario('fintech')}
              className="p-5 rounded-2xl bg-navy-800/80 border border-navy-700 hover:border-brand-gold/60 transition-all group cursor-pointer text-left hover:shadow-lg"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                <CreditCard className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base text-white group-hover:text-brand-gold transition-colors">
                3. Failed UPI Dispute
              </h3>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                "Money debited, merchant unpaid. Statutory RBI circular escalation ticket generation."
              </p>
            </button>
          </div>
        </div>
      </section>

      {/* Core Differentiator Highlights */}
      <section className="border-t border-navy-800 bg-navy-950/60 py-12 px-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-6 text-center">
          <div className="p-4 space-y-2">
            <Repeat className="w-7 h-7 text-brand-gold mx-auto" />
            <h4 className="font-bold text-sm text-white">Adaptive Replanning</h4>
            <p className="text-xs text-gray-400">Budget change? System recalculates scenarios and preserves completed steps.</p>
          </div>
          <div className="p-4 space-y-2">
            <TrendingUp className="w-7 h-7 text-brand-blue mx-auto" />
            <h4 className="font-bold text-sm text-white">Deterministic Math</h4>
            <p className="text-xs text-gray-400">Zero AI math hallucinations. Every EMI and DTI calculation is mathematically verified.</p>
          </div>
          <div className="p-4 space-y-2">
            <FileCheck2 className="w-7 h-7 text-emerald-400 mx-auto" />
            <h4 className="font-bold text-sm text-white">Evidence Matching</h4>
            <p className="text-xs text-gray-400">Upload salary slips or bills. Evidence maps directly to required journey gates.</p>
          </div>
          <div className="p-4 space-y-2">
            <ShieldCheck className="w-7 h-7 text-amber-400 mx-auto" />
            <h4 className="font-bold text-sm text-white">Proactive Friction Radar</h4>
            <p className="text-xs text-gray-400">Pre-emptively flags missing information and high-risk debt constraints.</p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-navy-800 py-6 px-8 text-center text-xs text-gray-400">
        FinSahayak — Built for Paytm AI Financial Hackathon 2026. Made with Gemini AI & Deterministic Financial Engines.
      </footer>
    </div>
  );
};
