from __future__ import annotations

import uuid
from pathlib import Path

import trimesh
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from ..auth import require_admin
from ..config import get_settings
from ..database import get_db
from ..models import (
    Asset3D,
    AuditRecord,
    CompatibilityRule,
    ConfigurationItem,
    CustomizationCategory,
    CustomizationOption,
    ModelComponent,
    SavedConfiguration,
    User,
    Vehicle,
)
from ..schemas import (
    AdminCompatibilityCreate,
    AdminOptionCreate,
    AdminVehicleCreate,
    Asset3DOut,
    CompatibilityRuleOut,
    ComponentMappingUpdate,
    CustomizationOptionOut,
    VehicleOut,
)

router = APIRouter(prefix="/api/admin", tags=["admin"])

REQUIRED_CORE_COMPONENTS = {
    "body_shell",
    "bonnet",
    "roof",
    "front_bumper",
    "rear_bumper",
    "front_grille",
    "wheel_fl",
    "wheel_fr",
    "wheel_rl",
    "wheel_rr",
    "interior_seats",
    "dashboard",
    "steering_wheel",
}


@router.get("/analytics")
def get_analytics(admin: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    total_configs = db.query(func.count(SavedConfiguration.id)).scalar() or 0
    total_vehicles = db.query(func.count(Vehicle.id)).scalar() or 0
    total_options = db.query(func.count(CustomizationOption.id)).scalar() or 0
    total_users = db.query(func.count(User.id)).scalar() or 0

    popular_vehicles = (
        db.query(Vehicle.name, Vehicle.slug, func.count(SavedConfiguration.id).label("builds"))
        .outerjoin(SavedConfiguration, SavedConfiguration.vehicle_id == Vehicle.id)
        .group_by(Vehicle.id)
        .order_by(func.count(SavedConfiguration.id).desc())
        .all()
    )

    popular_options = (
        db.query(
            ConfigurationItem.option_code,
            ConfigurationItem.option_name,
            ConfigurationItem.category_slug,
            func.count(ConfigurationItem.id).label("selections"),
        )
        .group_by(ConfigurationItem.option_code, ConfigurationItem.option_name, ConfigurationItem.category_slug)
        .order_by(func.count(ConfigurationItem.id).desc())
        .limit(10)
        .all()
    )

    category_usage = (
        db.query(ConfigurationItem.category_slug, func.count(ConfigurationItem.id).label("count"))
        .group_by(ConfigurationItem.category_slug)
        .order_by(func.count(ConfigurationItem.id).desc())
        .all()
    )

    price_rows = db.query(SavedConfiguration.total_price_inr).all()
    prices = [float(r[0]) for r in price_rows]
    avg_price = round(sum(prices) / len(prices), 2) if prices else 0.0

    return {
        "summary": {
            "saved_configurations": total_configs,
            "published_vehicles": total_vehicles,
            "catalog_options": total_options,
            "registered_users": total_users,
            "average_build_inr": avg_price,
        },
        "popular_vehicles": [{"name": n, "slug": s, "builds": b} for n, s, b in popular_vehicles],
        "most_selected_options": [
            {"option_code": c, "name": n, "category": cat, "selections": cnt}
            for c, n, cat, cnt in popular_options
        ],
        "category_usage": [{"category": cat, "count": cnt} for cat, cnt in category_usage],
        "price_distribution": prices,
    }


@router.post("/vehicles", response_model=VehicleOut, status_code=status.HTTP_201_CREATED)
def create_vehicle(
    payload: AdminVehicleCreate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> VehicleOut:
    if db.query(Vehicle).filter(Vehicle.slug == payload.slug).first():
        raise HTTPException(status_code=400, detail="Vehicle slug already exists")
    v = Vehicle(
        slug=payload.slug.strip().lower(),
        name=payload.name.strip(),
        category=payload.category,
        tagline=payload.tagline,
        description=payload.description,
        base_price_inr=payload.base_price_inr,
        is_published=payload.is_published,
        hero_badge=payload.hero_badge,
    )
    db.add(v)
    db.add(AuditRecord(user_id=admin.id, action="create_vehicle", entity_type="vehicle", entity_id=v.slug))
    db.commit()
    db.refresh(v)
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
    )


@router.patch("/vehicles/{slug}", response_model=VehicleOut)
def update_vehicle(
    slug: str,
    payload: dict,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> VehicleOut:
    v = db.query(Vehicle).filter(Vehicle.slug == slug).first()
    if not v:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    for field in ("name", "category", "tagline", "description", "base_price_inr", "is_published", "hero_badge"):
        if field in payload:
            setattr(v, field, payload[field])
    db.add(AuditRecord(user_id=admin.id, action="update_vehicle", entity_type="vehicle", entity_id=v.slug))
    db.commit()
    db.refresh(v)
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
    )


@router.post("/options", response_model=CustomizationOptionOut, status_code=status.HTTP_201_CREATED)
def create_option(
    payload: AdminOptionCreate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> CustomizationOptionOut:
    if db.query(CustomizationOption).filter(CustomizationOption.option_code == payload.option_code).first():
        raise HTTPException(status_code=400, detail="Option code already exists")
    cat = db.query(CustomizationCategory).filter(CustomizationCategory.slug == payload.category_slug).first()
    if not cat:
        raise HTTPException(status_code=404, detail=f"Category '{payload.category_slug}' not found")
    opt = CustomizationOption(
        option_code=payload.option_code.strip(),
        category_id=cat.id,
        sub_category=payload.sub_category,
        name=payload.name,
        description=payload.description,
        price_inr=payload.price_inr,
        preview_hex=payload.preview_hex,
        material_params_json=payload.material_params_json,
        component_targets_json=payload.component_targets_json,
        vehicle_categories_json=payload.vehicle_categories_json,
        is_available=payload.is_available,
        is_default=payload.is_default,
    )
    db.add(opt)
    db.add(AuditRecord(user_id=admin.id, action="create_option", entity_type="option", entity_id=opt.option_code))
    db.commit()
    db.refresh(opt)
    res = CustomizationOptionOut.model_validate(opt)
    res.category_slug = cat.slug
    res.group_name = cat.group_name
    return res


@router.patch("/options/{option_code}", response_model=CustomizationOptionOut)
def update_option(
    option_code: str,
    payload: dict,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> CustomizationOptionOut:
    opt = (
        db.query(CustomizationOption)
        .options(joinedload(CustomizationOption.category))
        .filter(CustomizationOption.option_code == option_code)
        .first()
    )
    if not opt:
        raise HTTPException(status_code=404, detail="Option not found")
    for field in ("name", "description", "price_inr", "preview_hex", "is_available", "component_targets_json", "material_params_json"):
        if field in payload:
            setattr(opt, field, payload[field])
    db.commit()
    db.refresh(opt)
    res = CustomizationOptionOut.model_validate(opt)
    res.category_slug = opt.category.slug if opt.category else ""
    res.group_name = opt.category.group_name if opt.category else ""
    return res


@router.post("/compatibility", response_model=CompatibilityRuleOut, status_code=status.HTTP_201_CREATED)
def create_compatibility_rule(
    payload: AdminCompatibilityCreate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> CompatibilityRuleOut:
    rule = CompatibilityRule(
        rule_type=payload.rule_type,
        source_option_code=payload.source_option_code,
        target_option_code=payload.target_option_code,
        message=payload.message,
        is_active=True,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return CompatibilityRuleOut.model_validate(rule)


@router.get("/assets/{vehicle_slug}/validate")
def validate_vehicle_asset(
    vehicle_slug: str,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    v = db.query(Vehicle).filter(Vehicle.slug == vehicle_slug).first()
    if not v:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    asset = (
        db.query(Asset3D)
        .options(joinedload(Asset3D.components))
        .filter(Asset3D.vehicle_id == v.id, Asset3D.is_active.is_(True))
        .first()
    )
    if not asset:
        return {"valid": False, "missing_components": sorted(REQUIRED_CORE_COMPONENTS), "node_count": 0}

    present = {c.component_id for c in asset.components}
    missing = sorted(REQUIRED_CORE_COMPONENTS - present)
    return {
        "valid": len(missing) == 0,
        "asset_id": asset.id,
        "version": asset.version,
        "file_path": asset.file_path,
        "node_count": asset.node_count,
        "missing_components": missing,
        "present_components": sorted(present),
    }


@router.post("/assets/{vehicle_slug}/upload", response_model=Asset3DOut)
async def upload_vehicle_asset(
    vehicle_slug: str,
    version: str = Form("1.1.0"),
    license_info: str = Form("Custom Uploaded Asset"),
    file: UploadFile = File(...),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Asset3DOut:
    settings = get_settings()
    v = db.query(Vehicle).filter(Vehicle.slug == vehicle_slug).first()
    if not v:
        raise HTTPException(status_code=404, detail="Vehicle not found")

    ext = Path(file.filename or "").suffix.lower()
    if ext not in (".glb", ".gltf"):
        raise HTTPException(status_code=400, detail="Only .glb and .gltf 3D asset files are allowed")

    raw = await file.read()
    max_bytes = settings.MAX_ASSET_UPLOAD_MB * 1024 * 1024
    if len(raw) == 0 or len(raw) > max_bytes:
        raise HTTPException(status_code=400, detail=f"Asset file size must be between 1 byte and {settings.MAX_ASSET_UPLOAD_MB} MB")

    upload_dir = settings.models_dir / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    safe_name = f"{v.slug}-{uuid.uuid4().hex[:8]}{ext}"
    dest = upload_dir / safe_name
    dest.write_bytes(raw)

    try:
        scene = trimesh.load(dest, force="scene")
        nodes = list(scene.geometry.keys())
    except Exception as exc:
        dest.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=f"Invalid 3D glTF/GLB geometry: {exc}") from exc

    # Deactivate old active assets for this vehicle
    db.query(Asset3D).filter(Asset3D.vehicle_id == v.id, Asset3D.is_active.is_(True)).update({"is_active": False})

    asset = Asset3D(
        vehicle_id=v.id,
        version=version,
        file_path=f"/assets/models/uploads/{safe_name}",
        format=ext.lstrip("."),
        license_info=license_info,
        node_count=len(nodes),
        hierarchy_json=nodes,
        camera_presets_json={},
        is_active=True,
    )
    db.add(asset)
    db.flush()

    for n in nodes:
        db.add(
            ModelComponent(
                asset_id=asset.id,
                component_id=n,
                node_name=n,
                display_name=n.replace("_", " ").title(),
                material_slot="paint" if "body" in n or "bonnet" in n else "component",
                is_required=n in REQUIRED_CORE_COMPONENTS,
            )
        )
    db.add(AuditRecord(user_id=admin.id, action="upload_asset", entity_type="asset_3d", entity_id=str(asset.id)))
    db.commit()

    loaded = db.query(Asset3D).options(joinedload(Asset3D.components)).filter(Asset3D.id == asset.id).one()
    return Asset3DOut.model_validate(loaded)


@router.put("/assets/{asset_id}/mappings", response_model=Asset3DOut)
def update_component_mappings(
    asset_id: int,
    payload: ComponentMappingUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Asset3DOut:
    asset = db.query(Asset3D).filter(Asset3D.id == asset_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    db.query(ModelComponent).filter(ModelComponent.asset_id == asset.id).delete()
    for m in payload.mappings:
        db.add(
            ModelComponent(
                asset_id=asset.id,
                component_id=str(m["component_id"]),
                node_name=str(m["node_name"]),
                display_name=str(m.get("display_name") or m["component_id"]),
                material_slot=str(m.get("material_slot") or "component"),
                is_required=bool(m.get("is_required", True)),
            )
        )
    db.commit()
    loaded = db.query(Asset3D).options(joinedload(Asset3D.components)).filter(Asset3D.id == asset.id).one()
    return Asset3DOut.model_validate(loaded)
