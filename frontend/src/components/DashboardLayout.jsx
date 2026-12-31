import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function DashboardLayout({ title, subtitle, tabs, activeTab, onTabChange, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col lg:flex-row">
      <aside className="w-full lg:w-64 bg-[#141414] text-white flex flex-col shrink-0">
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#FF5A1F] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="font-extrabold text-sm leading-none">ZestCraft</p>
              <p className="text-[11px] text-neutral-400 mt-0.5 uppercase tracking-wider">{title}</p>
            </div>
          </Link>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible flex-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                aria-pressed={active}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#FF5A1F] text-white shadow-lg shadow-[#FF5A1F]/25'
                    : 'text-neutral-400 hover:text-white hover:bg-neutral-800/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-neutral-800 hidden lg:block space-y-2">
          <div className="text-xs text-neutral-400 px-2">
            Signed in as <span className="text-white font-semibold">{user?.username}</span>
          </div>
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-neutral-300 hover:bg-neutral-800 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Storefront
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-red-400 hover:bg-red-950/50 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-neutral-800 px-4 py-3 lg:hidden">
          <span className="min-w-0 truncate text-xs text-neutral-300">
            Signed in as <span className="font-semibold text-white">{user?.username}</span>
          </span>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-950/50"
          >
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-extrabold text-[#141414]">{title}</h1>
              {subtitle && <p className="text-sm text-neutral-500 mt-0.5">{subtitle}</p>}
            </div>
            <Link
              to="/"
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl bg-white border border-neutral-200"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Storefront
            </Link>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
