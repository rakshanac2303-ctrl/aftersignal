from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from ..database import get_db
from ..models import Incident
from ..schemas import (
    ConfirmationCreate,
    HeatmapPoint,
    IncidentDetail,
    IncidentSummary,
)
from ..services.incidents import (
    add_community_confirmation,
    to_incident_detail,
    to_incident_summary,
)
from ..services.priority import calculate_priority_breakdown

router = APIRouter(prefix="/api/incidents", tags=["incidents"])


@router.get("", response_model=list[IncidentSummary])
def list_incidents(
    category: str | None = Query(default=None),
    status: str | None = Query(default=None),
    priority_tier: str | None = Query(default=None),
    search: str | None = Query(default=None),
    sort: str = Query(default="priority"),
    db: Session = Depends(get_db),
):
    stmt = select(Incident).options(selectinload(Incident.reports))

    if category and category != "all":
        stmt = stmt.where(Incident.category == category)
    if status and status != "all":
        stmt = stmt.where(Incident.status == status)
    if search and search.strip():
        q = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Incident.code.ilike(q),
                Incident.title.ilike(q),
                Incident.description.ilike(q),
                Incident.address_label.ilike(q),
                Incident.ward.ilike(q),
            )
        )

    incidents = db.scalars(stmt).all()
    summaries = [to_incident_summary(inc) for inc in incidents]

    if priority_tier and priority_tier != "all":
        summaries = [s for s in summaries if s.priority_tier.lower() == priority_tier.lower()]

    if sort == "recent":
        summaries.sort(key=lambda x: x.created_at, reverse=True)
    elif sort == "reports":
        summaries.sort(key=lambda x: (x.report_count, x.priority_score), reverse=True)
    else:
        summaries.sort(key=lambda x: (x.priority_score, x.report_count), reverse=True)

    return summaries


@router.get("/heatmap", response_model=list[HeatmapPoint])
def get_heatmap_points(
    category: str | None = Query(default=None),
    include_resolved: bool = Query(default=True),
    db: Session = Depends(get_db),
):
    stmt = select(Incident)
    if category and category != "all":
        stmt = stmt.where(Incident.category == category)
    if not include_resolved:
        stmt = stmt.where(Incident.status.notin_(["resolved", "verified_resolved"]))

    incidents = db.scalars(stmt).all()
    points: list[HeatmapPoint] = []
    for inc in incidents:
        breakdown = calculate_priority_breakdown(inc)
        base_intensity = min(1.0, max(0.2, breakdown.total / 100.0))
        if inc.status == "verified_resolved":
            base_intensity *= 0.35
        points.append(
            HeatmapPoint(
                id=inc.id,
                code=inc.code,
                title=inc.title,
                category=inc.category,
                status=inc.status,
                latitude=inc.latitude,
                longitude=inc.longitude,
                priority_score=breakdown.total,
                report_count=inc.report_count,
                intensity=round(base_intensity, 2),
                address_label=inc.address_label,
            )
        )
    return points


@router.get("/{incident_id}", response_model=IncidentDetail)
def get_incident_detail(incident_id: int, db: Session = Depends(get_db)):
    incident = db.scalar(
        select(Incident)
        .options(
            selectinload(Incident.reports),
            selectinload(Incident.updates),
            selectinload(Incident.confirmations),
        )
        .where(Incident.id == incident_id)
    )
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return to_incident_detail(incident)


@router.post("/{incident_id}/confirm", response_model=IncidentDetail)
def confirm_incident_resolution(
    incident_id: int,
    payload: ConfirmationCreate,
    db: Session = Depends(get_db),
):
    incident = db.scalar(
        select(Incident)
        .options(
            selectinload(Incident.reports),
            selectinload(Incident.updates),
            selectinload(Incident.confirmations),
        )
        .where(Incident.id == incident_id)
    )
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found.")
    if incident.status not in ("resolved", "verified_resolved", "reopened"):
        raise HTTPException(
            status_code=400,
            detail="Community confirmation is available once an incident has been marked resolved.",
        )
    updated = add_community_confirmation(db=db, incident=incident, payload=payload)
    return to_incident_detail(updated)
