import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  PlusCircle, 
  Sparkles, 
  AlertTriangle, 
  CheckCircle2, 
  ArrowRight, 
  Clock, 
  ChevronRight,
  ShieldAlert,
  Car,
  HeartPulse,
  CreditCard,
  TrendingUp
} from 'lucide-react';
import api from '../services/api';
import './dashboard.css';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [launching, setLaunching] = useState<string | null>(null);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (err) {
      console.error(err);
      setError('We could not load your journeys. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const handleLaunchScenario = async (scenario: string) => {
    try {
      setLaunching(scenario);
      setError('');
      const res = await api.post(`/demo/seed/${scenario}`);
      if (res.data.journey_id) {
        navigate(`/journeys/${res.data.journey_id}`);
      } else {
        fetchDashboard();
      }
    } catch (e) {
      console.error(e);
      setError('We could not start this scenario. Please try again.');
    } finally {
      setLaunching(null);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-10 h-10 border-4 border-brand-blue border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-medium text-fin-muted">Loading your financial journeys...</p>
      </div>
    );
  }

  return (
    <div className="fs-dashboard p-5 sm:p-8 max-w-7xl mx-auto space-y-8">
      {/* Welcome Header */}
      <div className="fs-dashboard-hero flex flex-col md:flex-row md:items-center justify-between gap-6 p-6 sm:p-8 rounded-2xl">
        <div>
          <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-300">
            <Sparkles className="w-4 h-4" /> Financial Companion Dashboard
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white mt-3">
            Welcome back, {data?.user_name || 'Rohan'}
          </h1>
          <p className="text-base text-slate-200 mt-3 max-w-2xl">
            Pick up where you left off. Your next steps and active journeys are ready below.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/copilot"
            className="fs-dashboard-primary px-5 py-3 rounded-xl font-bold text-base transition-all flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" /> Start New Journey
          </Link>
        </div>
      </div>

      {error && <div className="fs-dashboard-error" role="alert">{error} <button onClick={fetchDashboard}>Retry</button></div>}

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="fs-dashboard-stat fs-stat-blue bg-white p-5 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-fin-muted">Active journeys</p>
            <p className="text-3xl font-black text-navy-800 mt-1">{data?.active_journeys_count ?? 0}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center font-bold">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        <div className="fs-dashboard-stat fs-stat-green bg-white p-5 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-fin-muted">Completed steps</p>
            <p className="text-3xl font-black text-navy-800 mt-1">{data?.completed_steps_count ?? 0}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-fin-success flex items-center justify-center font-bold">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="fs-dashboard-stat fs-stat-amber bg-white p-5 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-fin-muted">Needs attention</p>
            <p className="text-3xl font-black text-amber-600 mt-1">{data?.open_frictions_count ?? 0}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>

        <div className="fs-dashboard-stat fs-stat-purple bg-white p-5 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-fin-muted">Evidence checks</p>
            <p className="text-sm font-bold text-fin-success mt-2 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-fin-success"></span> Active
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Demo Scenario Fast Launchers */}
      <div className="fs-dashboard-launch rounded-2xl p-6 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-300" /> Try a guided scenario
            </h3>
            <p className="text-xs text-gray-300">
              Explore lending, insurance, or payments with a prepared example.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            onClick={() => handleLaunchScenario('lending')}
            disabled={launching !== null}
            className="fs-dashboard-scenario p-4 rounded-xl text-left transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <Car className="w-5 h-5 text-brand-gold" />
              <div>
                <p className="text-xs font-bold text-white group-hover:text-brand-gold transition-colors">Lending Scenario</p>
                <p className="text-[11px] text-gray-300">Car financing + Replanning</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-white" />
          </button>

          <button
            onClick={() => handleLaunchScenario('insurance')}
            disabled={launching !== null}
            className="fs-dashboard-scenario p-4 rounded-xl text-left transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <HeartPulse className="w-5 h-5 text-emerald-400" />
              <div>
                <p className="text-xs font-bold text-white group-hover:text-brand-gold transition-colors">Insurance Claim</p>
                <p className="text-[11px] text-gray-300">Hospital bill evidence mapping</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-white" />
          </button>

          <button
            onClick={() => handleLaunchScenario('fintech')}
            disabled={launching !== null}
            className="fs-dashboard-scenario p-4 rounded-xl text-left transition-all flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <CreditCard className="w-5 h-5 text-amber-400" />
              <div>
                <p className="text-xs font-bold text-white group-hover:text-brand-gold transition-colors">Failed UPI Dispute</p>
                <p className="text-[11px] text-gray-300">Statutory RBI escalation ticket</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-white" />
          </button>
        </div>
      </div>

      {/* Journeys List */}
      <div className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-navy-800 flex items-center justify-between gap-4 flex-wrap">
          Your journeys
          <span className="text-xs font-semibold text-fin-muted font-normal">
            {data?.journeys?.length || 0} Total Journeys
          </span>
        </h2>

        {(!data?.journeys || data.journeys.length === 0) ? (
          <div className="bg-white p-12 text-center rounded-2xl border border-gray-100 shadow-sm space-y-4">
            <div className="w-12 h-12 bg-blue-50 text-brand-blue rounded-full mx-auto flex items-center justify-center">
              <PlusCircle className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-navy-800 text-base">No financial journeys created yet</h4>
            <p className="text-xs text-fin-muted max-w-md mx-auto">
              Start by typing your goal into the AI Copilot or launch one of our preconfigured demo scenarios above.
            </p>
            <Link
              to="/copilot"
              className="inline-block px-4 py-2 bg-brand-blue text-white rounded-xl text-sm font-semibold hover:bg-blue-600 transition-all"
            >
              Start First Journey
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {data.journeys.map((j: any) => (
              <div
                key={j.id}
                className="fs-dashboard-journey bg-white p-6 rounded-2xl transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full bg-blue-50 text-brand-blue">
                      {j.domain}
                    </span>
                    <span className="text-xs font-semibold text-gray-400 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {new Date(j.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-navy-800 leading-snug">{j.title}</h3>

                  {/* Progress Bar */}
                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-fin-muted">Journey Progress</span>
                      <span className="text-brand-blue font-bold">{j.progress}%</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-brand-blue h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(j.progress, 5)}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Current Action */}
                  <div className="fs-dashboard-action mt-5 p-4 rounded-xl space-y-1">
                    <span className="font-semibold text-navy-800 uppercase text-[10px] tracking-wider text-brand-darkgold">
                      Your next step
                    </span>
                    <p className="text-fin-text font-semibold text-sm">{j.current_next_action || 'Review this journey for your next step.'}</p>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-xs text-fin-muted">
                    {j.frictions_count > 0 ? (
                      <span className="text-amber-600 font-semibold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> {j.frictions_count} Friction Alert
                      </span>
                    ) : (
                      <span className="text-fin-success font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> On Track
                      </span>
                    )}
                  </span>

                  <Link
                    to={`/journeys/${j.id}`}
                    className="fs-dashboard-continue px-4 py-2.5 rounded-xl text-white font-semibold text-sm transition-all flex items-center gap-1.5"
                  >
                    Continue Journey <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
