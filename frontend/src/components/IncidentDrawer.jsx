import React, { useEffect, useState } from 'react';
import {
  Clock,
  Layers,
  Loader2,
  MapPin,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { CATEGORY_MAP, STATUS_CONFIG } from '../constants/categories';
import PriorityBadge from './PriorityBadge';

function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function IncidentDrawer({ incidentId, onClose, onUpdated }) {
  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(false);
  const [citizenName, setCitizenName] = useState('');
  const [comment, setComment] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  useEffect(() => {
    if (!incidentId) return;
    let cancelled = false;
    setLoading(true);
    setConfirmError('');
    api
      .getIncident(incidentId)
      .then((data) => {
        if (!cancelled) setIncident(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [incidentId]);

  if (!incidentId) return null;

  const handleConfirm = async (confirmed) => {
    setConfirming(true);
    setConfirmError('');
    try {
      const updated = await api.confirmIncident(incidentId, {
        citizen_name: citizenName || 'Local Resident',
        confirmed,
        comment,
      });
      setIncident(updated);
      setComment('');
      if (onUpdated) onUpdated(updated);
    } catch (err) {
      setConfirmError(err.message || 'Unable to submit confirmation.');
    } finally {
      setConfirming(false);
    }
  };

  const category = incident ? CATEGORY_MAP[incident.category] || { label: incident.category } : null;
  const statusInfo = incident ? STATUS_CONFIG[incident.status] || STATUS_CONFIG.reported : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm">
      <div className="relative h-full w-full max-w-2xl overflow-y-auto border-l border-slate-800 bg-slate-900 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-900/95 px-6 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-slate-800 px-2.5 py-1 font-mono text-xs font-bold text-cyan-300">
              {incident?.code || 'Loading...'}
            </span>
            {statusInfo && (
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusInfo.badge}`}>
                {statusInfo.label}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading || !incident ? (
          <div className="flex h-64 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
          </div>
        ) : (
          <div className="space-y-6 p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  {category.label} • {incident.ward}
                </span>
                <PriorityBadge score={incident.priority_score} />
              </div>
              <h2 className="mt-2 text-xl font-bold text-white">{incident.title}</h2>
              <p className="mt-2 text-sm text-slate-300">{incident.description}</p>

              <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-slate-200">
                  <MapPin className="h-4 w-4 text-cyan-400" />
                  {incident.address_label} ({incident.latitude.toFixed(4)}, {incident.longitude.toFixed(4)})
                </span>
                <span className="inline-flex items-center gap-1.5 text-indigo-300">
                  <Layers className="h-4 w-4" />
                  {incident.report_count} consolidated citizen report(s)
                </span>
                {incident.assigned_team && (
                  <span className="inline-flex items-center gap-1.5 text-amber-300">
                    <Users className="h-4 w-4" />
                    {incident.assigned_team}
                  </span>
                )}
              </div>
            </div>

            {/* Priority Score Breakdown */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Intelligent Priority Breakdown
                </h3>
                <span className="font-mono text-sm font-bold text-white">
                  {incident.priority_breakdown.total} / 100
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-900 p-2.5">
                  <p className="text-[11px] text-slate-400">Severity ({incident.severity})</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-amber-300">
                    +{incident.priority_breakdown.severity_points}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-900 p-2.5">
                  <p className="text-[11px] text-slate-400">Community Reports</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-indigo-300">
                    +{incident.priority_breakdown.frequency_points}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-900 p-2.5">
                  <p className="text-[11px] text-slate-400">
                    Duration ({incident.priority_breakdown.days_unresolved}d)
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-cyan-300">
                    +{incident.priority_breakdown.duration_points}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-900 p-2.5">
                  <p className="text-[11px] text-slate-400">Reopen Escalation</p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-rose-300">
                    +{incident.priority_breakdown.reopen_bonus}
                  </p>
                </div>
              </div>
            </div>

            {/* Community Confirmation Panel */}
            {['resolved', 'verified_resolved', 'reopened'].includes(incident.status) && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-white">
                      Community Resolution Verification
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-emerald-300">
                    {incident.confirmations_yes} verified • {incident.confirmations_no} disputed
                  </span>
                </div>

                {incident.resolution_note && (
                  <p className="mt-2 rounded-xl bg-slate-950/60 p-3 text-xs text-slate-300">
                    <strong className="text-emerald-300">Authority Note:</strong>{' '}
                    {incident.resolution_note}
                  </p>
                )}

                <div className="mt-3 space-y-2.5">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={citizenName}
                      onChange={(e) => setCitizenName(e.target.value)}
                      placeholder="Your name (optional)"
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Observation (e.g., Road patched cleanly)"
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  {confirmError && <p className="text-xs text-rose-300">{confirmError}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={confirming}
                      onClick={() => handleConfirm(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      Yes, Problem is Fixed
                    </button>
                    <button
                      type="button"
                      disabled={confirming}
                      onClick={() => handleConfirm(false)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-60"
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      Still Unresolved (Reopen)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Resolution Timeline */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Resolution Tracking Timeline
              </h3>
              <div className="mt-3 space-y-3 border-l-2 border-slate-800 pl-4">
                {incident.updates.map((upd) => (
                  <div key={upd.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-slate-900 bg-cyan-400" />
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">{upd.actor}</span>
                      <span className="text-slate-500">{formatDate(upd.created_at)}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{upd.note}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Consolidated Citizen Reports */}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Consolidated Citizen Reports ({incident.reports.length})
              </h3>
              <div className="mt-3 space-y-3">
                {incident.reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{rep.reporter_name}</span>
                        {rep.was_merged && (
                          <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-300">
                            Merged Duplicate
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="h-3 w-3" />
                        {formatDate(rep.created_at)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-slate-200">{rep.title}</p>
                    <p className="mt-1 text-xs text-slate-400">{rep.description}</p>
                    {rep.image_url && (
                      <img
                        src={rep.image_url}
                        alt={rep.title}
                        className="mt-3 max-h-48 w-full rounded-xl border border-slate-800 object-cover"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
