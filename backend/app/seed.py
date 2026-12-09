from datetime import datetime, timedelta, timezone
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import settings
from .models import CommunityConfirmation, Incident, IncidentUpdate, Report
from .services.priority import refresh_incident_priority


def _ensure_sample_svgs() -> dict[str, str]:
    samples = {
        "sample-pothole.svg": """<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#1e293b"/>
  <rect x="0" y="210" width="640" height="150" fill="#334155"/>
  <ellipse cx="320" cy="275" rx="145" ry="42" fill="#0f172a" stroke="#f59e0b" stroke-width="4" stroke-dasharray="10 6"/>
  <ellipse cx="320" cy="280" rx="115" ry="28" fill="#020617"/>
  <path d="M235 270 Q320 250 405 275" stroke="#475569" stroke-width="3" fill="none"/>
  <rect x="24" y="24" width="220" height="34" rx="8" fill="#ef4444"/>
  <text x="38" y="46" fill="#ffffff" font-family="Arial, sans-serif" font-size="14" font-weight="bold">CITIZEN PHOTO EVIDENCE</text>
  <text x="320" y="130" text-anchor="middle" fill="#e2e8f0" font-family="Arial, sans-serif" font-size="22" font-weight="bold">Deep Crater Pothole - MG Road Junction</text>
  <text x="320" y="160" text-anchor="middle" fill="#94a3b8" font-family="Arial, sans-serif" font-size="14">Approx. 1.4m wide • Waterlogged during peak traffic</text>
</svg>""",
        "sample-drainage.svg": """<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#0f172a"/>
  <rect x="0" y="220" width="640" height="140" fill="#1e3a5f"/>
  <rect x="220" y="190" width="200" height="40" rx="6" fill="#475569"/>
  <line x1="245" y1="195" x2="245" y2="225" stroke="#0f172a" stroke-width="6"/>
  <line x1="275" y1="195" x2="275" y2="225" stroke="#0f172a" stroke-width="6"/>
  <line x1="305" y1="195" x2="305" y2="225" stroke="#0f172a" stroke-width="6"/>
  <line x1="335" y1="195" x2="335" y2="225" stroke="#0f172a" stroke-width="6"/>
  <line x1="365" y1="195" x2="365" y2="225" stroke="#0f172a" stroke-width="6"/>
  <line x1="395" y1="195" x2="395" y2="225" stroke="#0f172a" stroke-width="6"/>
  <rect x="24" y="24" width="220" height="34" rx="8" fill="#0284c7"/>
  <text x="38" y="46" fill="#ffffff" font-family="Arial, sans-serif" font-size="14" font-weight="bold">CITIZEN PHOTO EVIDENCE</text>
  <text x="320" y="120" text-anchor="middle" fill="#e2e8f0" font-family="Arial, sans-serif" font-size="22" font-weight="bold">Blocked Storm Drain - 100ft Road</text>
  <text x="320" y="150" text-anchor="middle" fill="#94a3b8" font-family="Arial, sans-serif" font-size="14">Silt &amp; plastic debris causing curb flooding</text>
</svg>""",
    }
    urls: dict[str, str] = {}
    for filename, svg in samples.items():
        path = settings.upload_dir / filename
        if not path.exists():
            path.write_text(svg, encoding="utf-8")
        urls[filename] = f"/uploads/{filename}"
    return urls


