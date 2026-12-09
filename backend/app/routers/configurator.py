from __future__ import annotations

import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from ..auth import get_current_user, get_optional_user
from ..database import get_db
from ..models import (
    AuditRecord,
    ConfigurationItem,
    ConfigurationSnapshot,
    SavedConfiguration,
    User,
    Vehicle,
)
from ..pricing import validate_and_price_configuration
from ..schemas import (
    PricingBreakdownOut,
    PricingRequest,
    SaveConfigRequest,
    SavedConfigOut,
    UpdateConfigRequest,
)

router = APIRouter(prefix="/api/configurator", tags=["configurator"])


def _to_saved_out(cfg: SavedConfiguration) -> SavedConfigOut:
    return SavedConfigOut(
        id=cfg.id,
        user_id=cfg.user_id,
        vehicle_id=cfg.vehicle_id,
        vehicle_slug=cfg.vehicle.slug if cfg.vehicle else "",
        vehicle_name=cfg.vehicle.name if cfg.vehicle else "",
        variant_id=cfg.variant_id,
        variant_name=cfg.variant.name if cfg.variant else "Standard",
        name=cfg.name,
        notes=cfg.notes,
        selected_options_json=cfg.selected_options_json,
        base_price_inr=cfg.base_price_inr,
        options_price_inr=cfg.options_price_inr,
        accessories_price_inr=cfg.accessories_price_inr,
        discount_inr=cfg.discount_inr,
        tax_inr=cfg.tax_inr,
        total_price_inr=cfg.total_price_inr,
        currency=cfg.currency,
        thumbnail_data_url=cfg.thumbnail_data_url,
        share_token=cfg.share_token,
        is_public=cfg.is_public,
        created_at=cfg.created_at,
        updated_at=cfg.updated_at,
    )


