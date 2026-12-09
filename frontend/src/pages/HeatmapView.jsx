import React, { useEffect, useState } from 'react';
import { Eye, Flame, Layers, MapPin } from 'lucide-react';
import { api } from '../api/client';
import { ISSUE_CATEGORIES } from '../constants/categories';
import CivicMap from '../components/CivicMap';
import PriorityBadge from '../components/PriorityBadge';

export default function HeatmapView({ onSelectIncident, refreshKey }) {
  const [points, setPoints] = useState([]);
  const [category, setCategory] = useState('all');
  const [includeResolved, setIncludeResolved] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);

  useEffect(() => {
    api
      .getHeatmap({ category, include_resolved: includeResolved })
      .then(setPoints)
      .catch(() => setPoints([]));
  }, [category, includeResolved, refreshKey]);

  const sortedHotspots = [...points].sort((a, b) => b.priority_score - a.priority_score);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold text-white">
            <Flame className="h-5 w-5 text-orange-400" />
            Interactive Civic Problem Heatmap
          </h1>
          <p className="text-xs text-slate-400">
            Visualizes recurring infrastructure hotspots weighted by priority score and report density.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
          >
            <option value="all">All Categories</option>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ${
              showHeatmap
                ? 'border-orange-500/40 bg-orange-500/15 text-orange-200'
                : 'border-slate-700 bg-slate-950 text-slate-400'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Heat Layer
          </button>

          <button
            type="button"
            onClick={() => setShowMarkers((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium ${
              showMarkers
                ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                : 'border-slate-700 bg-slate-950 text-slate-400'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            Incident Pins
          </button>

          <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={includeResolved}
              onChange={(e) => setIncludeResolved(e.target.checked)}
              className="rounded border-slate-600 bg-slate-900"
            />
            Show resolved
          </label>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <CivicMap
            points={points}
            heightClass="h-[580px]"
            showHeatmap={showHeatmap}
            showMarkers={showMarkers}
            onSelectIncident={onSelectIncident}
          />
        </div>

        <aside className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white">Priority Hotspots ({sortedHotspots.length})</h2>
            <span className="text-[11px] text-slate-400">Ranked by urgency</span>
          </div>

          <div className="mt-3 max-h-[510px] space-y-2.5 overflow-y-auto pr-1">
            {sortedHotspots.map((pt) => (
              <button
                key={pt.id}
                type="button"
                onClick={() => onSelectIncident(pt.id)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left transition hover:border-cyan-500/40 hover:bg-slate-950"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-cyan-300">{pt.code}</span>
                  <PriorityBadge score={pt.priority_score} size="sm" />
                </div>
                <p className="mt-1.5 text-sm font-medium text-white line-clamp-1">{pt.title}</p>
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
                  <span className="truncate">{pt.address_label}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-indigo-300">
                    <Layers className="h-3 w-3" />
                    {pt.report_count}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
