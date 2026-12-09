import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CheckCircle2,
  GitMerge,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { api } from '../api/client';
import {
  CATEGORY_MAP,
  MAINTENANCE_TEAMS,
  STATUS_CONFIG,
} from '../constants/categories';
import PriorityBadge from '../components/PriorityBadge';

const PIE_COLORS = ['#94a3b8', '#38bdf8', '#f59e0b', '#10b981', '#14b8a6', '#f43f5e'];

export default function AdminDashboard({ onSelectIncident, onDataChanged, refreshKey }) {
  const [analytics, setAnalytics] = useState(null);
  const [queue, setQueue] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [editingId, setEditingId] = useState(null);
  const [draftStatus, setDraftStatus] = useState('in_progress');
  const [draftTeam, setDraftTeam] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAdminData = async () => {
    const [ov, q] = await Promise.all([
      api.getAnalyticsOverview(),
      api.getAdminQueue(statusFilter),
    ]);
    setAnalytics(ov);
    setQueue(q);
  };

  useEffect(() => {
    loadAdminData();
  }, [statusFilter, refreshKey]);

  const startEdit = (inc) => {
    setEditingId(inc.id);
    setDraftStatus(inc.status);
    setDraftTeam(inc.assigned_team || '');
    setDraftNote('');
  };

  const handleSave = async (incidentId) => {
    setSaving(true);
    try {
      await api.adminUpdateIncident(incidentId, {
        status: draftStatus,
        assigned_team: draftTeam || null,
        note: draftNote,
        actor: 'Municipal Admin',
      });
      setEditingId(null);
      await loadAdminData();
      if (onDataChanged) onDataChanged();
    } finally {
      setSaving(false);
    }
  };

  const handleRecalculate = async () => {
    await api.recalculatePriorities();
    await loadAdminData();
    if (onDataChanged) onDataChanged();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Municipal Administrator Dashboard</h1>
          <p className="text-sm text-slate-400">
            Prioritize critical infrastructure failures, dispatch teams, and monitor resolution metrics.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRecalculate}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" />
          Recalculate Dynamic Priorities
        </button>
      </div>

      {/* KPI Strip */}
      {analytics && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Duplicate Reports Consolidated</span>
              <GitMerge className="h-4 w-4 text-indigo-400" />
            </div>
            <p className="mt-2 text-3xl font-bold text-white">
              {analytics.duplicate_reports_merged}
            </p>
            <p className="mt-1 text-xs text-indigo-300">
              {analytics.duplicate_reduction_pct}% reduction in ticket noise
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Open Actionable Queue</span>
              <ShieldAlert className="h-4 w-4 text-amber-400" />
            </div>
            <p className="mt-2 text-3xl font-bold text-white">{analytics.open_incidents}</p>
            <p className="mt-1 text-xs text-slate-400">
              Across {analytics.total_incidents} consolidated incidents
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Avg Priority Score</span>
              <Wrench className="h-4 w-4 text-cyan-400" />
            </div>
            <p className="mt-2 text-3xl font-bold text-white">{analytics.avg_priority_score}</p>
            <p className="mt-1 text-xs text-slate-400">Weighted by severity, frequency &amp; age</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Community Confirmed Fixes</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-3xl font-bold text-white">
              {analytics.verified_resolved_incidents}
            </p>
            <p className="mt-1 text-xs text-emerald-300">
              +{analytics.resolved_incidents} awaiting citizen confirmation
            </p>
          </div>
        </div>
      )}

      {/* Recharts Analytics */}
      {analytics && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h2 className="text-sm font-bold text-white">
              Consolidated Incidents vs. Citizen Reports by Category
            </h2>
            <p className="text-xs text-slate-400">
              Shows how multiple citizen reports collapse into actionable incidents
            </p>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.by_category}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="reports" name="Citizen Reports" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="incidents" name="Unique Incidents" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h2 className="text-sm font-bold text-white">Resolution Lifecycle Breakdown</h2>
            <p className="text-xs text-slate-400">
              Distribution across reported, active, resolved, and verified statuses
            </p>
            <div className="mt-4 grid items-center gap-4 sm:grid-cols-2">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.by_status}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {analytics.by_status.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '12px',
                        color: '#f8fafc',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {analytics.by_status.map((item, idx) => (
                  <div key={item.status} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-slate-300">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span>{item.label}</span>
                    </div>
                    <span className="font-mono font-semibold text-white">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Prioritized Incident Queue */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-base font-bold text-white">Priority Dispatch Queue</h2>
            <p className="text-xs text-slate-400">
              Open incidents ranked first by calculated priority score
            </p>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
              <option key={key} value={key}>
                {cfg.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 space-y-3">
          {queue.map((inc) => {
            const cat = CATEGORY_MAP[inc.category] || { label: inc.category };
            const st = STATUS_CONFIG[inc.status] || STATUS_CONFIG.reported;
            const isEditing = editingId === inc.id;

            return (
              <div
                key={inc.id}
                className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectIncident(inc.id)}
                        className="font-mono text-xs font-bold text-cyan-300 hover:underline"
                      >
                        {inc.code}
                      </button>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${st.badge}`}>
                        {st.label}
                      </span>
                      <span className="text-xs text-slate-400">
                        {cat.label} • {inc.ward}
                      </span>
                      <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                        {inc.report_count} reports
                      </span>
                    </div>
                    <h3
                      onClick={() => onSelectIncident(inc.id)}
                      className="mt-1.5 cursor-pointer text-sm font-semibold text-white hover:text-cyan-300"
                    >
                      {inc.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {inc.address_label} • Assigned:{' '}
                      <span className="text-slate-200">{inc.assigned_team || 'Unassigned'}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <PriorityBadge score={inc.priority_score} />
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId(null) : startEdit(inc))}
                      className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      {isEditing ? 'Close' : 'Manage'}
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="mt-4 grid gap-3 border-t border-slate-800 pt-4 sm:grid-cols-4">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400">
                        Status
                      </label>
                      <select
                        value={draftStatus}
                        onChange={(e) => setDraftStatus(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      >
                        {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                          <option key={key} value={key}>
                            {cfg.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-400">
                        Maintenance Team
                      </label>
                      <select
                        value={draftTeam}
                        onChange={(e) => setDraftTeam(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                      >
                        <option value="">Unassigned</option>
                        {MAINTENANCE_TEAMS.map((team) => (
                          <option key={team} value={team}>
                            {team}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-400">
                        Action / Resolution Note
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          type="text"
                          value={draftNote}
                          onChange={(e) => setDraftNote(e.target.value)}
                          placeholder="Dispatch details or resolution summary..."
                          className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                        />
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleSave(inc.id)}
                          className="shrink-0 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                        >
                          {saving ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
