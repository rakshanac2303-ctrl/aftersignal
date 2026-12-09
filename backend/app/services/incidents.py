from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..config import settings
from ..models import CommunityConfirmation, Incident, IncidentUpdate, Report
from ..schemas import (
    AdminIncidentUpdate,
    ConfirmationCreate,
    IncidentDetail,
    IncidentSummary,
    NearbyCandidate,
    ReportCreatePayload,
    ReportSubmissionResult,
)
from .geo import haversine_meters, token_similarity
from .priority import (
    calculate_priority_breakdown,
    max_severity,
    refresh_incident_priority,
)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def to_incident_summary(incident: Incident) -> IncidentSummary:
    breakdown = calculate_priority_breakdown(incident)
    primary_image = None
    if incident.reports:
        for r in incident.reports:
            if r.image_url:
                primary_image = r.image_url
                break
    return IncidentSummary(
        id=incident.id,
        code=incident.code,
        title=incident.title,
        description=incident.description,
        category=incident.category,
        severity=incident.severity,
        status=incident.status,
        latitude=incident.latitude,
        longitude=incident.longitude,
        address_label=incident.address_label,
        ward=incident.ward,
        report_count=incident.report_count,
        priority_score=breakdown.total,
        priority_tier=breakdown.tier,
        priority_breakdown=breakdown,
        assigned_team=incident.assigned_team,
        resolution_note=incident.resolution_note,
        confirmations_yes=incident.confirmations_yes,
        confirmations_no=incident.confirmations_no,
        primary_image_url=primary_image,
        created_at=incident.created_at,
        updated_at=incident.updated_at,
        resolved_at=incident.resolved_at,
    )


def to_incident_detail(incident: Incident) -> IncidentDetail:
    summary = to_incident_summary(incident)
    return IncidentDetail(
        **summary.model_dump(),
        reports=incident.reports,
        updates=incident.updates,
        confirmations=incident.confirmations,
    )


def find_nearby_candidates(
    db: Session,
    latitude: float,
    longitude: float,
    category: str | None = None,
    radius_meters: float | None = None,
    include_resolved: bool = True,
) -> list[NearbyCandidate]:
    radius = radius_meters if radius_meters is not None else settings.duplicate_radius_meters
    stmt = select(Incident).where(Incident.status != "verified_resolved")
    if category:
        stmt = stmt.where(Incident.category == category)
    if not include_resolved:
        stmt = stmt.where(Incident.status != "resolved")

    incidents = db.scalars(stmt).all()
    matches: list[NearbyCandidate] = []
    for inc in incidents:
        dist = haversine_meters(latitude, longitude, inc.latitude, inc.longitude)
        if dist <= radius:
            matches.append(
                NearbyCandidate(
                    incident_id=inc.id,
                    code=inc.code,
                    title=inc.title,
                    category=inc.category,
                    status=inc.status,
                    severity=inc.severity,
                    report_count=inc.report_count,
                    priority_score=calculate_priority_breakdown(inc).total,
                    address_label=inc.address_label,
                    distance_meters=round(dist, 1),
                )
            )
    matches.sort(key=lambda m: (m.distance_meters, -m.priority_score))
    return matches


