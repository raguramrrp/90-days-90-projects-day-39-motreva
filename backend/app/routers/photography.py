from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from ..auth import get_current_user
from ..database import get_db
from ..models import PhotographyCapture, User, Vehicle
from ..schemas import CaptureCreateRequest, CaptureOut

router = APIRouter(prefix="/api/photography", tags=["photography"])


def _to_out(c: PhotographyCapture) -> CaptureOut:
    return CaptureOut(
        id=c.id,
        vehicle_id=c.vehicle_id,
        vehicle_name=c.vehicle.name if c.vehicle else "",
        title=c.title,
        environment_preset=c.environment_preset,
        camera_preset=c.camera_preset,
        resolution=c.resolution,
        image_data_url=c.image_data_url,
        created_at=c.created_at,
    )


@router.get("/captures", response_model=list[CaptureOut])
def list_captures(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[CaptureOut]:
    rows = (
        db.query(PhotographyCapture)
        .options(joinedload(PhotographyCapture.vehicle))
        .filter(PhotographyCapture.user_id == user.id)
        .order_by(PhotographyCapture.created_at.desc())
        .all()
    )
    return [_to_out(r) for r in rows]


@router.post("/captures", response_model=CaptureOut, status_code=status.HTTP_201_CREATED)
def create_capture(
    payload: CaptureCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CaptureOut:
    vehicle = db.query(Vehicle).filter(Vehicle.slug == payload.vehicle_slug).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    if not payload.image_data_url.startswith("data:image/"):
        raise HTTPException(status_code=400, detail="Invalid capture image payload")

    cap = PhotographyCapture(
        user_id=user.id,
        vehicle_id=vehicle.id,
        title=payload.title.strip(),
        environment_preset=payload.environment_preset,
        camera_preset=payload.camera_preset,
        resolution=payload.resolution,
        image_data_url=payload.image_data_url,
    )
    db.add(cap)
    db.commit()
    db.refresh(cap)
    cap.vehicle = vehicle
    return _to_out(cap)


@router.delete("/captures/{capture_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_capture(capture_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> None:
    cap = db.query(PhotographyCapture).filter(PhotographyCapture.id == capture_id).first()
    if not cap:
        raise HTTPException(status_code=404, detail="Capture not found")
    if cap.user_id != user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
    db.delete(cap)
    db.commit()
