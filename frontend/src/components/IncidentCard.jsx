import React from 'react';
import {
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { CATEGORY_MAP, STATUS_CONFIG } from '../constants/categories';
import PriorityBadge from './PriorityBadge';

function timeAgo(dateStr) {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function IncidentCard({ incident, onSelect }) {
  const category = CATEGORY_MAP[incident.category] || {
    label: incident.category,
    color: '#94a3b8',
  };
  const statusInfo = STATUS_CONFIG[incident.status] || STATUS_CONFIG.reported;

  return (
    <article
      onClick={() => onSelect(incident.id)}
      className="group cursor-pointer rounded-2xl border border-slate-800 bg-slate-900/75 p-5 transition hover:border-cyan-500/40 hover:bg-slate-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs font-semibold text-cyan-300">
            {incident.code}
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-slate-800/70 px-2.5 py-0.5 text-xs font-medium text-slate-200"
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: category.color }}
            />
            {category.label}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusInfo.badge}`}
          >
            {statusInfo.label}
          </span>
        </div>

        <PriorityBadge score={incident.priority_score} />
      </div>

      <div className="mt-3 flex gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-white transition group-hover:text-cyan-300">
            {incident.title}
          </h3>
          <p className="mt-1 line-clamp-2 text-sm text-slate-400">
            {incident.description}
          </p>
        </div>
        {incident.primary_image_url && (
          <img
            src={incident.primary_image_url}
            alt={incident.title}
            className="hidden h-20 w-28 shrink-0 rounded-xl border border-slate-800 object-cover sm:block"
          />
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-cyan-400" />
            {incident.address_label}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-indigo-500/10 px-2 py-0.5 font-medium text-indigo-300">
            <Layers className="h-3.5 w-3.5" />
            {incident.report_count}{' '}
            {incident.report_count === 1 ? 'report' : 'consolidated reports'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {timeAgo(incident.created_at)}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {incident.assigned_team && (
            <span className="inline-flex items-center gap-1 text-amber-300">
              <Users className="h-3.5 w-3.5" />
              {incident.assigned_team}
            </span>
          )}
          {incident.status === 'resolved' && (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirm fix ({incident.confirmations_yes}/2)
            </span>
          )}
          {incident.status === 'verified_resolved' && (
            <span className="inline-flex items-center gap-1 font-medium text-teal-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Community Verified
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
