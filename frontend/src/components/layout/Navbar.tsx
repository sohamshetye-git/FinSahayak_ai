import React from 'react';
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
  ChevronRight
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const location = useLocation();

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'AI Copilot', path: '/copilot', icon: Bot },
    { label: 'Evidence Matcher', path: '/evidence-matcher', icon: ShieldCheck },
    { label: 'Simulator', path: '/simulator', icon: Calculator },
    { label: 'Documents', path: '/documents', icon: FolderLock },
    { label: 'Action Studio', path: '/artifacts', icon: FileText },
  ];

  return (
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

      {/* Safety Notice & User */}
      <div className="p-4 border-t border-navy-700">
        <div className="bg-navy-900/80 rounded-xl p-3 border border-navy-700/60 mb-4 text-xs text-gray-300 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-brand-gold mt-0.5 flex-shrink-0" />
          <p className="leading-relaxed">
            Guidance & deterministic estimates only. No automatic borrowing liability.
          </p>
        </div>

        <div className="flex items-center gap-3 px-2 py-1">
          <div className="w-9 h-9 rounded-full bg-navy-700 border border-brand-gold/40 flex items-center justify-center font-bold text-sm text-brand-gold">
            RS
          </div>
          <div className="text-left overflow-hidden">
            <p className="text-xs font-semibold text-white truncate">Rohan Sharma</p>
            <p className="text-[11px] text-gray-400 truncate">demo@finsahayak.in</p>
          </div>
        </div>
      </div>
    </aside>
  );
};
