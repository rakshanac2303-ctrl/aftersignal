from collections import Counter, defaultdict
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Incident, Report
from ..schemas import AnalyticsOverview
from ..services.priority import calculate_priority_breakdown

router = APIRouter(prefix="/api/analytics", tags=["analytics"])

CATEGORY_LABELS = {
    "pothole": "Potholes",
    "road_damage": "Road Damage",
    "streetlight": "Streetlights",
    "water_leak": "Water Leaks",
    "garbage": "Garbage Overflow",
    "drainage": "Drainage Blockage",
    "other": "Other Civic",
}

STATUS_LABELS = {
    "reported": "Reported",
    "verified": "Verified",
    "in_progress": "In Progress",
    "resolved": "Resolved",
    "verified_resolved": "Community Verified",
    "reopened": "Reopened",
}


@router.get("/overview", response_model=AnalyticsOverview)
def get_analytics_overview(db: Session = Depends(get_db)):
    total_reports = db.scalar(select(func.count(Report.id))) or 0
    incidents = db.scalars(select(Incident)).all()
    total_incidents = len(incidents)
    duplicate_merged = max(0, total_reports - total_incidents)
    duplicate_reduction_pct = (
        round((duplicate_merged / total_reports) * 100.0, 1) if total_reports > 0 else 0.0
    )

    open_statuses = {"reported", "verified", "in_progress", "reopened"}
    open_incidents = sum(1 for i in incidents if i.status in open_statuses)
    resolved_incidents = sum(1 for i in incidents if i.status == "resolved")
    verified_resolved_incidents = sum(1 for i in incidents if i.status == "verified_resolved")

    scores = []
    cat_counts = Counter()
    cat_reports = Counter()
    status_counts = Counter()
    tier_counts = Counter()
    ward_stats: dict[str, dict] = defaultdict(lambda: {"ward": "", "incidents": 0, "reports": 0, "avg_priority": 0.0, "_sum": 0.0})

    for inc in incidents:
        breakdown = calculate_priority_breakdown(inc)
        scores.append(breakdown.total)
        cat_counts[inc.category] += 1
        cat_reports[inc.category] += inc.report_count
        status_counts[inc.status] += 1
        tier_counts[breakdown.tier] += 1

        w = ward_stats[inc.ward]
        w["ward"] = inc.ward
        w["incidents"] += 1
        w["reports"] += inc.report_count
        w["_sum"] += breakdown.total

    avg_priority = round(sum(scores) / len(scores), 1) if scores else 0.0

    by_category = [
        {
            "category": cat,
            "label": CATEGORY_LABELS.get(cat, cat),
            "incidents": cat_counts[cat],
            "reports": cat_reports[cat],
        }
        for cat in CATEGORY_LABELS
        if cat_counts[cat] > 0
    ]
    by_category.sort(key=lambda x: x["reports"], reverse=True)

    by_status = [
        {
            "status": st,
            "label": STATUS_LABELS.get(st, st),
            "count": status_counts[st],
        }
        for st in STATUS_LABELS
        if status_counts[st] > 0
    ]

    by_priority_tier = [
        {"tier": tier, "count": tier_counts[tier]}
        for tier in ("Critical", "High", "Medium", "Low")
    ]

    top_wards = []
    for w in ward_stats.values():
        top_wards.append(
            {
                "ward": w["ward"],
                "incidents": w["incidents"],
                "reports": w["reports"],
                "avg_priority": round(w["_sum"] / w["incidents"], 1),
            }
        )
    top_wards.sort(key=lambda x: (x["avg_priority"], x["reports"]), reverse=True)

    return AnalyticsOverview(
        total_reports=total_reports,
        total_incidents=total_incidents,
        duplicate_reports_merged=duplicate_merged,
        duplicate_reduction_pct=duplicate_reduction_pct,
        open_incidents=open_incidents,
        resolved_incidents=resolved_incidents,
        verified_resolved_incidents=verified_resolved_incidents,
        avg_priority_score=avg_priority,
        by_category=by_category,
        by_status=by_status,
        by_priority_tier=by_priority_tier,
        top_wards=top_wards[:6],
    )
