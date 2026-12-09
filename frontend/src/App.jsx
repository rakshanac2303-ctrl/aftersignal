import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api/client';
import IncidentDrawer from './components/IncidentDrawer';
import Navbar from './components/Navbar';
import ReportModal from './components/ReportModal';
import AdminDashboard from './pages/AdminDashboard';
import CitizenPortal from './pages/CitizenPortal';
import HeatmapView from './pages/HeatmapView';

export default function App() {
  const [activeTab, setActiveTab] = useState('citizen');
  const [incidents, setIncidents] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [heatmapPoints, setHeatmapPoints] = useState([]);
  const [filters, setFilters] = useState({
    search: '',
    category: 'all',
    status: 'all',
    sort: 'priority',
  });
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [backendError, setBackendError] = useState('');

  const refreshAll = useCallback(async () => {
    try {
      setBackendError('');
      const [incList, ov, heat] = await Promise.all([
        api.listIncidents(filters),
        api.getAnalyticsOverview(),
        api.getHeatmap(),
      ]);
      setIncidents(incList);
      setAnalytics(ov);
      setHeatmapPoints(heat);
    } catch (err) {
      setBackendError(
        err.message || 'Unable to connect to AfterSignal API on http://127.0.0.1:8000'
      );
    }
  }, [filters]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll, refreshKey]);

  const triggerRefresh = () => {
    setRefreshKey((k) => k + 1);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenReport={() => setReportModalOpen(true)}
        openCount={analytics?.open_incidents}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {backendError && (
          <div className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
            <strong>Backend Connection Issue:</strong> {backendError}. Make sure the FastAPI
            server is running on port 8000.
          </div>
        )}

        {activeTab === 'citizen' && (
          <CitizenPortal
            incidents={incidents}
            analytics={analytics}
            filters={filters}
            setFilters={setFilters}
            onSelectIncident={setSelectedIncidentId}
            onOpenReport={() => setReportModalOpen(true)}
            onGoToHeatmap={() => setActiveTab('heatmap')}
          />
        )}

        {activeTab === 'heatmap' && (
          <HeatmapView
            onSelectIncident={setSelectedIncidentId}
            refreshKey={refreshKey}
          />
        )}

        {activeTab === 'admin' && (
          <AdminDashboard
            onSelectIncident={setSelectedIncidentId}
            onDataChanged={triggerRefresh}
            refreshKey={refreshKey}
          />
        )}
      </main>

      <ReportModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        onSubmitted={() => {
          triggerRefresh();
        }}
        existingPoints={heatmapPoints}
      />

      <IncidentDrawer
        incidentId={selectedIncidentId}
        onClose={() => setSelectedIncidentId(null)}
        onUpdated={() => {
          triggerRefresh();
        }}
      />
    </div>
  );
}
