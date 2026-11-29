import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Compass, UserCheck, ShieldCheck, ArrowRight, UserPlus, LogIn, Sparkles } from 'lucide-react';
import api from '../services/api';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Email address is required.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = name.trim() || cleanEmail.split('@')[0].replace('.', ' ').replace(/(^\w|\s\w)/g, m => m.toUpperCase());

      const res = await api.post('/users/login', {
        name: cleanName,
        email: cleanEmail
      });

      const userData = {
        name: res.data.name,
        email: res.data.email,
        id: res.data.id
      };

      localStorage.setItem('finsahayak_user', JSON.stringify(userData));
      navigate('/dashboard');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to login. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoUser = (demoName: string, demoEmail: string) => {
    const userData = { name: demoName, email: demoEmail };
    localStorage.setItem('finsahayak_user', JSON.stringify(userData));
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 flex flex-col justify-center items-center p-4 text-white">
      {/* Brand Header */}
      <div className="mb-8 text-center">
        <Link to="/" className="inline-flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-blue to-brand-gold flex items-center justify-center shadow-xl">
            <Compass className="w-7 h-7 text-white" />
          </div>
          <div className="text-left">
            <h1 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
              FinSahayak
              <span className="text-xs uppercase font-bold bg-brand-gold/20 text-brand-gold px-2 py-0.5 rounded-full border border-brand-gold/30">AI</span>
            </h1>
            <p className="text-xs text-gray-400">Financial Journey Companion</p>
          </div>
        </Link>
      </div>

      {/* Login Card */}
      <div className="w-full max-w-md bg-white text-navy-900 rounded-3xl shadow-2xl p-8 border border-gray-100">
        <div className="mb-6">
          <h2 className="text-xl font-black text-navy-800 flex items-center gap-2">
            <LogIn className="w-5 h-5 text-brand-blue" /> Sign In / New User
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Enter your details to manage personalized lending, insurance, and dispute journeys.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Your Full Name
            </label>
            <input
              type="text"
              placeholder="e.g. Rahul Verma, Priya Patel"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue text-navy-900 placeholder:text-gray-400"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              placeholder="e.g. rahul.verma@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue text-navy-900 placeholder:text-gray-400"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-brand-blue hover:bg-blue-600 active:scale-[0.99] text-white font-bold text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
          >
            {loading ? (
              <span>Signing in...</span>
            ) : (
              <>
                <span>Continue to Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Quick Demo Person Switcher */}
        <div className="mt-6 pt-6 border-t border-gray-100">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 text-center mb-3">
            Or Quick Login as Sample Persona
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleQuickDemoUser('Rohan Sharma', 'demo@finsahayak.in')}
              className="p-2.5 rounded-xl border border-gray-200 hover:border-brand-blue/50 hover:bg-blue-50/50 text-left transition-all group"
            >
              <p className="text-xs font-bold text-navy-800 group-hover:text-brand-blue">Rohan Sharma</p>
              <p className="text-[10px] text-gray-400">Default Demo (Lending)</p>
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemoUser('Priya Patel', 'priya.patel@gmail.com')}
              className="p-2.5 rounded-xl border border-gray-200 hover:border-brand-blue/50 hover:bg-blue-50/50 text-left transition-all group"
            >
              <p className="text-xs font-bold text-navy-800 group-hover:text-brand-blue">Priya Patel</p>
              <p className="text-[10px] text-gray-400">New Customer Profile</p>
            </button>
          </div>
        </div>
      </div>

      <p className="mt-6 text-xs text-gray-400 flex items-center gap-1.5">
        <ShieldCheck className="w-4 h-4 text-emerald-400" />
        Zero passwords needed. Session is stored locally & authenticated with backend.
      </p>
    </div>
  );
};
