export const ISSUE_CATEGORIES = [
  { value: 'pothole', label: 'Potholes', color: '#f97316' },
  { value: 'road_damage', label: 'Road Damage', color: '#eab308' },
  { value: 'streetlight', label: 'Streetlights', color: '#38bdf8' },
  { value: 'water_leak', label: 'Water Leaks', color: '#06b6d4' },
  { value: 'garbage', label: 'Garbage Overflow', color: '#a855f7' },
  { value: 'drainage', label: 'Drainage Blockage', color: '#3b82f6' },
  { value: 'other', label: 'Other Civic', color: '#94a3b8' },
];

export const CATEGORY_MAP = Object.fromEntries(
  ISSUE_CATEGORIES.map((c) => [c.value, c])
);

export const SEVERITY_OPTIONS = [
  { value: 'low', label: 'Low', desc: 'Minor inconvenience' },
  { value: 'medium', label: 'Medium', desc: 'Moderate disruption' },
  { value: 'high', label: 'High', desc: 'Safety or traffic hazard' },
  { value: 'critical', label: 'Critical', desc: 'Immediate public danger' },
];

export const STATUS_CONFIG = {
  reported: {
    label: 'Reported',
    badge: 'bg-slate-800 text-slate-200 border-slate-700',
    dot: '#94a3b8',
  },
  verified: {
    label: 'Verified',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    dot: '#38bdf8',
  },
  in_progress: {
    label: 'In Progress',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    dot: '#f59e0b',
  },
  resolved: {
    label: 'Resolved (Awaiting Verification)',
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    dot: '#10b981',
  },
  verified_resolved: {
    label: 'Community Verified',
    badge: 'bg-teal-500/20 text-teal-200 border-teal-400/40',
    dot: '#14b8a6',
  },
  reopened: {
    label: 'Reopened',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    dot: '#f43f5e',
  },
};

export const MAINTENANCE_TEAMS = [
  'Road Crew Alpha',
  'Road Crew Beta',
  'Electrical Unit 1',
  'Electrical Unit 2',
  'Water & Drainage Squad',
  'Sanitation Team East',
  'Rapid Civic Response',
];

export function getPriorityColors(score) {
  if (score >= 75) {
    return {
      tier: 'Critical',
      bg: 'bg-rose-500/15',
      text: 'text-rose-300',
      border: 'border-rose-500/40',
      hex: '#f43f5e',
    };
  }
  if (score >= 55) {
    return {
      tier: 'High',
      bg: 'bg-orange-500/15',
      text: 'text-orange-300',
      border: 'border-orange-500/40',
      hex: '#f97316',
    };
  }
  if (score >= 35) {
    return {
      tier: 'Medium',
      bg: 'bg-amber-500/15',
      text: 'text-amber-300',
      border: 'border-amber-500/40',
      hex: '#eab308',
    };
  }
  return {
    tier: 'Low',
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-300',
    border: 'border-emerald-500/40',
    hex: '#10b981',
  };
}
