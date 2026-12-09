from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, Field


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserOut"


class UserPreferenceOut(BaseModel):
    currency: str = "INR"
    render_quality: str = "high"
    auto_rotate: bool = False
    show_fps: bool = False

    model_config = {"from_attributes": True}


class UserPreferenceUpdate(BaseModel):
    currency: Optional[str] = None
    render_quality: Optional[str] = None
    auto_rotate: Optional[bool] = None
    show_fps: Optional[bool] = None


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    preferences: Optional[UserPreferenceOut] = None

    model_config = {"from_attributes": True}


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=4, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str
    password: str


class VehicleVariantOut(BaseModel):
    id: int
    name: str
    powertrain: str
    power_hp: int
    torque_nm: int
    zero_to_hundred: str
    range_or_mileage: str
    drivetrain: str
    price_delta_inr: float
    is_default: bool

    model_config = {"from_attributes": True}


class VehicleSpecOut(BaseModel):
    id: int
    spec_group: str
    spec_key: str
    spec_value: str

    model_config = {"from_attributes": True}


class ModelComponentOut(BaseModel):
    id: int
    component_id: str
    node_name: str
    display_name: str
    material_slot: str
    is_required: bool

    model_config = {"from_attributes": True}


class Asset3DOut(BaseModel):
    id: int
    vehicle_id: int
    version: str
    file_path: str
    format: str
    license_info: str
    node_count: int
    hierarchy_json: list[Any]
    camera_presets_json: dict[str, Any]
    is_active: bool
    components: list[ModelComponentOut] = []

    model_config = {"from_attributes": True}


class VehicleOut(BaseModel):
    id: int
    slug: str
    name: str
    category: str
    tagline: str
    description: str
    base_price_inr: float
    is_published: bool
    hero_badge: str
    variants: list[VehicleVariantOut] = []
    specifications: list[VehicleSpecOut] = []
    active_asset: Optional[Asset3DOut] = None

    model_config = {"from_attributes": True}


class CustomizationCategoryOut(BaseModel):
    id: int
    slug: str
    name: str
    group_name: str
    sort_order: int
    icon_name: str

    model_config = {"from_attributes": True}


class CustomizationOptionOut(BaseModel):
    id: int
    option_code: str
    category_id: int
    category_slug: str = ""
    group_name: str = ""
    sub_category: str
    name: str
    description: str
    price_inr: float
    preview_hex: Optional[str] = None
    material_params_json: dict[str, Any] = {}
    component_targets_json: list[str] = []
    vehicle_categories_json: list[str] = []
    is_available: bool
    is_default: bool
    tax_class: str

    model_config = {"from_attributes": True}


class CompatibilityRuleOut(BaseModel):
    id: int
    rule_type: str
    source_option_code: str
    target_option_code: str
    message: str
    is_active: bool

    model_config = {"from_attributes": True}


class PricingRequest(BaseModel):
    vehicle_slug: str
    variant_id: Optional[int] = None
    selected_options: dict[str, str] = Field(default_factory=dict)
    selected_accessories: list[str] = Field(default_factory=list)
    currency: str = "INR"
    include_tax: bool = False


class PricedItemOut(BaseModel):
    option_code: str
    name: str
    category_slug: str
    sub_category: str
    price_inr: float
    discount_inr: float = 0.0
    net_price_inr: float


class PricingBreakdownOut(BaseModel):
    vehicle_slug: str
    vehicle_name: str
    variant_id: Optional[int]
    variant_name: str
    currency: str
    currency_rate: float
    base_price_inr: float
    variant_delta_inr: float
    options_price_inr: float
    accessories_price_inr: float
    discount_inr: float
    subtotal_inr: float
    tax_inr: float
    total_inr: float
    display_total_inr: float
    items: list[PricedItemOut]
    compatibility_valid: bool
    compatibility_issues: list[str]
    auto_applied_requirements: list[str] = []
    pricing_disclaimer: str = (
        "Illustrative MOTRÉVA Atelier catalogue pricing; not an official manufacturer invoice."
    )


class SaveConfigRequest(BaseModel):
    vehicle_slug: str
    variant_id: Optional[int] = None
    name: str = Field(..., min_length=2, max_length=120)
    notes: str = ""
    selected_options: dict[str, str] = Field(default_factory=dict)
    selected_accessories: list[str] = Field(default_factory=list)
    currency: str = "INR"
    thumbnail_data_url: Optional[str] = None
    is_public: bool = False


class UpdateConfigRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    notes: Optional[str] = None
    variant_id: Optional[int] = None
    selected_options: Optional[dict[str, str]] = None
    selected_accessories: Optional[list[str]] = None
    thumbnail_data_url: Optional[str] = None
    is_public: Optional[bool] = None


class SavedConfigOut(BaseModel):
    id: int
    user_id: int
    vehicle_id: int
    vehicle_slug: str
    vehicle_name: str
    variant_id: Optional[int]
    variant_name: str
    name: str
    notes: str
    selected_options_json: dict[str, Any]
    base_price_inr: float
    options_price_inr: float
    accessories_price_inr: float
    discount_inr: float
    tax_inr: float
    total_price_inr: float
    currency: str
    thumbnail_data_url: Optional[str]
    share_token: str
    is_public: bool
    created_at: datetime
    updated_at: datetime


class CaptureCreateRequest(BaseModel):
    vehicle_slug: str
    title: str = Field(..., min_length=2, max_length=120)
    environment_preset: str = "luxury-showroom"
    camera_preset: str = "three-quarter"
    resolution: str = "1920x1080"
    image_data_url: str


class CaptureOut(BaseModel):
    id: int
    vehicle_id: int
    vehicle_name: str = ""
    title: str
    environment_preset: str
    camera_preset: str
    resolution: str
    image_data_url: str
    created_at: datetime


class AssistantRequest(BaseModel):
    vehicle_slug: str
    prompt: str = Field(..., min_length=3, max_length=600)
    current_options: dict[str, str] = Field(default_factory=dict)
    mode: str = "auto"  # auto | catalog_matcher


class AssistantResponse(BaseModel):
    ai_configured: bool
    provider: Optional[str] = None
    mode_used: str
    status_message: str
    explanation: str
    proposed_options: dict[str, str] = {}
    proposed_accessories: list[str] = []
    price_delta_inr: float = 0.0
    estimated_total_inr: float = 0.0
    compatibility_issues: list[str] = []


class AdminVehicleCreate(BaseModel):
    slug: str = Field(..., min_length=2, max_length=80)
    name: str = Field(..., min_length=2, max_length=120)
    category: str
    tagline: str = ""
    description: str = ""
    base_price_inr: float = Field(..., gt=0)
    is_published: bool = True
    hero_badge: str = "Atelier Series"


class AdminOptionCreate(BaseModel):
    option_code: str = Field(..., min_length=2, max_length=80)
    category_slug: str
    sub_category: str
    name: str = Field(..., min_length=2, max_length=120)
    description: str = ""
    price_inr: float = Field(..., ge=0)
    preview_hex: Optional[str] = None
    material_params_json: dict[str, Any] = Field(default_factory=dict)
    component_targets_json: list[str] = Field(default_factory=list)
    vehicle_categories_json: list[str] = Field(default_factory=list)
    is_available: bool = True
    is_default: bool = False


class AdminCompatibilityCreate(BaseModel):
    rule_type: str = Field(..., pattern="^(requires|excludes)$")
    source_option_code: str
    target_option_code: str
    message: str


class ComponentMappingUpdate(BaseModel):
    mappings: list[dict[str, Any]]
