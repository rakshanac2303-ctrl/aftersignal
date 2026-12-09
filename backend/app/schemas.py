from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


IssueCategory = Literal[
    "pothole",
    "road_damage",
    "streetlight",
    "water_leak",
    "garbage",
    "drainage",
    "other",
]
SeverityLevel = Literal["low", "medium", "high", "critical"]
IncidentStatus = Literal[
    "reported",
    "verified",
    "in_progress",
    "resolved",
    "verified_resolved",
    "reopened",
]


class PriorityBreakdown(BaseModel):
    severity_points: float
    frequency_points: float
    duration_points: float
    reopen_bonus: float
    total: float
    tier: str
    days_unresolved: float


class ReportRead(BaseModel):
    id: int
    incident_id: int
    reporter_name: str
    title: str
    description: str
    category: str
    severity: str
    latitude: float
    longitude: float
    address_label: str
    image_url: str | None
    was_merged: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class IncidentUpdateRead(BaseModel):
    id: int
    actor: str
    event_type: str
    status_to: str | None
    note: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ConfirmationRead(BaseModel):
    id: int
    citizen_name: str
    confirmed: bool
    comment: str
    created_at: datetime

    model_config = {"from_attributes": True}


class IncidentSummary(BaseModel):
    id: int
    code: str
    title: str
    description: str
    category: str
    severity: str
    status: str
    latitude: float
    longitude: float
    address_label: str
    ward: str
    report_count: int
    priority_score: float
    priority_tier: str
    priority_breakdown: PriorityBreakdown
    assigned_team: str | None
    resolution_note: str | None
    confirmations_yes: int
    confirmations_no: int
    primary_image_url: str | None = None
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None


class IncidentDetail(IncidentSummary):
    reports: list[ReportRead]
    updates: list[IncidentUpdateRead]
    confirmations: list[ConfirmationRead]


class ReportCreatePayload(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    description: str = Field(..., min_length=5, max_length=2000)
    category: IssueCategory
    severity: SeverityLevel = "medium"
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    address_label: str = Field(default="", max_length=200)
    ward: str = Field(default="Central Ward", max_length=80)
    reporter_name: str = Field(default="Concerned Citizen", max_length=100)
    reporter_contact: str = Field(default="", max_length=120)
    force_new: bool = False


class ReportSubmissionResult(BaseModel):
    report: ReportRead
    incident: IncidentSummary
    duplicate_merged: bool
    distance_meters: float | None = None
    message: str


class NearbyCandidate(BaseModel):
    incident_id: int
    code: str
    title: str
    category: str
    status: str
    severity: str
    report_count: int
    priority_score: float
    address_label: str
    distance_meters: float


class ConfirmationCreate(BaseModel):
    citizen_name: str = Field(default="Local Resident", min_length=1, max_length=100)
    confirmed: bool
    comment: str = Field(default="", max_length=500)


class AdminIncidentUpdate(BaseModel):
    status: IncidentStatus | None = None
    assigned_team: str | None = Field(default=None, max_length=100)
    severity: SeverityLevel | None = None
    note: str = Field(default="", max_length=1000)
    actor: str = Field(default="Municipal Admin", max_length=80)


class HeatmapPoint(BaseModel):
    id: int
    code: str
    title: str
    category: str
    status: str
    latitude: float
    longitude: float
    priority_score: float
    report_count: int
    intensity: float
    address_label: str


class AnalyticsOverview(BaseModel):
    total_reports: int
    total_incidents: int
    duplicate_reports_merged: int
    duplicate_reduction_pct: float
    open_incidents: int
    resolved_incidents: int
    verified_resolved_incidents: int
    avg_priority_score: float
    by_category: list[dict]
    by_status: list[dict]
    by_priority_tier: list[dict]
    top_wards: list[dict]
