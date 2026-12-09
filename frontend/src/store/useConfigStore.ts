import { create } from "zustand";
import { api, getStoredToken, setStoredToken } from "../api/client";
import type {
  CameraPresetKey,
  CompatibilityRule,
  CustomizationOption,
  EnvironmentPresetKey,
  PricingBreakdown,
  SavedConfiguration,
  User,
  Vehicle,
} from "../types";

export interface ConfigSnapshot {
  variantId: number | null;
  selectedOptions: Record<string, string>;
  selectedAccessories: string[];
  customPaintHex: string | null;
}

export function buildDefaultOptions(options: CustomizationOption[]): Record<string, string> {
  const defaults: Record<string, string> = {};
  for (const o of options) {
    if (o.group_name !== "accessories" && o.is_default && !defaults[o.sub_category]) {
      defaults[o.sub_category] = o.option_code;
    }
  }
  return defaults;
}

// Reference Aurelia GT default signature (₹18,90,000 + ₹1,48,000 = ₹20,38,000)
export const SIGNATURE_AURELIA_OPTIONS: Record<string, string> = {
  paint: "paint_cosmic_black",
  finish: "finish_gloss",
  wrap: "wrap_none",
  protection: "ppf_none",
  body_kit: "bodykit_sport_aero",
  lighting: "light_matrix_5500k",
  roof_options: "roof_standard",
  wheel_design: "wheel_twin5_20",
  wheel_finish: "wfinish_gloss_black",
  tyre: "tyre_275_45_r20",
  caliper: "caliper_rosso_red",
  brake_disc: "disc_ventilated",
  seat_material: "seat_tan_nappa",
  stitching: "stitch_champagne",
  dash_trim: "dash_brushed_champagne",
  steering: "steer_nappa",
  ambient_light: "ambient_champagne",
  floor_mats: "mats_velvet",
  window_trim: "trim_chrome",
  window_tint: "glass_clear",
};

interface ConfigState {
  user: User | null;
  authReady: boolean;
  vehicles: Vehicle[];
  currentVehicle: Vehicle | null;
  options: CustomizationOption[];
  rules: CompatibilityRule[];
  snapshot: ConfigSnapshot;
  undoStack: ConfigSnapshot[];
  redoStack: ConfigSnapshot[];
  pricing: PricingBreakdown | null;
  pricingLoading: boolean;
  compatibilityAlert: string | null;
  activeCategory: "exterior" | "interior" | "wheels" | "accessories" | "details";
  cameraPreset: CameraPresetKey;
  environmentPreset: EnvironmentPresetKey;
  autoRotate: boolean;
  currency: string;
  renderQuality: "high" | "adaptive";
  showFps: boolean;
  fps: number;
  latestCaptureDataUrl: string | null;

  initApp: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, fullName: string, password: string) => Promise<User>;
  logout: () => void;
  selectVehicle: (slug: string, presetOptions?: Record<string, string>, presetAccessories?: string[], variantId?: number | null) => Promise<void>;
  setVariant: (variantId: number) => void;
  setOption: (subCategory: string, optionCode: string) => void;
  setCustomPaintHex: (hex: string) => void;
  toggleAccessory: (optionCode: string) => void;
  removeOption: (subCategory: string) => void;
  undo: () => void;
  redo: () => void;
  resetToFactory: () => void;
  applyAssistantProposal: (options: Record<string, string>, accessories: string[]) => void;
  loadSavedConfiguration: (cfg: SavedConfiguration) => Promise<void>;
  refreshPricing: () => Promise<void>;
  setActiveCategory: (cat: "exterior" | "interior" | "wheels" | "accessories" | "details") => void;
  setCameraPreset: (preset: CameraPresetKey) => void;
  setEnvironmentPreset: (env: EnvironmentPresetKey) => void;
  setAutoRotate: (v: boolean) => void;
  setCurrency: (c: string) => void;
  setRenderQuality: (q: "high" | "adaptive") => void;
  setShowFps: (v: boolean) => void;
  setFps: (fps: number) => void;
  setLatestCaptureDataUrl: (url: string | null) => void;
  clearAlert: () => void;
}

