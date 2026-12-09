from datetime import datetime, timezone

from ..models import Incident
from ..schemas import PriorityBreakdown


SEVERITY_WEIGHTS: dict[str, float] = {
    "low": 15.0,
    "medium": 30.0,
    "high": 50.0,
    "critical": 68.0,
}

SEVERITY_RANK: dict[str, int] = {
    "low": 1,
    "medium": 2,
    "high": 3,
    "critical": 4,
}


def ensure_utc(dt: datetime | None) -> datetime:
    if dt is None:
        return datetime.now(timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def priority_tier_from_score(score: float) -> str:
    if score >= 75.0:
        return "Critical"
    if score >= 55.0:
        return "High"
    if score >= 35.0:
        return "Medium"
    return "Low"


def calculate_priority_breakdown(
    incident: Incident, now: datetime | None = None
) -> PriorityBreakdown:
    """Calculate explainable 0-100 priority score from severity, frequency, and duration."""
    reference_time = ensure_utc(now)
    created = ensure_utc(incident.created_at)

    if incident.status in ("resolved", "verified_resolved") and incident.resolved_at:
        end_time = ensure_utc(incident.resolved_at)
    else:
        end_time = reference_time

    days_unresolved = max(0.0, (end_time - created).total_seconds() / 86400.0)

    severity_points = SEVERITY_WEIGHTS.get(incident.severity, 30.0)
    frequency_points = min(22.0, max(0, incident.report_count - 1) * 5.5)

    if incident.status == "verified_resolved":
        duration_points = 0.0
    else:
        duration_points = round(min(18.0, days_unresolved * 2.0), 1)

    reopen_bonus = 10.0 if (incident.status == "reopened" or (incident.confirmations_no > 0 and incident.status != "verified_resolved")) else 0.0

    total = round(
        min(100.0, severity_points + frequency_points + duration_points + reopen_bonus),
        1,
    )
    tier = priority_tier_from_score(total)

    return PriorityBreakdown(
        severity_points=round(severity_points, 1),
        frequency_points=round(frequency_points, 1),
        duration_points=round(duration_points, 1),
        reopen_bonus=round(reopen_bonus, 1),
        total=total,
        tier=tier,
        days_unresolved=round(days_unresolved, 1),
    )


def refresh_incident_priority(incident: Incident, now: datetime | None = None) -> PriorityBreakdown:
    breakdown = calculate_priority_breakdown(incident, now=now)
    incident.priority_score = breakdown.total
    return breakdown


def max_severity(sev_a: str, sev_b: str) -> str:
    return sev_a if SEVERITY_RANK.get(sev_a, 2) >= SEVERITY_RANK.get(sev_b, 2) else sev_b