def submit_report(
    db: Session,
    payload: ReportCreatePayload,
    image_url: str | None = None,
) -> ReportSubmissionResult:
    now = _utcnow()
    matched_incident: Incident | None = None
    matched_distance: float | None = None

    if not payload.force_new:
        candidates = db.scalars(
            select(Incident)
            .options(selectinload(Incident.reports))
            .where(
                Incident.category == payload.category,
                Incident.status != "verified_resolved",
            )
        ).all()

        best_score = float("inf")
        for candidate in candidates:
            dist = haversine_meters(
                payload.latitude,
                payload.longitude,
                candidate.latitude,
                candidate.longitude,
            )
            if dist <= settings.duplicate_radius_meters:
                sim = token_similarity(payload.title, candidate.title)
                # Prefer closest match; slightly favor high title similarity when multiple exist
                effective_rank = dist - (sim * 15.0)
                if effective_rank < best_score:
                    best_score = effective_rank
                    matched_incident = candidate
                    matched_distance = round(dist, 1)

    if matched_incident is not None:
        previous_count = matched_incident.report_count
        # Weighted running centroid keeps consolidated pin accurate
        matched_incident.latitude = round(
            (matched_incident.latitude * previous_count + payload.latitude)
            / (previous_count + 1),
            6,
        )
        matched_incident.longitude = round(
            (matched_incident.longitude * previous_count + payload.longitude)
            / (previous_count + 1),
            6,
        )
        matched_incident.report_count = previous_count + 1
        matched_incident.severity = max_severity(matched_incident.severity, payload.severity)
        matched_incident.updated_at = now

        reopened_note = ""
        if matched_incident.status == "resolved":
            matched_incident.status = "reopened"
            matched_incident.resolved_at = None
            reopened_note = " Incident automatically reopened due to recurring citizen report."

        refresh_incident_priority(matched_incident, now=now)

        report = Report(
            incident_id=matched_incident.id,
            reporter_name=payload.reporter_name.strip() or "Concerned Citizen",
            reporter_contact=payload.reporter_contact.strip(),
            title=payload.title.strip(),
            description=payload.description.strip(),
            category=payload.category,
            severity=payload.severity,
            latitude=payload.latitude,
            longitude=payload.longitude,
            address_label=payload.address_label.strip(),
            image_url=image_url,
            was_merged=True,
            created_at=now,
        )
        db.add(report)
        db.add(
            IncidentUpdate(
                incident_id=matched_incident.id,
                actor=report.reporter_name,
                event_type="duplicate_merged",
                status_to=matched_incident.status,
                note=(
                    f"Duplicate report within {matched_distance}m consolidated into {matched_incident.code}. "
                    f"Total reports: {matched_incident.report_count}.{reopened_note}"
                ),
                created_at=now,
            )
        )
        db.commit()
        db.refresh(report)
        incident = db.scalar(
            select(Incident)
            .options(
                selectinload(Incident.reports),
                selectinload(Incident.updates),
                selectinload(Incident.confirmations),
            )
            .where(Incident.id == matched_incident.id)
        )
        return ReportSubmissionResult(
            report=report,
            incident=to_incident_summary(incident),
            duplicate_merged=True,
            distance_meters=matched_distance,
            message=(
                f"Matched existing {incident.code} ({matched_distance}m away). "
                f"Your report was consolidated and priority increased to {incident.priority_score}/100."
            ),
        )

    # Create a brand new consolidated incident
    incident = Incident(
        code="TEMP",
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category,
        severity=payload.severity,
        status="reported",
        latitude=round(payload.latitude, 6),
        longitude=round(payload.longitude, 6),
        address_label=payload.address_label.strip() or f"{payload.latitude:.4f}, {payload.longitude:.4f}",
        ward=payload.ward.strip() or "Central Ward",
        report_count=1,
        created_at=now,
        updated_at=now,
    )
    db.add(incident)
    db.flush()
    incident.code = f"AS-{1000 + incident.id}"
    refresh_incident_priority(incident, now=now)

    report = Report(
        incident_id=incident.id,
        reporter_name=payload.reporter_name.strip() or "Concerned Citizen",
        reporter_contact=payload.reporter_contact.strip(),
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category,
        severity=payload.severity,
        latitude=payload.latitude,
        longitude=payload.longitude,
        address_label=incident.address_label,
        image_url=image_url,
        was_merged=False,
        created_at=now,
    )
    db.add(report)
    db.add(
        IncidentUpdate(
            incident_id=incident.id,
            actor=report.reporter_name,
            event_type="created",
            status_to="reported",
            note=f"New incident {incident.code} created at {incident.address_label}.",
            created_at=now,
        )
    )
    db.commit()
    db.refresh(report)
    loaded = db.scalar(
        select(Incident)
        .options(selectinload(Incident.reports))
        .where(Incident.id == incident.id)
    )
    return ReportSubmissionResult(
        report=report,
        incident=to_incident_summary(loaded),
        duplicate_merged=False,
        distance_meters=None,
        message=f"Created new civic incident {loaded.code} with priority score {loaded.priority_score}/100.",
    )


