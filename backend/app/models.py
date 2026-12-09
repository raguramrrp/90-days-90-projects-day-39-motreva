from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    description: Mapped[str] = mapped_column(String(255), default="")

    users: Mapped[list["User"]] = relationship(back_populates="role")


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    role: Mapped["Role"] = relationship(back_populates="users")
    preferences: Mapped[Optional["UserPreference"]] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    configurations: Mapped[list["SavedConfiguration"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    captures: Mapped[list["PhotographyCapture"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class UserPreference(Base):
    __tablename__ = "user_preferences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True)
    currency: Mapped[str] = mapped_column(String(10), default="INR")
    render_quality: Mapped[str] = mapped_column(String(20), default="high")  # high | adaptive
    auto_rotate: Mapped[bool] = mapped_column(Boolean, default=False)
    show_fps: Mapped[bool] = mapped_column(Boolean, default=False)

    user: Mapped["User"] = relationship(back_populates="preferences")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(60), index=True, nullable=False)  # SUV, Sedan, Coupe, Electric, Hatchback
    tagline: Mapped[str] = mapped_column(String(200), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    base_price_inr: Mapped[float] = mapped_column(Float, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    hero_badge: Mapped[str] = mapped_column(String(60), default="Atelier Series")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    variants: Mapped[list["VehicleVariant"]] = relationship(back_populates="vehicle", cascade="all, delete-orphan")
    specifications: Mapped[list["VehicleSpecification"]] = relationship(back_populates="vehicle", cascade="all, delete-orphan")
    assets: Mapped[list["Asset3D"]] = relationship(back_populates="vehicle", cascade="all, delete-orphan")


class VehicleVariant(Base):
    __tablename__ = "vehicle_variants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    powertrain: Mapped[str] = mapped_column(String(120), nullable=False)
    power_hp: Mapped[int] = mapped_column(Integer, default=350)
    torque_nm: Mapped[int] = mapped_column(Integer, default=520)
    zero_to_hundred: Mapped[str] = mapped_column(String(20), default="4.8 s")
    range_or_mileage: Mapped[str] = mapped_column(String(40), default="12.4 km/l")
    drivetrain: Mapped[str] = mapped_column(String(40), default="AWD")
    price_delta_inr: Mapped[float] = mapped_column(Float, default=0.0)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)

    vehicle: Mapped["Vehicle"] = relationship(back_populates="variants")


class VehicleSpecification(Base):
    __tablename__ = "vehicle_specifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"), index=True)
    spec_group: Mapped[str] = mapped_column(String(60), nullable=False)
    spec_key: Mapped[str] = mapped_column(String(80), nullable=False)
    spec_value: Mapped[str] = mapped_column(String(120), nullable=False)

    vehicle: Mapped["Vehicle"] = relationship(back_populates="specifications")


class Asset3D(Base):
    __tablename__ = "assets_3d"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"), index=True)
    version: Mapped[str] = mapped_column(String(30), default="1.0.0")
    file_path: Mapped[str] = mapped_column(String(255), nullable=False)
    format: Mapped[str] = mapped_column(String(20), default="glb")
    license_info: Mapped[str] = mapped_column(String(255), default="MIT — Original MOTRÉVA Parametric Model")
    node_count: Mapped[int] = mapped_column(Integer, default=0)
    hierarchy_json: Mapped[list] = mapped_column(JSON, default=list)
    camera_presets_json: Mapped[dict] = mapped_column(JSON, default=dict)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    vehicle: Mapped["Vehicle"] = relationship(back_populates="assets")
    components: Mapped[list["ModelComponent"]] = relationship(back_populates="asset", cascade="all, delete-orphan")


class ModelComponent(Base):
    __tablename__ = "model_components"
    __table_args__ = (UniqueConstraint("asset_id", "component_id", name="uq_asset_component"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    asset_id: Mapped[int] = mapped_column(ForeignKey("assets_3d.id", ondelete="CASCADE"), index=True)
    component_id: Mapped[str] = mapped_column(String(80), nullable=False)
    node_name: Mapped[str] = mapped_column(String(120), nullable=False)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    material_slot: Mapped[str] = mapped_column(String(80), default="standard")
    is_required: Mapped[bool] = mapped_column(Boolean, default=True)

    asset: Mapped["Asset3D"] = relationship(back_populates="components")


class CustomizationCategory(Base):
    __tablename__ = "customization_categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(60), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    group_name: Mapped[str] = mapped_column(String(60), nullable=False)  # exterior | interior | wheels | accessories | details
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    icon_name: Mapped[str] = mapped_column(String(40), default="sliders")

    options: Mapped[list["CustomizationOption"]] = relationship(back_populates="category", cascade="all, delete-orphan")


class CustomizationOption(Base):
    __tablename__ = "customization_options"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    option_code: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    category_id: Mapped[int] = mapped_column(ForeignKey("customization_categories.id", ondelete="CASCADE"), index=True)
    sub_category: Mapped[str] = mapped_column(String(60), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(String(255), default="")
    price_inr: Mapped[float] = mapped_column(Float, default=0.0)
    preview_hex: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    material_params_json: Mapped[dict] = mapped_column(JSON, default=dict)
    component_targets_json: Mapped[list] = mapped_column(JSON, default=list)
    vehicle_categories_json: Mapped[list] = mapped_column(JSON, default=list)  # empty list = compatible with all
    is_available: Mapped[bool] = mapped_column(Boolean, default=True)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    tax_class: Mapped[str] = mapped_column(String(40), default="standard_gst")

    category: Mapped["CustomizationCategory"] = relationship(back_populates="options")
    price_overrides: Mapped[list["OptionPrice"]] = relationship(back_populates="option", cascade="all, delete-orphan")


class OptionPrice(Base):
    __tablename__ = "option_prices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    option_id: Mapped[int] = mapped_column(ForeignKey("customization_options.id", ondelete="CASCADE"), index=True)
    vehicle_id: Mapped[Optional[int]] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=True)
    price_inr: Mapped[float] = mapped_column(Float, nullable=False)
    discount_inr: Mapped[float] = mapped_column(Float, default=0.0)
    effective_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    option: Mapped["CustomizationOption"] = relationship(back_populates="price_overrides")


class CompatibilityRule(Base):
    __tablename__ = "compatibility_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    rule_type: Mapped[str] = mapped_column(String(20), nullable=False)  # requires | excludes
    source_option_code: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    target_option_code: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    message: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class SavedConfiguration(Base):
    __tablename__ = "saved_configurations"
    __table_args__ = (Index("ix_saved_configs_user_created", "user_id", "created_at"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id"), index=True)
    variant_id: Mapped[Optional[int]] = mapped_column(ForeignKey("vehicle_variants.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="")
    selected_options_json: Mapped[dict] = mapped_column(JSON, default=dict)
    base_price_inr: Mapped[float] = mapped_column(Float, nullable=False)
    options_price_inr: Mapped[float] = mapped_column(Float, default=0.0)
    accessories_price_inr: Mapped[float] = mapped_column(Float, default=0.0)
    discount_inr: Mapped[float] = mapped_column(Float, default=0.0)
    tax_inr: Mapped[float] = mapped_column(Float, default=0.0)
    total_price_inr: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR")
    thumbnail_data_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    share_token: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    user: Mapped["User"] = relationship(back_populates="configurations")
    vehicle: Mapped["Vehicle"] = relationship()
    variant: Mapped[Optional["VehicleVariant"]] = relationship()
    items: Mapped[list["ConfigurationItem"]] = relationship(back_populates="configuration", cascade="all, delete-orphan")
    snapshots: Mapped[list["ConfigurationSnapshot"]] = relationship(back_populates="configuration", cascade="all, delete-orphan")


class ConfigurationItem(Base):
    __tablename__ = "configuration_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    configuration_id: Mapped[int] = mapped_column(ForeignKey("saved_configurations.id", ondelete="CASCADE"), index=True)
    option_code: Mapped[str] = mapped_column(String(80), nullable=False)
    option_name: Mapped[str] = mapped_column(String(120), nullable=False)
    category_slug: Mapped[str] = mapped_column(String(60), nullable=False)
    unit_price_inr: Mapped[float] = mapped_column(Float, default=0.0)

    configuration: Mapped["SavedConfiguration"] = relationship(back_populates="items")


class ConfigurationSnapshot(Base):
    __tablename__ = "configuration_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    configuration_id: Mapped[int] = mapped_column(ForeignKey("saved_configurations.id", ondelete="CASCADE"), index=True)
    version_number: Mapped[int] = mapped_column(Integer, default=1)
    snapshot_json: Mapped[dict] = mapped_column(JSON, default=dict)
    total_price_inr: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    configuration: Mapped["SavedConfiguration"] = relationship(back_populates="snapshots")


class ComparisonRecord(Base):
    __tablename__ = "comparison_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    left_config_json: Mapped[dict] = mapped_column(JSON, default=dict)
    right_config_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PhotographyCapture(Base):
    __tablename__ = "photography_captures"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    environment_preset: Mapped[str] = mapped_column(String(60), default="luxury-showroom")
    camera_preset: Mapped[str] = mapped_column(String(60), default="three-quarter")
    resolution: Mapped[str] = mapped_column(String(30), default="1920x1080")
    image_data_url: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    user: Mapped["User"] = relationship(back_populates="captures")
    vehicle: Mapped["Vehicle"] = relationship()


class AuditRecord(Base):
    __tablename__ = "audit_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action: Mapped[str] = mapped_column(String(80), nullable=False)
    entity_type: Mapped[str] = mapped_column(String(60), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(80), default="")
    details_json: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
