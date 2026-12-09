const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  health: () => request('/health'),

  listIncidents: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') {
        qs.set(k, String(v));
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/incidents${suffix}`);
  },

  getIncident: (id) => request(`/incidents/${id}`),

  getHeatmap: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') {
        qs.set(k, String(v));
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/incidents/heatmap${suffix}`);
  },

  checkNearbyDuplicates: ({ lat, lng, category, radius_meters = 150 }) => {
    const qs = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      radius_meters: String(radius_meters),
    });
    if (category) qs.set('category', category);
    return request(`/reports/nearby-check?${qs.toString()}`);
  },

  submitReportForm: (formData) =>
    request('/reports', {
      method: 'POST',
      body: formData,
    }),

  confirmIncident: (id, payload) =>
    request(`/incidents/${id}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getAnalyticsOverview: () => request('/analytics/overview'),

  getAdminQueue: (status = 'all') => {
    const suffix = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return request(`/admin/queue${suffix}`, {
      headers: { 'X-Admin-Passcode': 'aftersignal-admin' },
    });
  },

  adminUpdateIncident: (id, payload) =>
    request(`/admin/incidents/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Passcode': 'aftersignal-admin',
      },
      body: JSON.stringify(payload),
    }),

  recalculatePriorities: () =>
    request('/admin/recalculate-priorities', {
      method: 'POST',
      headers: { 'X-Admin-Passcode': 'aftersignal-admin' },
    }),
};
