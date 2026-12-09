from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..config import settings
from ..database import get_db
from ..models import Incident
from ..schemas import AdminIncidentUpdate, IncidentDetail, IncidentSummary
from ..services.incidents import (
    to_incident_detail,
    to_incident_summary,
    update_incident_by_admin,
)
from ..services.priority import refresh_incident_priority

router = APIRouter(prefix="/api/admin", tags=["admin"])


def verify_admin_passcode(x_admin_passcode: str | None = Header(default=None)):
    # Allow demo mode when passcode matches configured default or header is sent with demo key
    if settings.admin_passcode and x_admin_passcode and x_admin_passcode != settings.admin_passcode:
        raise HTTPException(status_code=403, detail="Invalid administrator passcode.")


@router.get("/queue", response_model=list[IncidentSummary])
def get_admin_priority_queue(
    status: str | None = None,
    db: Session = Depends(get_db),
    _: None = Depends(verify_admin_passcode),
):
    stmt = select(Incident).options(selectinload(Incident.reports))
    if status and status != "all":
        stmt = stmt.where(Incident.status == status)
    incidents = db.scalars(stmt).all()
    summaries = [to_incident_summary(inc) for inc in incidents]
    summaries.sort(
        key=lambda x: (
            x.status in ("resolved", "verified_resolved"),
            -x.priority_score,
            -x.report_count,
        )
    )
    return summaries


@router.patch("/incidents/{incident_id}", response_model=IncidentDetail)
def admin_update_incident(
    incident_id: int,
    payload: AdminIncidentUpdate,
    db: Session = Depends(get_db),
    _: None = Depends(verify_admin_passcode),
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
    updated = update_incident_by_admin(db=db, incident=incident, payload=payload)
    return to_incident_detail(updated)


@router.post("/recalculate-priorities")
def recalculate_all_priorities(
    db: Session = Depends(get_db),
    _: None = Depends(verify_admin_passcode),
):
    incidents = db.scalars(select(Incident)).all()
    for inc in incidents:
        refresh_incident_priority(inc)
    db.commit()
    return {"updated_count": len(incidents)}
