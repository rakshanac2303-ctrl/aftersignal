import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app


@pytest.fixture()
def client():
    with tempfile.TemporaryDirectory() as tmpdir:
        db_path = Path(tmpdir) / "test.db"
        engine = create_engine(
            f"sqlite:///{db_path.as_posix()}",
            connect_args={"check_same_thread": False},
            future=True,
        )
        TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
        Base.metadata.create_all(bind=engine)

        def override_get_db():
            db = TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        with TestClient(app) as test_client:
            yield test_client
        app.dependency_overrides.clear()


def test_duplicate_detection_and_priority_boost(client: TestClient):
    first = client.post(
        "/api/reports/json",
        json={
            "title": "Deep pothole near Indiranagar 12th Main",
            "description": "Large pothole near the bakery corner.",
            "category": "pothole",
            "severity": "medium",
            "latitude": 12.9710,
            "longitude": 77.6410,
            "address_label": "12th Main, Indiranagar",
            "ward": "Indiranagar",
            "reporter_name": "Citizen One",
        },
    )
    assert first.status_code == 201
    first_data = first.json()
    assert first_data["duplicate_merged"] is False
    incident_id = first_data["incident"]["id"]
    initial_score = first_data["incident"]["priority_score"]

    # Second report ~35m away with same category & higher severity should merge
    second = client.post(
        "/api/reports/json",
        json={
            "title": "Dangerous pothole at 12th Main junction",
            "description": "Two bikes nearly skidded here today.",
            "category": "pothole",
            "severity": "high",
            "latitude": 12.97125,
            "longitude": 77.6412,
            "address_label": "12th Main Corner",
            "ward": "Indiranagar",
            "reporter_name": "Citizen Two",
        },
    )
    assert second.status_code == 201
    second_data = second.json()
    assert second_data["duplicate_merged"] is True
    assert second_data["incident"]["id"] == incident_id
    assert second_data["incident"]["report_count"] == 2
    assert second_data["incident"]["severity"] == "high"
    assert second_data["incident"]["priority_score"] > initial_score

    # Different category at same spot should NOT merge
    third = client.post(
        "/api/reports/json",
        json={
            "title": "Streetlight out at 12th Main",
            "description": "Pole light is completely dark.",
            "category": "streetlight",
            "severity": "medium",
            "latitude": 12.9710,
            "longitude": 77.6410,
            "address_label": "12th Main, Indiranagar",
            "ward": "Indiranagar",
            "reporter_name": "Citizen Three",
        },
    )
    assert third.status_code == 201
    assert third.json()["duplicate_merged"] is False
    assert third.json()["incident"]["id"] != incident_id


def test_admin_resolution_and_community_confirmation_flow(client: TestClient):
    res = client.post(
        "/api/reports/json",
        json={
            "title": "Broken streetlight near park",
            "description": "Dark pedestrian path near park entrance.",
            "category": "streetlight",
            "severity": "high",
            "latitude": 12.9650,
            "longitude": 77.6050,
            "address_label": "Park Road",
            "ward": "Central Ward",
            "reporter_name": "Resident A",
        },
    )
    incident_id = res.json()["incident"]["id"]

    # Admin assigns team and marks resolved
    admin_res = client.patch(
        f"/api/admin/incidents/{incident_id}",
        json={
            "status": "resolved",
            "assigned_team": "Electrical Unit 1",
            "note": "Replaced LED fixture and tested circuit.",
        },
    )
    assert admin_res.status_code == 200
    assert admin_res.json()["status"] == "resolved"
    assert admin_res.json()["assigned_team"] == "Electrical Unit 1"

    # First positive community confirmation
    c1 = client.post(
        f"/api/incidents/{incident_id}/confirm",
        json={"citizen_name": "Resident A", "confirmed": True, "comment": "Light is working."},
    )
    assert c1.status_code == 200
    assert c1.json()["confirmations_yes"] == 1
    assert c1.json()["status"] == "resolved"

    # Second positive confirmation reaches threshold -> verified_resolved
    c2 = client.post(
        f"/api/incidents/{incident_id}/confirm",
        json={"citizen_name": "Resident B", "confirmed": True, "comment": "Confirmed bright at night."},
    )
    assert c2.status_code == 200
    assert c2.json()["confirmations_yes"] == 2
    assert c2.json()["status"] == "verified_resolved"

    # Negative confirmation reopens incident
    c3 = client.post(
        f"/api/incidents/{incident_id}/confirm",
        json={"citizen_name": "Resident C", "confirmed": False, "comment": "Started flickering again."},
    )
    assert c3.status_code == 200
    assert c3.json()["status"] == "reopened"
    assert c3.json()["confirmations_no"] == 1