def seed_initial_data(db: Session) -> None:
    existing = db.scalar(select(func.count(Incident.id))) or 0
    if existing > 0:
        return

    sample_urls = _ensure_sample_svgs()
    now = datetime.now(timezone.utc)

    seed_specs = [
        {
            "code": "AS-1001",
            "title": "Severe crater pothole near MG Road Metro Exit",
            "description": "Deep asphalt collapse across the left lane causing sudden braking and two-wheeler skids.",
            "category": "pothole",
            "severity": "critical",
            "status": "in_progress",
            "lat": 12.9756,
            "lng": 77.6066,
            "address": "MG Road & Anil Kumble Circle",
            "ward": "Shanthala Nagar",
            "assigned_team": "Road Crew Alpha",
            "days_ago": 6,
            "image": sample_urls["sample-pothole.svg"],
            "reports": [
                ("Aarav Nair", "Severe crater pothole near MG Road Metro Exit", "Almost damaged my front axle this morning.", "critical", 6),
                ("Meera Kulkarni", "Dangerous road hole at Metro exit", "Filled with rainwater so riders cannot gauge depth.", "high", 4),
                ("Rohan Verma", "Pothole causing traffic bottleneck on MG Road", "Buses swerving into right lane to avoid it.", "critical", 2),
                ("Divya Menon", "Same deep pothole still unpatched", "Saw a cyclist fall near the curb today.", "critical", 1),
            ],
            "updates": [
                ("Municipal Admin", "admin_update", "verified", "Field inspector confirmed 1.4m cavity; marked high-risk.", 5),
                ("Municipal Admin", "admin_update", "in_progress", "Assigned Road Crew Alpha for hot-mix resurfacing tonight.", 2),
            ],
        },
        {
            "code": "AS-1002",
            "title": "Blocked storm drainage & curb flooding on 100ft Road",
            "description": "Stormwater grate clogged with silt and packaging waste, flooding pedestrian crossing.",
            "category": "drainage",
            "severity": "high",
            "status": "reported",
            "lat": 12.9784,
            "lng": 77.6408,
            "address": "100 Feet Road, Indiranagar",
            "ward": "Indiranagar",
            "assigned_team": None,
            "days_ago": 5,
            "image": sample_urls["sample-drainage.svg"],
            "reports": [
                ("Karthik Rao", "Blocked storm drainage & curb flooding", "Knee-deep water pooling after light rain.", "high", 5),
                ("Sneha Iyer", "Drain grate completely choked near 12th Main", "Water backing up onto sidewalk and shopfronts.", "high", 3),
                ("Vikram Shetty", "Stagnant drainage water attracting mosquitoes", "Smell is getting worse every evening.", "medium", 1),
            ],
            "updates": [],
        },
        {
            "code": "AS-1003",
            "title": "Cluster of 6 non-functional LED streetlights",
            "description": "Entire 300m stretch near Cubbon Park South Gate is dark after 6:30 PM.",
            "category": "streetlight",
            "severity": "high",
            "status": "resolved",
            "lat": 12.9718,
            "lng": 77.5924,
            "address": "Kasturba Road, Cubbon Park Gate",
            "ward": "Sampangi Rama Nagar",
            "assigned_team": "Electrical Unit 2",
            "resolution_note": "Replaced faulty feeder relay and restored all 6 LED poles.",
            "days_ago": 4,
            "resolved_days_ago": 1,
            "image": None,
            "reports": [
                ("Ananya Das", "Dark stretch along Kasturba Road", "Six consecutive poles are completely out.", "high", 4),
                ("Pranav Joshi", "Streetlights out near Cubbon Park gate", "Very unsafe for evening walkers and commuters.", "high", 3),
            ],
            "updates": [
                ("Municipal Admin", "admin_update", "in_progress", "Electrical Unit 2 dispatched to test feeder box.", 2),
                ("Municipal Admin", "admin_update", "resolved", "Replaced faulty feeder relay and restored all 6 LED poles.", 1),
            ],
            "confirmations": [
                ("Ananya Das", True, "Walked past at 8 PM — all lights are bright now!"),
            ],
        },
        {
            "code": "AS-1004",
            "title": "Burst underground water main leaking continuously",
            "description": "Clean drinking water gushing through pavement cracks near Koramangala 4th Block.",
            "category": "water_leak",
            "severity": "critical",
            "status": "verified",
            "lat": 12.9352,
            "lng": 77.6245,
            "address": "80 Feet Road, Koramangala 4th Block",
            "ward": "Koramangala",
            "assigned_team": "Water & Drainage Squad",
            "days_ago": 3,
            "image": None,
            "reports": [
                ("Nikhil Kapoor", "Major water pipeline leak on 80ft Road", "Thousands of liters wasted since morning.", "critical", 3),
                ("Pooja Hegde", "Continuous water gushing from sidewalk", "Pavement tiles are sinking from erosion.", "high", 2),
            ],
            "updates": [
                ("Municipal Admin", "admin_update", "verified", "Assigned Water & Drainage Squad for emergency valve shutoff.", 2),
            ],
        },
        {
            "code": "AS-1005",
            "title": "Overflowing community garbage bin & street litter",
            "description": "Municipal compactor bin has not been cleared in 4 days; waste spilling onto carriageway.",
            "category": "garbage",
            "severity": "medium",
            "status": "verified_resolved",
            "lat": 12.9612,
            "lng": 77.6387,
            "address": "Domlur Flyover Service Road",
            "ward": "Domlur",
            "assigned_team": "Sanitation Team East",
            "resolution_note": "Cleared accumulated waste, sanitized bin pad, and restored daily pickup schedule.",
            "days_ago": 7,
            "resolved_days_ago": 2,
            "image": None,
            "reports": [
                ("Suresh Babu", "Overflowing garbage bin near Domlur bus stop", "Stray dogs scattering trash across the lane.", "medium", 7),
                ("Lakshmi Narayan", "Uncollected waste pile blocking footpath", "Strong odor affecting nearby clinic.", "medium", 5),
            ],
            "updates": [
                ("Municipal Admin", "admin_update", "in_progress", "Sanitation Team East scheduled compactor clearance.", 3),
                ("Municipal Admin", "admin_update", "resolved", "Cleared accumulated waste, sanitized bin pad, and restored daily pickup schedule.", 2),
            ],
            "confirmations": [
                ("Suresh Babu", True, "Bin cleared and area washed clean."),
                ("Lakshmi Narayan", True, "Daily morning pickup resumed as promised."),
            ],
        },
        {
            "code": "AS-1006",
            "title": "Broken sidewalk slabs & exposed rebar near school zone",
            "description": "Crumbled pedestrian walkway forcing schoolchildren to walk on main road.",
            "category": "road_damage",
            "severity": "high",
            "status": "reopened",
            "lat": 12.9698,
            "lng": 77.6194,
            "address": "Richmond Road, Near Cathedral School",
            "ward": "Richmond Town",
            "assigned_team": "Road Crew Beta",
            "days_ago": 8,
            "image": None,
            "reports": [
                ("Farhan Ali", "Broken footpath slabs near school gate", "Exposed iron rods pose tripping hazard.", "high", 8),
                ("Priya Thomas", "Sidewalk patch came loose again", "Temporary gravel fill washed away after repair.", "high", 1),
            ],
            "updates": [
                ("Municipal Admin", "admin_update", "resolved", "Applied cold asphalt patch over damaged slabs.", 3),
            ],
            "confirmations": [
                ("Priya Thomas", False, "Patch crumbled within 48 hours; rebar is exposed again."),
            ],
        },
        {
            "code": "AS-1007",
            "title": "Recurring pothole cluster at Ulsoor Lake intersection",
            "description": "Series of shallow potholes forming along the turning radius.",
            "category": "pothole",
            "severity": "medium",
            "status": "reported",
            "lat": 12.9817,
            "lng": 77.6285,
            "address": "Kensington Road, Ulsoor",
            "ward": "Ulsoor",
            "assigned_team": None,
            "days_ago": 2,
            "image": None,
            "reports": [
                ("Deepak Sharma", "Rough pothole cluster near Ulsoor Lake turn", "Slowing down morning office traffic.", "medium", 2),
            ],
            "updates": [],
        },
        {
            "code": "AS-1008",
            "title": "Flickering traffic signal & dark crosswalk lamp",
            "description": "Pedestrian crossing light blinks intermittently during evening rush hour.",
            "category": "streetlight",
            "severity": "medium",
            "status": "reported",
            "lat": 12.9538,
            "lng": 77.6119,
            "address": "Hosur Road, Langford Junction",
            "ward": "Shanthi Nagar",
            "assigned_team": None,
            "days_ago": 1,
            "image": None,
            "reports": [
                ("Ritu Verma", "Crosswalk lamp flickering at Langford Junction", "Hard for drivers to spot pedestrians at dusk.", "medium", 1),
            ],
            "updates": [],
        },
    ]

    for spec in seed_specs:
        created_at = now - timedelta(days=spec["days_ago"])
        resolved_at = (
            now - timedelta(days=spec["resolved_days_ago"])
            if "resolved_days_ago" in spec
            else None
        )
        conf_yes = sum(1 for c in spec.get("confirmations", []) if c[1])
        conf_no = sum(1 for c in spec.get("confirmations", []) if not c[1])

        incident = Incident(
            code=spec["code"],
            title=spec["title"],
            description=spec["description"],
            category=spec["category"],
            severity=spec["severity"],
            status=spec["status"],
            latitude=spec["lat"],
            longitude=spec["lng"],
            address_label=spec["address"],
            ward=spec["ward"],
            report_count=len(spec["reports"]),
            assigned_team=spec.get("assigned_team"),
            resolution_note=spec.get("resolution_note"),
            confirmations_yes=conf_yes,
            confirmations_no=conf_no,
            created_at=created_at,
            updated_at=now - timedelta(hours=4),
            resolved_at=resolved_at,
        )
        refresh_incident_priority(incident, now=now)
        db.add(incident)
        db.flush()

        for idx, (r_name, r_title, r_desc, r_sev, r_days) in enumerate(spec["reports"]):
            r_time = now - timedelta(days=r_days)
            db.add(
                Report(
                    incident_id=incident.id,
                    reporter_name=r_name,
                    title=r_title,
                    description=r_desc,
                    category=spec["category"],
                    severity=r_sev,
                    latitude=round(spec["lat"] + (idx * 0.00012), 6),
                    longitude=round(spec["lng"] - (idx * 0.00011), 6),
                    address_label=spec["address"],
                    image_url=spec["image"] if idx == 0 else None,
                    was_merged=idx > 0,
                    created_at=r_time,
                )
            )

        db.add(
            IncidentUpdate(
                incident_id=incident.id,
                actor=spec["reports"][0][0],
                event_type="created",
                status_to="reported",
                note=f"New incident {spec['code']} reported at {spec['address']}.",
                created_at=created_at,
            )
        )
        for idx, (r_name, _, _, _, r_days) in enumerate(spec["reports"][1:], start=2):
            db.add(
                IncidentUpdate(
                    incident_id=incident.id,
                    actor=r_name,
                    event_type="duplicate_merged",
                    status_to="reported",
                    note=f"Nearby duplicate report consolidated into {spec['code']}. Total reports: {idx}.",
                    created_at=now - timedelta(days=r_days),
                )
            )
        for actor, ev_type, st_to, note, u_days in spec.get("updates", []):
            db.add(
                IncidentUpdate(
                    incident_id=incident.id,
                    actor=actor,
                    event_type=ev_type,
                    status_to=st_to,
                    note=note,
                    created_at=now - timedelta(days=u_days),
                )
            )
        for c_name, confirmed, comment in spec.get("confirmations", []):
            db.add(
                CommunityConfirmation(
                    incident_id=incident.id,
                    citizen_name=c_name,
                    confirmed=confirmed,
                    comment=comment,
                    created_at=now - timedelta(hours=8),
                )
            )
            db.add(
                IncidentUpdate(
                    incident_id=incident.id,
                    actor=c_name,
                    event_type="community_confirmation",
                    status_to=spec["status"],
                    note=f"{c_name} {'confirmed fix' if confirmed else 'disputed fix'}: {comment}",
                    created_at=now - timedelta(hours=8),
                )
            )

    db.commit()
