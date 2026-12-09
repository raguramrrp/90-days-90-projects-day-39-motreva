from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import Asset3D, CompatibilityRule, CustomizationCategory, CustomizationOption, Vehicle
from ..schemas import (
    Asset3DOut,
    CompatibilityRuleOut,
    CustomizationCategoryOut,
    CustomizationOptionOut,
    VehicleOut,
)

router = APIRouter(prefix="/api/catalog", tags=["catalog"])


def _vehicle_to_out(v: Vehicle) -> VehicleOut:
    active_asset = next((a for a in v.assets if a.is_active), None)
    return VehicleOut(
        id=v.id,
        slug=v.slug,
        name=v.name,
        category=v.category,
        tagline=v.tagline,
        description=v.description,
        base_price_inr=v.base_price_inr,
        is_published=v.is_published,
        hero_badge=v.hero_badge,
        variants=v.variants,
        specifications=v.specifications,
        active_asset=Asset3DOut.model_validate(active_asset) if active_asset else None,
    )


@router.get("/vehicles", response_model=list[VehicleOut])
def list_vehicles(
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    sort: str = Query("featured"),
    include_unpublished: bool = Query(False),
    db: Session = Depends(get_db),
) -> list[VehicleOut]:
    query = db.query(Vehicle).options(
        joinedload(Vehicle.variants),
        joinedload(Vehicle.specifications),
        joinedload(Vehicle.assets).joinedload(Asset3D.components),
    )
    if not include_unpublished:
        query = query.filter(Vehicle.is_published.is_(True))
    if category and category.lower() != "all":
        query = query.filter(Vehicle.category.ilike(category))
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            Vehicle.name.ilike(term) | Vehicle.tagline.ilike(term) | Vehicle.category.ilike(term)
        )

    if sort == "price_asc":
        query = query.order_by(Vehicle.base_price_inr.asc())
    elif sort == "price_desc":
        query = query.order_by(Vehicle.base_price_inr.desc())
    else:
        query = query.order_by(Vehicle.id.asc())

    return [_vehicle_to_out(v) for v in query.all()]


@router.get("/vehicles/{slug}", response_model=VehicleOut)
def get_vehicle(slug: str, db: Session = Depends(get_db)) -> VehicleOut:
    v = (
        db.query(Vehicle)
        .options(
            joinedload(Vehicle.variants),
            joinedload(Vehicle.specifications),
            joinedload(Vehicle.assets).joinedload(Asset3D.components),
        )
        .filter(Vehicle.slug == slug)
        .first()
    )
    if not v:
        raise HTTPException(status_code=404, detail=f"Vehicle '{slug}' not found")
    return _vehicle_to_out(v)


@router.get("/categories", response_model=list[CustomizationCategoryOut])
def list_categories(db: Session = Depends(get_db)) -> list[CustomizationCategoryOut]:
    return db.query(CustomizationCategory).order_by(CustomizationCategory.sort_order.asc()).all()


@router.get("/options", response_model=list[CustomizationOptionOut])
def list_options(
    category_slug: Optional[str] = Query(None),
    vehicle_category: Optional[str] = Query(None),
    db: Session = Depends(get_db),
) -> list[CustomizationOptionOut]:
    query = db.query(CustomizationOption).options(joinedload(CustomizationOption.category))
    if category_slug:
        query = query.join(CustomizationCategory).filter(CustomizationCategory.slug == category_slug)
    rows = query.order_by(CustomizationOption.id.asc()).all()

    out: list[CustomizationOptionOut] = []
    for o in rows:
        if vehicle_category and o.vehicle_categories_json:
            allowed = [c.lower() for c in o.vehicle_categories_json]
            if vehicle_category.lower() not in allowed:
                continue
        item = CustomizationOptionOut.model_validate(o)
        item.category_slug = o.category.slug if o.category else ""
        item.group_name = o.category.group_name if o.category else ""
        out.append(item)
    return out


@router.get("/compatibility", response_model=list[CompatibilityRuleOut])
def list_compatibility_rules(db: Session = Depends(get_db)) -> list[CompatibilityRuleOut]:
    return db.query(CompatibilityRule).filter(CompatibilityRule.is_active.is_(True)).all()