def update_incident_by_admin(
    db: Session, incident: Incident, payload: AdminIncidentUpdate
) -> Incident:
    now = _utcnow()
    changes: list[str] = []

    if payload.assigned_team is not None and payload.assigned_team != incident.assigned_team:
        incident.assigned_team = payload.assigned_team.strip() or None
        changes.append(
            f"Assigned to {incident.assigned_team}" if incident.assigned_team else "Unassigned maintenance team"
        )

    if payload.severity is not None and payload.severity != incident.severity:
        old_sev = incident.severity
        incident.severity = payload.severity
        changes.append(f"Severity updated from {old_sev} to {payload.severity}")

    if payload.status is not None and payload.status != incident.status:
        old_status = incident.status
        incident.status = payload.status
        if payload.status in ("resolved", "verified_resolved"):
            incident.resolved_at = now
        elif old_status in ("resolved", "verified_resolved"):
            incident.resolved_at = None
        changes.append(f"Status changed from {old_status} to {payload.status}")

    if payload.note.strip() and payload.status in ("resolved", "verified_resolved"):
        incident.resolution_note = payload.note.strip()

    incident.updated_at = now
    refresh_incident_priority(incident, now=now)

    summary_note = payload.note.strip() or ("; ".join(changes) if changes else "Administrator reviewed incident.")
    if changes and payload.note.strip():
        summary_note = f"{'; '.join(changes)} — {payload.note.strip()}"

    db.add(
        IncidentUpdate(
            incident_id=incident.id,
            actor=payload.actor.strip() or "Municipal Admin",
            event_type="admin_update",
            status_to=incident.status,
            note=summary_note,
            created_at=now,
        )
    )
    db.commit()
    return db.scalar(
        select(Incident)
        .options(
            selectinload(Incident.reports),
            selectinload(Incident.updates),
            selectinload(Incident.confirmations),
        )
        .where(Incident.id == incident.id)
    )


def add_community_confirmation(
    db: Session, incident: Incident, payload: ConfirmationCreate
) -> Incident:
    now = _utcnow()
    confirmation = CommunityConfirmation(
        incident_id=incident.id,
        citizen_name=payload.citizen_name.strip() or "Local Resident",
        confirmed=payload.confirmed,
        comment=payload.comment.strip(),
        created_at=now,
    )
    db.add(confirmation)

    if payload.confirmed:
        incident.confirmations_yes += 1
        if (
            incident.status == "resolved"
            and incident.confirmations_yes >= settings.confirmation_threshold
        ):
            incident.status = "verified_resolved"
            note = (
                f"{confirmation.citizen_name} confirmed resolution "
                f"({incident.confirmations_yes}/{settings.confirmation_threshold} approvals). "
                "Incident is now Community Verified Resolved."
            )
        else:
            note = (
                f"{confirmation.citizen_name} confirmed the fix "
                f"({incident.confirmations_yes}/{settings.confirmation_threshold} needed)."
            )
    else:
        incident.confirmations_no += 1
        if incident.status in ("resolved", "verified_resolved"):
            incident.status = "reopened"
            incident.resolved_at = None
        note = (
            f"{confirmation.citizen_name} reported the issue persists"
            f"{': ' + confirmation.comment if confirmation.comment else ''}. "
            "Incident reopened for follow-up."
        )

    incident.updated_at = now
    refresh_incident_priority(incident, now=now)

    db.add(
        IncidentUpdate(
            incident_id=incident.id,
            actor=confirmation.citizen_name,
            event_type="community_confirmation",
            status_to=incident.status,
            note=note,
            created_at=now,
        )
    )
    db.commit()
    return db.scalar(
        select(Incident)
        .options(
            selectinload(Incident.reports),
            selectinload(Incident.updates),
            selectinload(Incident.confirmations),
        )
        .where(Incident.id == incident.id)
    )