@router.post("/price", response_model=PricingBreakdownOut)
def calculate_price(payload: PricingRequest, db: Session = Depends(get_db)) -> PricingBreakdownOut:
    try:
        return validate_and_price_configuration(
            db=db,
            vehicle_slug=payload.vehicle_slug,
            selected_options=payload.selected_options,
            selected_accessories=payload.selected_accessories,
            variant_id=payload.variant_id,
            currency=payload.currency,
            include_tax=payload.include_tax,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/garage", response_model=list[SavedConfigOut])
def list_my_garage(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SavedConfigOut]:
    rows = (
        db.query(SavedConfiguration)
        .options(joinedload(SavedConfiguration.vehicle), joinedload(SavedConfiguration.variant))
        .filter(SavedConfiguration.user_id == user.id)
        .order_by(SavedConfiguration.updated_at.desc())
        .all()
    )
    return [_to_saved_out(r) for r in rows]


@router.post("/garage", response_model=SavedConfigOut, status_code=status.HTTP_201_CREATED)
def save_configuration(
    payload: SaveConfigRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavedConfigOut:
    vehicle = db.query(Vehicle).filter(Vehicle.slug == payload.vehicle_slug).first()
    if not vehicle:
        raise HTTPException(status_code=404, detail=f"Vehicle '{payload.vehicle_slug}' not found")

    pricing = validate_and_price_configuration(
        db=db,
        vehicle_slug=payload.vehicle_slug,
        selected_options=payload.selected_options,
        selected_accessories=payload.selected_accessories,
        variant_id=payload.variant_id,
        currency=payload.currency,
        include_tax=False,
    )
    if not pricing.compatibility_valid:
        raise HTTPException(status_code=422, detail="; ".join(pricing.compatibility_issues))

    cfg = SavedConfiguration(
        user_id=user.id,
        vehicle_id=vehicle.id,
        variant_id=pricing.variant_id,
        name=payload.name.strip(),
        notes=payload.notes.strip(),
        selected_options_json={"options": payload.selected_options, "accessories": payload.selected_accessories},
        base_price_inr=pricing.base_price_inr + pricing.variant_delta_inr,
        options_price_inr=pricing.options_price_inr,
        accessories_price_inr=pricing.accessories_price_inr,
        discount_inr=pricing.discount_inr,
        tax_inr=pricing.tax_inr,
        total_price_inr=pricing.total_inr,
        currency=payload.currency.upper(),
        thumbnail_data_url=payload.thumbnail_data_url,
        share_token=uuid.uuid4().hex[:16],
        is_public=payload.is_public,
    )
    db.add(cfg)
    db.flush()

    for item in pricing.items:
        db.add(
            ConfigurationItem(
                configuration_id=cfg.id,
                option_code=item.option_code,
                option_name=item.name,
                category_slug=item.category_slug,
                unit_price_inr=item.net_price_inr,
            )
        )
    db.add(
        ConfigurationSnapshot(
            configuration_id=cfg.id,
            version_number=1,
            snapshot_json=cfg.selected_options_json,
            total_price_inr=cfg.total_price_inr,
        )
    )
    db.add(
        AuditRecord(
            user_id=user.id,
            action="create_configuration",
            entity_type="saved_configuration",
            entity_id=str(cfg.id),
            details_json={"vehicle": vehicle.slug, "total_inr": cfg.total_price_inr},
        )
    )
    db.commit()

    saved = (
        db.query(SavedConfiguration)
        .options(joinedload(SavedConfiguration.vehicle), joinedload(SavedConfiguration.variant))
        .filter(SavedConfiguration.id == cfg.id)
        .one()
    )
    return _to_saved_out(saved)


@router.get("/garage/{config_id}", response_model=SavedConfigOut)
def get_saved_configuration(
    config_id: int,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> SavedConfigOut:
    cfg = (
        db.query(SavedConfiguration)
        .options(joinedload(SavedConfiguration.vehicle), joinedload(SavedConfiguration.variant))
        .filter(SavedConfiguration.id == config_id)
        .first()
    )
    if not cfg:
        raise HTTPException(status_code=404, detail="Saved configuration not found")
    is_admin = user and user.role and user.role.name == "admin"
    if not cfg.is_public and (user is None or (cfg.user_id != user.id and not is_admin)):
        raise HTTPException(status_code=403, detail="Access denied to private configuration")
    return _to_saved_out(cfg)


@router.get("/shared/{share_token}", response_model=SavedConfigOut)
def get_shared_configuration(share_token: str, db: Session = Depends(get_db)) -> SavedConfigOut:
    cfg = (
        db.query(SavedConfiguration)
        .options(joinedload(SavedConfiguration.vehicle), joinedload(SavedConfiguration.variant))
        .filter(SavedConfiguration.share_token == share_token)
        .first()
    )
    if not cfg:
        raise HTTPException(status_code=404, detail="Shared configuration not found")
    return _to_saved_out(cfg)


@router.patch("/garage/{config_id}", response_model=SavedConfigOut)
def update_saved_configuration(
    config_id: int,
    payload: UpdateConfigRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavedConfigOut:
    cfg = (
        db.query(SavedConfiguration)
        .options(joinedload(SavedConfiguration.vehicle), joinedload(SavedConfiguration.variant))
        .filter(SavedConfiguration.id == config_id)
        .first()
    )
    if not cfg:
        raise HTTPException(status_code=404, detail="Saved configuration not found")
    if cfg.user_id != user.id and not (user.role and user.role.name == "admin"):
        raise HTTPException(status_code=403, detail="Not authorized to modify this configuration")

    if payload.name is not None:
        cfg.name = payload.name.strip()
    if payload.notes is not None:
        cfg.notes = payload.notes.strip()
    if payload.thumbnail_data_url is not None:
        cfg.thumbnail_data_url = payload.thumbnail_data_url
    if payload.is_public is not None:
        cfg.is_public = payload.is_public

    if payload.selected_options is not None or payload.selected_accessories is not None or payload.variant_id is not None:
        opts = payload.selected_options if payload.selected_options is not None else cfg.selected_options_json.get("options", {})
        accs = payload.selected_accessories if payload.selected_accessories is not None else cfg.selected_options_json.get("accessories", [])
        var_id = payload.variant_id if payload.variant_id is not None else cfg.variant_id
        pricing = validate_and_price_configuration(db, cfg.vehicle.slug, opts, accs, variant_id=var_id)
        if not pricing.compatibility_valid:
            raise HTTPException(status_code=422, detail="; ".join(pricing.compatibility_issues))

        cfg.variant_id = pricing.variant_id
        cfg.selected_options_json = {"options": opts, "accessories": accs}
        cfg.base_price_inr = pricing.base_price_inr + pricing.variant_delta_inr
        cfg.options_price_inr = pricing.options_price_inr
        cfg.accessories_price_inr = pricing.accessories_price_inr
        cfg.discount_inr = pricing.discount_inr
        cfg.total_price_inr = pricing.total_inr

        db.query(ConfigurationItem).filter(ConfigurationItem.configuration_id == cfg.id).delete()
        for item in pricing.items:
            db.add(
                ConfigurationItem(
                    configuration_id=cfg.id,
                    option_code=item.option_code,
                    option_name=item.name,
                    category_slug=item.category_slug,
                    unit_price_inr=item.net_price_inr,
                )
            )
        ver = db.query(ConfigurationSnapshot).filter(ConfigurationSnapshot.configuration_id == cfg.id).count() + 1
        db.add(
            ConfigurationSnapshot(
                configuration_id=cfg.id,
                version_number=ver,
                snapshot_json=cfg.selected_options_json,
                total_price_inr=cfg.total_price_inr,
            )
        )

    db.commit()
    db.refresh(cfg)
    return _to_saved_out(cfg)


@router.post("/garage/{config_id}/duplicate", response_model=SavedConfigOut, status_code=status.HTTP_201_CREATED)
def duplicate_saved_configuration(
    config_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavedConfigOut:
    src = db.query(SavedConfiguration).filter(SavedConfiguration.id == config_id).first()
    if not src:
        raise HTTPException(status_code=404, detail="Saved configuration not found")
    if src.user_id != user.id and not src.is_public:
        raise HTTPException(status_code=403, detail="Access denied")

    dup = SavedConfiguration(
        user_id=user.id,
        vehicle_id=src.vehicle_id,
        variant_id=src.variant_id,
        name=f"{src.name} (Copy)",
        notes=src.notes,
        selected_options_json=src.selected_options_json,
        base_price_inr=src.base_price_inr,
        options_price_inr=src.options_price_inr,
        accessories_price_inr=src.accessories_price_inr,
        discount_inr=src.discount_inr,
        tax_inr=src.tax_inr,
        total_price_inr=src.total_price_inr,
        currency=src.currency,
        thumbnail_data_url=src.thumbnail_data_url,
        share_token=uuid.uuid4().hex[:16],
        is_public=False,
    )
    db.add(dup)
    db.commit()

    saved = (
        db.query(SavedConfiguration)
        .options(joinedload(SavedConfiguration.vehicle), joinedload(SavedConfiguration.variant))
        .filter(SavedConfiguration.id == dup.id)
        .one()
    )
    return _to_saved_out(saved)


@router.delete("/garage/{config_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved_configuration(
    config_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    cfg = db.query(SavedConfiguration).filter(SavedConfiguration.id == config_id).first()
    if not cfg:
        raise HTTPException(status_code=404, detail="Saved configuration not found")
    if cfg.user_id != user.id and not (user.role and user.role.name == "admin"):
        raise HTTPException(status_code=403, detail="Not authorized to delete this configuration")
    db.delete(cfg)
    db.commit()
