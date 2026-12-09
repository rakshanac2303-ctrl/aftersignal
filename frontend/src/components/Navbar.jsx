import React from 'react';
import { Activity, Flame, LayoutDashboard, PlusCircle, Radio } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, onOpenReport, openCount }) {
  const tabs = [
    { id: 'citizen', label: 'Citizen Portal', icon: Activity },
    { id: 'heatmap', label: 'Civic Heatmap', icon: Flame },
    { id: 'admin', label: 'Admin Dashboard', icon: LayoutDashboard },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => setActiveTab('citizen')}
          className="flex items-center gap-3 text-left"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-emerald-500 text-slate-950 shadow-lg shadow-cyan-500/20">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-white">AfterSignal</span>
              <span className="hidden rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-300 sm:inline-block">
                Civic Intelligence
              </span>
            </div>
            <p className="text-xs text-slate-400">Report Once. Track Until Resolved.</p>
          </div>
        </button>

        <nav className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-cyan-400' : ''}`} />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {typeof openCount === 'number' && (
            <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 lg:flex">
              <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
              <span>{openCount} active incidents</span>
            </div>
          )}
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:brightness-110 active:scale-[0.99]"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Report Issue</span>
          </button>
        </div>
      </div>
    </header>
  );
}
