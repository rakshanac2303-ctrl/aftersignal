import React from 'react';
import {
  CheckCircle2,
  GitMerge,
  PlusCircle,
  Search,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { ISSUE_CATEGORIES, STATUS_CONFIG } from '../constants/categories';
import IncidentCard from '../components/IncidentCard';

export default function CitizenPortal({
  incidents,
  analytics,
  filters,
  setFilters,
  onSelectIncident,
  onOpenReport,
  onGoToHeatmap,
}) {
  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/40 p-6 sm:p-8">
        <div className="grid items-center gap-8 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
              Location-Aware Civic Infrastructure Intelligence
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Report Once. Track Until Resolved.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
              AfterSignal transforms fragmented citizen complaints into consolidated, priority-ranked
              civic incidents. Nearby duplicate reports automatically merge to amplify urgency, while
              citizens verify when repairs are genuinely complete.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onOpenReport}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 hover:brightness-110"
              >
                <PlusCircle className="h-4 w-4" />
                Report Infrastructure Issue
              </button>
              <button
                type="button"
                onClick={onGoToHeatmap}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Explore Civic Heatmap
              </button>
            </div>
          </div>

          {analytics && (
            <div className="grid grid-cols-2 gap-3 lg:col-span-2">
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Duplicate Reduction</span>
                  <GitMerge className="h-4 w-4 text-indigo-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-white">
                  {analytics.duplicate_reduction_pct}%
                </p>
                <p className="mt-1 text-[11px] text-indigo-300">
                  {analytics.duplicate_reports_merged} of {analytics.total_reports} reports merged
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Active Incidents</span>
                  <ShieldAlert className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-white">{analytics.open_incidents}</p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Avg priority {analytics.avg_priority_score}/100
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Resolved / Verified</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-white">
                  {analytics.resolved_incidents + analytics.verified_resolved_incidents}
                </p>
                <p className="mt-1 text-[11px] text-emerald-300">
                  {analytics.verified_resolved_incidents} community confirmed
                </p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Consolidated Issues</span>
                  <TrendingUp className="h-4 w-4 text-cyan-400" />
                </div>
                <p className="mt-2 text-2xl font-bold text-white">{analytics.total_incidents}</p>
                <p className="mt-1 text-[11px] text-slate-400">Tracked across wards</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="grid gap-3 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Search by code (AS-1001), street, ward, or keyword..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <select
            value={filters.category}
            onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
          >
            <option value="all">All Categories</option>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
              <option key={key} value={key}>
                {cfg.label}
              </option>
            ))}
          </select>

          <select
            value={filters.sort}
            onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value }))}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
          >
            <option value="priority">Sort: Highest Priority</option>
            <option value="reports">Sort: Most Reports</option>
            <option value="recent">Sort: Most Recent</option>
          </select>
        </div>
      </section>

      {/* Consolidated Incidents Feed */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">
            Live Civic Incident Tracker ({incidents.length})
          </h2>
          <span className="text-xs text-slate-400">
            Click any incident to inspect merged reports, timeline &amp; confirm resolution
          </span>
        </div>

        {incidents.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-10 text-center text-sm text-slate-400">
            No incidents match your current filters.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {incidents.map((inc) => (
              <IncidentCard
                key={inc.id}
                incident={inc}
                onSelect={onSelectIncident}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
