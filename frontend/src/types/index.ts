export interface UserPreference {
  currency: string;
  render_quality: "high" | "adaptive";
  auto_rotate: boolean;
  show_fps: boolean;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: "customer" | "admin";
  preferences?: UserPreference;
}

export interface VehicleVariant {
  id: number;
  name: string;
  powertrain: string;
  power_hp: number;
  torque_nm: number;
  zero_to_hundred: string;
  range_or_mileage: string;
  drivetrain: string;
  price_delta_inr: number;
  is_default: boolean;
}

export interface VehicleSpec {
  id: number;
  spec_group: string;
  spec_key: string;
  spec_value: string;
}

export interface ModelComponent {
  id: number;
  component_id: string;
  node_name: string;
  display_name: string;
  material_slot: string;
  is_required: boolean;
}

export interface Asset3D {
  id: number;
  vehicle_id: number;
  version: string;
  file_path: string;
  format: string;
  license_info: string;
  node_count: number;
  hierarchy_json: string[];
  camera_presets_json: Record<string, { pos: [number, number, number]; target: [number, number, number] }>;
  is_active: boolean;
  components: ModelComponent[];
}

export interface Vehicle {
  id: number;
  slug: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  base_price_inr: number;
  is_published: boolean;
  hero_badge: string;
  variants: VehicleVariant[];
  specifications: VehicleSpec[];
  active_asset: Asset3D | null;
}

export interface CustomizationCategory {
  id: number;
  slug: string;
  name: string;
  group_name: "exterior" | "interior" | "wheels" | "accessories" | "details";
  sort_order: number;
  icon_name: string;
}

export interface CustomizationOption {
  id: number;
  option_code: string;
  category_id: number;
  category_slug: string;
  group_name: string;
  sub_category: string;
  name: string;
  description: string;
  price_inr: number;
  preview_hex: string | null;
  material_params_json: Record<string, unknown>;
  component_targets_json: string[];
  vehicle_categories_json: string[];
  is_available: boolean;
  is_default: boolean;
  tax_class: string;
}

export interface CompatibilityRule {
  id: number;
  rule_type: "requires" | "excludes";
  source_option_code: string;
  target_option_code: string;
  message: string;
  is_active: boolean;
}

export interface PricedItem {
  option_code: string;
  name: string;
  category_slug: string;
  sub_category: string;
  price_inr: number;
  discount_inr: number;
  net_price_inr: number;
}

export interface PricingBreakdown {
  vehicle_slug: string;
  vehicle_name: string;
  variant_id: number | null;
  variant_name: string;
  currency: string;
  currency_rate: number;
  base_price_inr: number;
  variant_delta_inr: number;
  options_price_inr: number;
  accessories_price_inr: number;
  discount_inr: number;
  subtotal_inr: number;
  tax_inr: number;
  total_inr: number;
  display_total_inr: number;
  items: PricedItem[];
  compatibility_valid: boolean;
  compatibility_issues: string[];
  auto_applied_requirements: string[];
  pricing_disclaimer: string;
}

export interface SavedConfiguration {
  id: number;
  user_id: number;
  vehicle_id: number;
  vehicle_slug: string;
  vehicle_name: string;
  variant_id: number | null;
  variant_name: string;
  name: string;
  notes: string;
  selected_options_json: {
    options: Record<string, string>;
    accessories: string[];
  };
  base_price_inr: number;
  options_price_inr: number;
  accessories_price_inr: number;
  discount_inr: number;
  tax_inr: number;
  total_price_inr: number;
  currency: string;
  thumbnail_data_url: string | null;
  share_token: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface PhotographyCapture {
  id: number;
  vehicle_id: number;
  vehicle_name: string;
  title: string;
  environment_preset: string;
  camera_preset: string;
  resolution: string;
  image_data_url: string;
  created_at: string;
}

export interface AssistantResponse {
  ai_configured: boolean;
  provider: string | null;
  mode_used: string;
  status_message: string;
  explanation: string;
  proposed_options: Record<string, string>;
  proposed_accessories: string[];
  price_delta_inr: number;
  estimated_total_inr: number;
  compatibility_issues: string[];
}

export type CameraPresetKey =
  | "three_quarter"
  | "front"
  | "side"
  | "rear"
  | "interior"
  | "top"
  | "detail"
  | "free";

export type EnvironmentPresetKey =
  | "luxury-showroom"
  | "studio"
  | "daylight"
  | "sunset"
  | "night"
  | "neutral";
