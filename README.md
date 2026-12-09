# AfterSignal — Intelligent Civic Issue Detection and Resolution Platform

**Report Once. Track Until Resolved.**

AfterSignal transforms individual citizen complaints into consolidated, location-aware civic infrastructure intelligence using proximity duplicate detection, dynamic priority scoring, interactive OpenStreetMap heatmaps, and community resolution verification.

## Technology Stack

- **Frontend:** React.js, Vite, Tailwind CSS, Leaflet, OpenStreetMap, Recharts, Lucide React
- **Backend:** Python FastAPI, SQLAlchemy 2.0, Pydantic v2
- **Database:** PostgreSQL-ready (`DATABASE_URL`) with automatic local SQLite fallback (`backend/aftersignal.db`)

## Key Features Implemented

1. **Smart Issue Reporting:** Submit civic issues with category, severity, photo upload, GPS/map pin selection, and ward/address metadata.
2. **Duplicate Issue Detection:** Live 120m Haversine proximity + category matching warns citizens before submitting and automatically consolidates duplicate reports into a single shared incident.
3. **Intelligent Priority Scoring:** Explainable 0–100 priority score combining severity weight, community report frequency, unresolved duration, and reopen escalation.
4. **Interactive Civic Heatmap:** Custom Leaflet + OpenStreetMap thermal heatmap and priority markers with category/status filters and ranked hotspot sidebar.
5. **Resolution Tracking:** Chronological `IncidentUpdate` timeline tracking creation, merged duplicates, team assignments, and resolution notes.
6. **Administrator Dashboard:** Recharts analytics (category report consolidation & lifecycle breakdown) and a priority-ranked dispatch queue for team assignment and status updates.
7. **Community Confirmation:** Citizens verify whether resolved issues are genuinely fixed (`resolved` → `verified_resolved`) or dispute incomplete repairs (`reopened`).

## Running Locally (Zero DB Setup)

### 1. Start the FastAPI Backend

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

The backend initializes tables and seeds sample civic incidents automatically on startup using SQLite (`backend/aftersignal.db`). To use PostgreSQL instead, copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`.

### 2. Start the Vite Frontend

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api` and `/uploads` requests directly to `http://127.0.0.1:8000`.

### 3. Run Backend Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
