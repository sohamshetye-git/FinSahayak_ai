import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  Compass, 
  LayoutDashboard, 
  Bot, 
  Calculator, 
  FolderLock, 
  FileText, 
  Sparkles,
  ShieldCheck,
  ChevronRight,
  User,
  LogOut,
  UserCheck,
  KeyRound,
  X
} from 'lucide-react';
import api from '../../services/api';

interface UserProfile {
  name: string;
  email: string;
}

export const Navbar: React.FC = () => {
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('finsahayak_user');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return { name: 'Rohan Sharma', email: 'demo@finsahayak.in' };
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [error, setError] = useState('');

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Payment Recovery', path: '/incidents', icon: ShieldCheck },
    { label: 'AI Copilot', path: '/copilot', icon: Bot },
    { label: 'Evidence Matcher', path: '/evidence-matcher', icon: Sparkles },
    { label: 'Simulator', path: '/simulator', icon: Calculator },
    { label: 'Documents', path: '/documents', icon: FolderLock },
    { label: 'Action Studio', path: '/artifacts', icon: FileText },
  ];

  const getInitials = (name: string) => {
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase() || 'U';
  };

  const handleLoginOrSwitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) {
      setError('Please provide a valid email address.');
      return;
    }
    try {
      const res = await api.post('/users/login', {
        name: newName.trim() || newEmail.split('@')[0],
        email: newEmail.trim()
      });
      const user = { name: res.data.name, email: res.data.email };
      setCurrentUser(user);
      localStorage.setItem('finsahayak_user', JSON.stringify(user));
      setIsModalOpen(false);
      setNewName('');
      setNewEmail('');
      setError('');
      // Reload dashboard / page data for newly active person
      window.location.reload();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to switch user.');
    }
  };

  const handleResetToDemo = () => {
    const demo = { name: 'Rohan Sharma', email: 'demo@finsahayak.in' };
    setCurrentUser(demo);
    localStorage.setItem('finsahayak_user', JSON.stringify(demo));
    setIsModalOpen(false);
    window.location.reload();
  };

  return (
    <>
      <aside className="w-64 bg-navy-800 text-white min-h-screen flex flex-col justify-between shadow-xl flex-shrink-0">
        <div>
          {/* Brand */}
          <div className="p-6 border-b border-navy-700">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-blue to-brand-gold flex items-center justify-center shadow-lg">
                <Compass className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
                  FinSahayak
                  <span className="text-[10px] uppercase font-semibold bg-brand-gold/20 text-brand-gold px-1.5 py-0.5 rounded border border-brand-gold/30">AI</span>
                </h1>
                <p className="text-xs text-fin-muted">Journey Companion</p>
              </div>
            </Link>
          </div>

          {/* Navigation */}
          <nav className="p-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-brand-blue text-white shadow-md'
                      : 'text-gray-300 hover:bg-navy-700 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-5 h-5" />
                    {item.label}
                  </div>
                  {active && <ChevronRight className="w-4 h-4 text-white/70" />}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Safety Notice & User Switcher */}
        <div className="p-4 border-t border-navy-700">
          <div className="bg-navy-900/80 rounded-xl p-3 border border-navy-700/60 mb-4 text-xs text-gray-300 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-gold mt-0.5 flex-shrink-0" />
            <p className="leading-relaxed">
              Active persona verification. Switch profile to simulate real custom journeys.
            </p>
          </div>

          {/* User Profile Card with Click-to-Switch */}
          <button
            onClick={() => setIsModalOpen(true)}
            className="w-full flex items-center justify-between p-2 rounded-xl bg-navy-900/90 hover:bg-navy-700/90 border border-navy-700 transition-all text-left group"
            title="Click to login or switch person"
          >
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-brand-blue to-brand-gold flex items-center justify-center font-bold text-xs text-white shadow-sm flex-shrink-0">
                {getInitials(currentUser.name)}
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-white truncate group-hover:text-brand-gold transition-colors">
                  {currentUser.name}
                </p>
                <p className="text-[11px] text-gray-400 truncate">
                  {currentUser.email}
                </p>
              </div>
            </div>
            <div className="text-[10px] text-brand-gold bg-brand-gold/10 px-1.5 py-0.5 rounded border border-brand-gold/30 flex-shrink-0">
              Switch
            </div>
          </button>
        </div>
      </aside>

      {/* Login / Switch Person Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-gray-100 text-navy-900 relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-navy-900">Switch or Login Persona</h3>
                <p className="text-xs text-gray-500">Sign in with your name & email to begin a new personalized journey</p>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
                {error}
              </div>
            )}

            <form onSubmit={handleLoginOrSwitch} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Full Name / Beneficiary Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Priya Sharma, Vikram Patel"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue focus:border-transparent text-navy-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. priya.sharma@gmail.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-blue focus:border-transparent text-navy-900"
                />
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="submit"
                  className="w-full py-2.5 bg-brand-blue hover:bg-blue-600 text-white font-semibold text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                >
                  <UserCheck className="w-4 h-4" /> Start as This Person
                </button>

                <button
                  type="button"
                  onClick={handleResetToDemo}
                  className="w-full py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium text-xs rounded-xl transition-all"
                >
                  Reset to Default Demo Persona (Rohan Sharma)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
