import type {
  AssistantResponse,
  CompatibilityRule,
  CustomizationCategory,
  CustomizationOption,
  PhotographyCapture,
  PricingBreakdown,
  SavedConfiguration,
  User,
  UserPreference,
  Vehicle,
} from "../types";

const TOKEN_KEY = "motreva_jwt_token";

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getStoredToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(path, { ...init, headers });
  if (res.status === 204) {
    return undefined as unknown as T;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<{ access_token: string; user: User }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, full_name: string, password: string) =>
    request<{ access_token: string; user: User }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, full_name, password }),
    }),
  me: () => request<User>("/api/auth/me"),
  updatePreferences: (prefs: Partial<UserPreference>) =>
    request<UserPreference>("/api/auth/preferences", {
      method: "PATCH",
      body: JSON.stringify(prefs),
    }),

  // Catalog
  getVehicles: (params?: { category?: string; search?: string; sort?: string; include_unpublished?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set("category", params.category);
    if (params?.search) qs.set("search", params.search);
    if (params?.sort) qs.set("sort", params.sort);
    if (params?.include_unpublished) qs.set("include_unpublished", "true");
    const q = qs.toString();
    return request<Vehicle[]>(`/api/catalog/vehicles${q ? `?${q}` : ""}`);
  },
  getVehicle: (slug: string) => request<Vehicle>(`/api/catalog/vehicles/${slug}`),
  getCategories: () => request<CustomizationCategory[]>("/api/catalog/categories"),
  getOptions: (vehicleCategory?: string) => {
    const qs = vehicleCategory ? `?vehicle_category=${encodeURIComponent(vehicleCategory)}` : "";
    return request<CustomizationOption[]>(`/api/catalog/options${qs}`);
  },
  getCompatibilityRules: () => request<CompatibilityRule[]>("/api/catalog/compatibility"),

  // Configurator & Pricing
  calculatePrice: (payload: {
    vehicle_slug: string;
    variant_id?: number | null;
    selected_options: Record<string, string>;
    selected_accessories: string[];
    currency?: string;
    include_tax?: boolean;
  }) =>
    request<PricingBreakdown>("/api/configurator/price", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Garage
  listGarage: () => request<SavedConfiguration[]>("/api/configurator/garage"),
  getSavedConfig: (id: number) => request<SavedConfiguration>(`/api/configurator/garage/${id}`),
  getSharedConfig: (token: string) => request<SavedConfiguration>(`/api/configurator/shared/${token}`),
  saveConfiguration: (payload: {
    vehicle_slug: string;
    variant_id?: number | null;
    name: string;
    notes?: string;
    selected_options: Record<string, string>;
    selected_accessories: string[];
    currency?: string;
    thumbnail_data_url?: string | null;
    is_public?: boolean;
  }) =>
    request<SavedConfiguration>("/api/configurator/garage", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateConfiguration: (id: number, payload: Record<string, unknown>) =>
    request<SavedConfiguration>(`/api/configurator/garage/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  duplicateConfiguration: (id: number) =>
    request<SavedConfiguration>(`/api/configurator/garage/${id}/duplicate`, { method: "POST" }),
  deleteConfiguration: (id: number) =>
    request<void>(`/api/configurator/garage/${id}`, { method: "DELETE" }),

  // Photography
  listCaptures: () => request<PhotographyCapture[]>("/api/photography/captures"),
  saveCapture: (payload: {
    vehicle_slug: string;
    title: string;
    environment_preset: string;
    camera_preset: string;
    resolution: string;
    image_data_url: string;
  }) =>
    request<PhotographyCapture>("/api/photography/captures", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteCapture: (id: number) => request<void>(`/api/photography/captures/${id}`, { method: "DELETE" }),

  // AI Design Assistant
  getAssistantStatus: () => request<{ ai_configured: boolean; provider: string | null; message: string }>("/api/assistant/status"),
  suggestConfiguration: (payload: {
    vehicle_slug: string;
    prompt: string;
    current_options: Record<string, string>;
    mode?: string;
  }) =>
    request<AssistantResponse>("/api/assistant/suggest", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Admin
  getAdminAnalytics: () => request<any>("/api/admin/analytics"),
  createVehicle: (payload: any) =>
    request<Vehicle>("/api/admin/vehicles", { method: "POST", body: JSON.stringify(payload) }),
  updateVehicle: (slug: string, payload: any) =>
    request<Vehicle>(`/api/admin/vehicles/${slug}`, { method: "PATCH", body: JSON.stringify(payload) }),
  createOption: (payload: any) =>
    request<CustomizationOption>("/api/admin/options", { method: "POST", body: JSON.stringify(payload) }),
  updateOption: (optionCode: string, payload: any) =>
    request<CustomizationOption>(`/api/admin/options/${optionCode}`, { method: "PATCH", body: JSON.stringify(payload) }),
  createCompatibilityRule: (payload: any) =>
    request<CompatibilityRule>("/api/admin/compatibility", { method: "POST", body: JSON.stringify(payload) }),
  validateAsset: (vehicleSlug: string) => request<any>(`/api/admin/assets/${vehicleSlug}/validate`),
  uploadAsset: (vehicleSlug: string, formData: FormData) =>
    request<any>(`/api/admin/assets/${vehicleSlug}/upload`, { method: "POST", body: formData }),
  updateAssetMappings: (assetId: number, mappings: any[]) =>
    request<any>(`/api/admin/assets/${assetId}/mappings`, {
      method: "PUT",
      body: JSON.stringify({ mappings }),
    }),
};
