import uuid
from pathlib import Path
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..schemas import (
    IssueCategory,
    NearbyCandidate,
    ReportCreatePayload,
    ReportSubmissionResult,
    SeverityLevel,
)
from ..services.incidents import find_nearby_candidates, submit_report

router = APIRouter(prefix="/api/reports", tags=["reports"])

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


async def _save_upload(image: UploadFile | None) -> str | None:
    if image is None or not image.filename:
        return None
    ext = Path(image.filename).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Please upload JPG, PNG, WEBP, or GIF.",
        )
    content = await image.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image exceeds 5MB limit.")
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = settings.upload_dir / filename
    dest.write_bytes(content)
    return f"/uploads/{filename}"


@router.get("/nearby-check", response_model=list[NearbyCandidate])
def check_nearby_incidents(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    category: IssueCategory | None = Query(default=None),
    radius_meters: float = Query(default=150.0, ge=10, le=2000),
    db: Session = Depends(get_db),
):
    return find_nearby_candidates(
        db=db,
        latitude=lat,
        longitude=lng,
        category=category,
        radius_meters=radius_meters,
    )


@router.post("", response_model=ReportSubmissionResult, status_code=201)
async def create_report_multipart(
    title: str = Form(..., min_length=3, max_length=160),
    description: str = Form(..., min_length=5, max_length=2000),
    category: IssueCategory = Form(...),
    severity: SeverityLevel = Form("medium"),
    latitude: float = Form(..., ge=-90, le=90),
    longitude: float = Form(..., ge=-180, le=180),
    address_label: str = Form(""),
    ward: str = Form("Central Ward"),
    reporter_name: str = Form("Concerned Citizen"),
    reporter_contact: str = Form(""),
    force_new: bool = Form(False),
    image: UploadFile | None = File(None),
    db: Session = Depends(get_db),
):
    image_url = await _save_upload(image)
    payload = ReportCreatePayload(
        title=title,
        description=description,
        category=category,
        severity=severity,
        latitude=latitude,
        longitude=longitude,
        address_label=address_label,
        ward=ward,
        reporter_name=reporter_name,
        reporter_contact=reporter_contact,
        force_new=force_new,
    )
    return submit_report(db=db, payload=payload, image_url=image_url)


@router.post("/json", response_model=ReportSubmissionResult, status_code=201)
def create_report_json(
    payload: ReportCreatePayload,
    db: Session = Depends(get_db),
):
    return submit_report(db=db, payload=payload, image_url=None)