export const useConfigStore = create<ConfigState>((set, get) => ({
  user: null,
  authReady: false,
  vehicles: [],
  currentVehicle: null,
  options: [],
  rules: [],
  snapshot: {
    variantId: null,
    selectedOptions: { ...SIGNATURE_AURELIA_OPTIONS },
    selectedAccessories: [],
    customPaintHex: null,
  },
  undoStack: [],
  redoStack: [],
  pricing: null,
  pricingLoading: false,
  compatibilityAlert: null,
  activeCategory: "exterior",
  cameraPreset: "three_quarter",
  environmentPreset: "luxury-showroom",
  autoRotate: false,
  currency: "INR",
  renderQuality: "high",
  showFps: false,
  fps: 60,
  latestCaptureDataUrl: null,

  initApp: async () => {
    try {
      const [vehicles, rules] = await Promise.all([
        api.getVehicles(),
        api.getCompatibilityRules(),
      ]);
      set({ vehicles, rules });

      const token = getStoredToken();
      if (token) {
        try {
          const user = await api.me();
          set({
            user,
            currency: user.preferences?.currency || "INR",
            renderQuality: user.preferences?.render_quality || "high",
            autoRotate: user.preferences?.auto_rotate || false,
            showFps: user.preferences?.show_fps || false,
          });
        } catch {
          setStoredToken(null);
        }
      }

      const defaultSlug = vehicles[0]?.slug || "aurelia-gt";
      await get().selectVehicle(defaultSlug);
    } finally {
      set({ authReady: true });
    }
  },

  login: async (email, password) => {
    const res = await api.login(email, password);
    setStoredToken(res.access_token);
    set({
      user: res.user,
      currency: res.user.preferences?.currency || get().currency,
      renderQuality: res.user.preferences?.render_quality || get().renderQuality,
    });
    return res.user;
  },

  register: async (email, fullName, password) => {
    const res = await api.register(email, fullName, password);
    setStoredToken(res.access_token);
    set({ user: res.user });
    return res.user;
  },

  logout: () => {
    setStoredToken(null);
    set({ user: null });
  },

  selectVehicle: async (slug, presetOptions, presetAccessories, variantId) => {
    const vehicle = await api.getVehicle(slug);
    const options = await api.getOptions(vehicle.category);
    const defaultVar = variantId ?? vehicle.variants.find((v) => v.is_default)?.id ?? vehicle.variants[0]?.id ?? null;

    let initialOpts = presetOptions ? { ...presetOptions } : buildDefaultOptions(options);
    if (!presetOptions && slug === "aurelia-gt") {
      // Start Grand Tourer with the exact reference studio configuration
      initialOpts = {
        ...initialOpts,
        ...SIGNATURE_AURELIA_OPTIONS,
        seat_material: "seat_obsidian_nappa",
        stitching: "stitch_tonal",
      };
    }

    set({
      currentVehicle: vehicle,
      options,
      snapshot: {
        variantId: defaultVar,
        selectedOptions: initialOpts,
        selectedAccessories: presetAccessories ? [...presetAccessories] : [],
        customPaintHex: null,
      },
      undoStack: [],
      redoStack: [],
      compatibilityAlert: null,
    });
    await get().refreshPricing();
  },

  setVariant: (variantId) => {
    const prev = get().snapshot;
    set({
      undoStack: [...get().undoStack.slice(-49), prev],
      redoStack: [],
      snapshot: { ...prev, variantId },
    });
    void get().refreshPricing();
  },

  setOption: (subCategory, optionCode) => {
    const { snapshot, options, rules } = get();
    const nextOptions = { ...snapshot.selectedOptions, [subCategory]: optionCode };
    const nextAccessories = [...snapshot.selectedAccessories];
    let alertMsg: string | null = null;

    // Smart paired requirement resolution (e.g., wheel -> matched tyre; brake -> compatible wheel)
    const activeSet = new Set([...Object.values(nextOptions), ...nextAccessories]);
    for (const r of rules) {
      if (r.source_option_code === optionCode && r.rule_type === "requires") {
        const targetOpt = options.find((o) => o.option_code === r.target_option_code);
        if (targetOpt && !activeSet.has(targetOpt.option_code)) {
          if (targetOpt.group_name === "accessories") {
            nextAccessories.push(targetOpt.option_code);
          } else {
            nextOptions[targetOpt.sub_category] = targetOpt.option_code;
          }
          alertMsg = `Paired automatically: ${targetOpt.name} (${r.message})`;
        }
      }
      if (r.source_option_code === optionCode && r.rule_type === "excludes") {
        if (activeSet.has(r.target_option_code)) {
          alertMsg = r.message;
        }
      }
    }

    const nextSnap: ConfigSnapshot = {
      ...snapshot,
      selectedOptions: nextOptions,
      selectedAccessories: nextAccessories,
      customPaintHex: subCategory === "paint" ? null : snapshot.customPaintHex,
    };

    set({
      undoStack: [...get().undoStack.slice(-49), snapshot],
      redoStack: [],
      snapshot: nextSnap,
      compatibilityAlert: alertMsg,
    });
    void get().refreshPricing();
  },

  setCustomPaintHex: (hex) => {
    const prev = get().snapshot;
    set({
      undoStack: [...get().undoStack.slice(-49), prev],
      redoStack: [],
      snapshot: { ...prev, customPaintHex: hex },
    });
  },

  toggleAccessory: (optionCode) => {
    const { snapshot, rules, options } = get();
    const exists = snapshot.selectedAccessories.includes(optionCode);
    let nextAcc = exists
      ? snapshot.selectedAccessories.filter((c) => c !== optionCode)
      : [...snapshot.selectedAccessories, optionCode];
    let alertMsg: string | null = null;

    if (!exists) {
      for (const r of rules) {
        if (r.source_option_code === optionCode && r.rule_type === "requires") {
          if (!nextAcc.includes(r.target_option_code)) {
            const req = options.find((o) => o.option_code === r.target_option_code);
            if (req) {
              nextAcc.push(req.option_code);
              alertMsg = `Added required accessory: ${req.name}`;
            }
          }
        }
      }
    }

    set({
      undoStack: [...get().undoStack.slice(-49), snapshot],
      redoStack: [],
      snapshot: { ...snapshot, selectedAccessories: nextAcc },
      compatibilityAlert: alertMsg,
    });
    void get().refreshPricing();
  },

  removeOption: (subCategory) => {
    const { snapshot, options } = get();
    const defaultOpt = options.find((o) => o.sub_category === subCategory && o.is_default);
    const nextOptions = { ...snapshot.selectedOptions };
    if (defaultOpt) {
      nextOptions[subCategory] = defaultOpt.option_code;
    } else {
      delete nextOptions[subCategory];
    }
    set({
      undoStack: [...get().undoStack.slice(-49), snapshot],
      redoStack: [],
      snapshot: { ...snapshot, selectedOptions: nextOptions },
    });
    void get().refreshPricing();
  },

  undo: () => {
    const { undoStack, redoStack, snapshot } = get();
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    set({
      undoStack: undoStack.slice(0, -1),
      redoStack: [...redoStack, snapshot],
      snapshot: prev,
    });
    void get().refreshPricing();
  },

  redo: () => {
    const { undoStack, redoStack, snapshot } = get();
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    set({
      undoStack: [...undoStack, snapshot],
      redoStack: redoStack.slice(0, -1),
      snapshot: next,
    });
    void get().refreshPricing();
  },

  resetToFactory: () => {
    const { snapshot, options, currentVehicle } = get();
    const defaults = buildDefaultOptions(options);
    const defaultVar = currentVehicle?.variants.find((v) => v.is_default)?.id ?? snapshot.variantId;
    set({
      undoStack: [...get().undoStack.slice(-49), snapshot],
      redoStack: [],
      snapshot: {
        variantId: defaultVar,
        selectedOptions: defaults,
        selectedAccessories: [],
        customPaintHex: null,
      },
      compatibilityAlert: null,
    });
    void get().refreshPricing();
  },

  applyAssistantProposal: (proposedOptions, proposedAccessories) => {
    const { snapshot } = get();
    set({
      undoStack: [...get().undoStack.slice(-49), snapshot],
      redoStack: [],
      snapshot: {
        ...snapshot,
        selectedOptions: { ...snapshot.selectedOptions, ...proposedOptions },
        selectedAccessories: Array.from(new Set([...snapshot.selectedAccessories, ...proposedAccessories])),
        customPaintHex: null,
      },
    });
    void get().refreshPricing();
  },

  loadSavedConfiguration: async (cfg) => {
    await get().selectVehicle(
      cfg.vehicle_slug,
      cfg.selected_options_json?.options || {},
      cfg.selected_options_json?.accessories || [],
      cfg.variant_id
    );
  },

  refreshPricing: async () => {
    const { currentVehicle, snapshot, currency } = get();
    if (!currentVehicle) return;
    set({ pricingLoading: true });
    try {
      const pricing = await api.calculatePrice({
        vehicle_slug: currentVehicle.slug,
        variant_id: snapshot.variantId,
        selected_options: snapshot.selectedOptions,
        selected_accessories: snapshot.selectedAccessories,
        currency,
        include_tax: false,
      });
      set({ pricing });
    } catch (err) {
      console.error("Pricing error:", err);
    } finally {
      set({ pricingLoading: false });
    }
  },

  setActiveCategory: (activeCategory) => {
    const cam: CameraPresetKey =
      activeCategory === "interior"
        ? "interior"
        : activeCategory === "wheels"
          ? "detail"
          : "three_quarter";
    set({ activeCategory, cameraPreset: cam });
  },
  setCameraPreset: (cameraPreset) => set({ cameraPreset }),
  setEnvironmentPreset: (environmentPreset) => set({ environmentPreset }),
  setAutoRotate: (autoRotate) => set({ autoRotate }),
  setCurrency: (currency) => {
    set({ currency });
    void get().refreshPricing();
  },
  setRenderQuality: (renderQuality) => set({ renderQuality }),
  setShowFps: (showFps) => set({ showFps }),
  setFps: (fps) => set({ fps }),
  setLatestCaptureDataUrl: (latestCaptureDataUrl) => set({ latestCaptureDataUrl }),
  clearAlert: () => set({ compatibilityAlert: null }),
}));
