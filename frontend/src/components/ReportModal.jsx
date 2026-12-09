import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  GitMerge,
  ImagePlus,
  Loader2,
  MapPin,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { ISSUE_CATEGORIES, SEVERITY_OPTIONS } from '../constants/categories';
import CivicMap from './CivicMap';

const DEFAULT_POS = { lat: 12.9716, lng: 77.6146 };

export default function ReportModal({ isOpen, onClose, onSubmitted, existingPoints = [] }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('pothole');
  const [severity, setSeverity] = useState('medium');
  const [position, setPosition] = useState(DEFAULT_POS);
  const [addressLabel, setAddressLabel] = useState('');
  const [ward, setWard] = useState('Central Ward');
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [forceNew, setForceNew] = useState(false);

  const [nearbyMatches, setNearbyMatches] = useState([]);
  const [checkingNearby, setCheckingNearby] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setCheckingNearby(true);
    api
      .checkNearbyDuplicates({
        lat: position.lat,
        lng: position.lng,
        category,
        radius_meters: 120,
      })
      .then((matches) => {
        if (!cancelled) setNearbyMatches(matches);
      })
      .catch(() => {
        if (!cancelled) setNearbyMatches([]);
      })
      .finally(() => {
        if (!cancelled) setCheckingNearby(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, position.lat, position.lng, category]);

  if (!isOpen) return null;

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => {
        setError('Unable to read GPS location. You can click on the map to pin the location.');
      }
    );
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    const url = URL.createObjectURL(file);
    setImagePreview(url);
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setCategory('pothole');
    setSeverity('medium');
    setAddressLabel('');
    setWard('Central Ward');
    setReporterName('');
    setReporterContact('');
    setImageFile(null);
    setImagePreview(null);
    setForceNew(false);
    setError('');
    setResult(null);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('category', category);
      formData.append('severity', severity);
      formData.append('latitude', String(position.lat));
      formData.append('longitude', String(position.lng));
      formData.append('address_label', addressLabel || `${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}`);
      formData.append('ward', ward);
      formData.append('reporter_name', reporterName || 'Concerned Citizen');
      formData.append('reporter_contact', reporterContact);
      formData.append('force_new', String(forceNew));
      if (imageFile) {
        formData.append('image', imageFile);
      }

      const submission = await api.submitReportForm(formData);
      setResult(submission);
      if (onSubmitted) {
        onSubmitted(submission);
      }
    } catch (err) {
      setError(err.message || 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-800 bg-slate-900/95 px-6 py-4 backdrop-blur-md">
          <div>
            <h2 className="text-lg font-bold text-white">Smart Civic Issue Report</h2>
            <p className="text-xs text-slate-400">
              AfterSignal checks nearby incidents within 120m to avoid duplicate complaints.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {result ? (
          <div className="p-8 text-center">
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
                result.duplicate_merged
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {result.duplicate_merged ? (
                <GitMerge className="h-8 w-8" />
              ) : (
                <CheckCircle2 className="h-8 w-8" />
              )}
            </div>
            <h3 className="mt-4 text-xl font-bold text-white">
              {result.duplicate_merged
                ? 'Report Consolidated Into Existing Incident'
                : 'New Civic Incident Created'}
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-sm text-slate-300">{result.message}</p>

            <div className="mx-auto mt-6 max-w-md rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-left">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-cyan-300">
                  {result.incident.code}
                </span>
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-semibold text-amber-300">
                  Priority {Math.round(result.incident.priority_score)}/100 ({result.incident.priority_tier})
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-white">{result.incident.title}</p>
              <p className="mt-1 text-xs text-slate-400">
                Total consolidated citizen reports: {result.incident.report_count}
              </p>
            </div>

            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
              >
                Report Another Issue
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl bg-cyan-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-6 p-6 lg:grid-cols-2">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Issue Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Deep pothole near Metro gate"
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  >
                    {ISSUE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Severity *
                  </label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  >
                    {SEVERITY_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label} — {s.desc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Description *
                </label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what happened, traffic/safety impact, and landmarks..."
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Street / Landmark
                  </label>
                  <input
                    type="text"
                    value={addressLabel}
                    onChange={(e) => setAddressLabel(e.target.value)}
                    placeholder="e.g., 100ft Road, 12th Main"
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Ward / Zone
                  </label>
                  <input
                    type="text"
                    value={ward}
                    onChange={(e) => setWard(e.target.value)}
                    placeholder="e.g., Indiranagar"
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="Concerned Citizen"
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Contact (Optional)
                  </label>
                  <input
                    type="text"
                    value={reporterContact}
                    onChange={(e) => setReporterContact(e.target.value)}
                    placeholder="Email or phone"
                    className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Photo Evidence (Optional)
                </label>
                <label className="mt-1.5 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-slate-300 hover:border-cyan-500/50">
                  <ImagePlus className="h-5 w-5 text-cyan-400" />
                  <span className="truncate">
                    {imageFile ? imageFile.name : 'Upload photo (JPG, PNG, WEBP up to 5MB)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {imagePreview && (
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="mt-2 h-28 w-full rounded-xl border border-slate-800 object-cover"
                  />
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                    Location Pin ({position.lat.toFixed(4)}, {position.lng.toFixed(4)})
                  </span>
                  <button
                    type="button"
                    onClick={handleUseGps}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-slate-700"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    Use My GPS
                  </button>
                </div>

                <CivicMap
                  points={existingPoints}
                  center={[position.lat, position.lng]}
                  zoom={14}
                  heightClass="h-64"
                  showHeatmap={false}
                  showMarkers={true}
                  pickerMode={true}
                  selectedPosition={position}
                  onPickPosition={setPosition}
                />

                <div className="mt-3 rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                      <GitMerge className="h-4 w-4 text-indigo-400" />
                      Nearby Duplicate Detection (120m)
                    </span>
                    {checkingNearby && <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />}
                  </div>

                  {nearbyMatches.length > 0 ? (
                    <div className="mt-2 space-y-2">
                      <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-2.5 text-xs text-indigo-200">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <AlertTriangle className="h-4 w-4 shrink-0 text-indigo-300" />
                          <span>
                            Found {nearbyMatches.length} matching{' '}
                            {nearbyMatches[0].category.replace('_', ' ')} incident nearby!
                          </span>
                        </div>
                        <p className="mt-1 text-indigo-200/80">
                          <strong className="font-mono">{nearbyMatches[0].code}</strong>:{' '}
                          {nearbyMatches[0].title} ({nearbyMatches[0].distance_meters}m away,{' '}
                          {nearbyMatches[0].report_count} reports). Your submission will automatically
                          consolidate into this incident and boost its priority score.
                        </p>
                      </div>
                      <label className="flex items-center gap-2 text-xs text-slate-400">
                        <input
                          type="checkbox"
                          checked={forceNew}
                          onChange={(e) => setForceNew(e.target.checked)}
                          className="rounded border-slate-600 bg-slate-900"
                        />
                        This is a separate issue — create a distinct incident instead
                      </label>
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-slate-400">
                      No duplicate incidents detected within 120m for this category. Submitting will
                      open a new tracked civic incident.
                    </p>
                  )}
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-6 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 hover:brightness-110 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {nearbyMatches.length > 0 && !forceNew
                    ? 'Consolidate & Boost Priority'
                    : 'Submit Civic Report'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
