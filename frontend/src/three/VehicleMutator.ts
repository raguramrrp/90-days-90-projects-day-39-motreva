import * as THREE from "three";
import type { CustomizationOption } from "../types";
import { buildSculptedAccessoryGroup, computeVehicleAnchors } from "./accessoryGeometry";
import { getCarbonTexture, getLeatherBumpTexture } from "./textures";

interface RoleBuckets {
  paintPrimary: THREE.Mesh[];
  paintSecondary: THREE.Mesh[];
  aeroKit: THREE.Mesh[];
  headlights: THREE.Mesh[];
  taillights: THREE.Mesh[];
  wheelRims: THREE.Mesh[];
  wheelHubs: THREE.Object3D[];
  tyres: THREE.Mesh[];
  calipers: THREE.Mesh[];
  discs: THREE.Mesh[];
  seats: THREE.Mesh[];
  stitching: THREE.Mesh[];
  dashTrim: THREE.Mesh[];
  steering: THREE.Mesh[];
  ambientLight: THREE.Mesh[];
  floorMats: THREE.Mesh[];
  exteriorTrim: THREE.Mesh[];
  glassFront: THREE.Mesh[];
  glassSideRear: THREE.Mesh[];
  roofGlass: THREE.Mesh[];
  roofRails: THREE.Object3D[];
}

function matName(mesh: THREE.Mesh): string {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return (mat?.name || "").trim();
}

function classifyModelRoles(root: THREE.Object3D, vehicleSlug: string): RoleBuckets {
  const b: RoleBuckets = {
    paintPrimary: [],
    paintSecondary: [],
    aeroKit: [],
    headlights: [],
    taillights: [],
    wheelRims: [],
    wheelHubs: [],
    tyres: [],
    calipers: [],
    discs: [],
    seats: [],
    stitching: [],
    dashTrim: [],
    steering: [],
    ambientLight: [],
    floorMats: [],
    exteriorTrim: [],
    glassFront: [],
    glassSideRear: [],
    roofGlass: [],
    roofRails: [],
  };

  root.traverse((obj) => {
    const nLow = (obj.name || "").toLowerCase();
    const pLow = (obj.parent?.name || "").toLowerCase();

    if (/^wheel_(fl|fr|rl|rr)$/.test(nLow)) {
      b.wheelHubs.push(obj);
    }

    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mLow = matName(mesh).toLowerCase();

    // Common parametric fallback support
    if (["body_shell", "bonnet", "front_bumper", "rear_bumper", "doors_front", "doors_rear", "side_mirrors"].includes(nLow)) {
      b.paintPrimary.push(mesh);
      return;
    }

    if (vehicleSlug === "aurelia-gt") {
      if (mLow === "body") {
        if (/plane\.?0(27|35|36|45)/.test(nLow)) b.paintSecondary.push(mesh);
        else b.paintPrimary.push(mesh);
      } else if (mLow === "bumper" || mLow.includes("plane.047") || mLow === "panel sides") {
        b.aeroKit.push(mesh);
      } else if (mLow === "rim1" || mLow === "rim2") {
        b.wheelRims.push(mesh);
      } else if (mLow === "tireside" || mLow === "tiretread" || mLow === "tyre") {
        b.tyres.push(mesh);
      } else if (mLow === "brake") {
        b.calipers.push(mesh);
      } else if (mLow === "disc") {
        b.discs.push(mesh);
      } else if (mLow === "whitelight" || mLow === "yellolight") {
        b.headlights.push(mesh);
      } else if (mLow === "redlight") {
        b.taillights.push(mesh);
      } else if (mLow === "glass") {
        b.glassSideRear.push(mesh);
      } else if (mLow === "seats") {
        b.seats.push(mesh);
      }
      return;
    }

    if (vehicleSlug === "sovereign-s1") {
      if (mLow === "main_paint") b.paintPrimary.push(mesh);
      else if (mLow === "rims") b.wheelRims.push(mesh);
      else if (mLow === "tyres") b.tyres.push(mesh);
      else if (mLow === "gold") b.calipers.push(mesh);
      else if (mLow === "chrome") {
        if (nLow.includes("15") || pLow.includes("body.001")) b.discs.push(mesh);
        else b.exteriorTrim.push(mesh);
      } else if (mLow === "black") {
        // Object_5 contains splitter, canards, vents, wing endplates, and dark interior shell
        b.aeroKit.push(mesh);
      } else if (mLow === "globes") b.headlights.push(mesh);
      else if (mLow === "tail_lights") b.taillights.push(mesh);
      else if (mLow === "glass") b.glassSideRear.push(mesh);
      return;
    }

    if (vehicleSlug === "veloce-r") {
      if (mLow === "gray_vehicle_paint") b.paintPrimary.push(mesh);
      else if (mLow === "dark_01" || mLow === "black_plate") b.aeroKit.push(mesh);
      else if (mLow === "dark_silver" || mLow.startsWith("grille")) b.exteriorTrim.push(mesh);
      else if (mLow === "tyre_rim_texture") b.wheelRims.push(mesh);
      else if (mLow === "tyre_texture") b.tyres.push(mesh);
      else if (mLow === "brake_secondary_color") b.calipers.push(mesh);
      else if (mLow === "brake_disk_texture") b.discs.push(mesh);
      else if (mLow === "main_headlight" || mLow === "fog_light_texture") b.headlights.push(mesh);
      else if (mLow === "rear_light" || mLow === "brake_light" || mLow === "bottom_rear_brake_light") b.taillights.push(mesh);
      else if (mLow === "dark_glass") b.glassSideRear.push(mesh);
      else if (mLow === "leather") b.seats.push(mesh);
      else if (mLow.startsWith("ceinture_s")) b.stitching.push(mesh);
      else if (mLow === "dark_main_interior_base_color" || mLow === "carbon_f" || mLow === "interior_diffuse") b.dashTrim.push(mesh);
      else if (mLow === "interior_emissive") b.ambientLight.push(mesh);
      return;
    }

    if (vehicleSlug === "eon-ev") {
      if (mLow.startsWith("paint 1")) b.paintPrimary.push(mesh);
      else if (mLow.startsWith("paint 2")) b.paintSecondary.push(mesh);
      else if (mLow === "panel sides") b.aeroKit.push(mesh);
      else if (mLow === "rim1" || mLow === "rim2") b.wheelRims.push(mesh);
      else if (mLow === "tireside" || mLow === "tiretread") b.tyres.push(mesh);
      else if (mLow === "brake") b.calipers.push(mesh);
      else if (mLow === "disc") b.discs.push(mesh);
      else if (mLow === "headlight" || mLow === "signallight") b.headlights.push(mesh);
      else if (mLow === "brakelight") b.taillights.push(mesh);
      else if (mLow === "glass") {
        if (nLow.includes("windshield")) b.glassFront.push(mesh);
        else b.glassSideRear.push(mesh);
      } else if (nLow.includes("steeringwheel")) b.steering.push(mesh);
      else if (nLow.includes("seatscolor1")) b.seats.push(mesh);
      else if (nLow.includes("seatscolor2") || mLow.startsWith("interior 3")) b.stitching.push(mesh);
      else if (nLow.includes("dash") || mLow === "dashboard" || mLow === "interior 1") b.dashTrim.push(mesh);
      else if (nLow.includes("floormat")) b.floorMats.push(mesh);
      else if (mLow === "hardware" && nLow.includes("handle")) b.exteriorTrim.push(mesh);
      return;
    }

    if (vehicleSlug === "urbania-h") {
      if (mLow === "body_color") b.paintPrimary.push(mesh);
      else if (mLow === "metal_chrome") b.exteriorTrim.push(mesh);
      else if (mLow === "carbon_fiber") {
        if (nLow.includes("steering")) b.steering.push(mesh);
        else b.dashTrim.push(mesh);
      } else if (mLow === "metal_gray") {
        if (nLow.startsWith("wheel") || nLow.startsWith("rim")) b.wheelRims.push(mesh);
        else if (nLow.startsWith("brake")) b.discs.push(mesh);
        else if (nLow.startsWith("steering")) b.steering.push(mesh);
      } else if (mLow === "ferrari_yellow" && nLow.startsWith("centre")) {
        b.exteriorTrim.push(mesh);
      } else if (mLow === "tires") {
        if (nLow.startsWith("tire")) b.tyres.push(mesh);
        else b.aeroKit.push(mesh);
      } else if (mLow === "projector_glass" || mLow === "turn_signal_led") {
        b.headlights.push(mesh);
      } else if (mLow === "taillight_glass") {
        b.taillights.push(mesh);
      } else if (mLow === "glass_gray") {
        b.glassSideRear.push(mesh);
      } else if (mLow === "leather") {
        if (nLow.includes("steering")) b.steering.push(mesh);
        else b.seats.push(mesh);
      } else if (mLow === "leather_red") {
        b.stitching.push(mesh);
      } else if (mLow === "carpet") {
        b.floorMats.push(mesh);
      }
      return;
    }
  });

  return b;
}

/** Update an existing PBR material while preserving normal/roughness/AO textures! */
function mutateMeshMaterial(
  mesh: THREE.Mesh,
  patch: {
    color?: string;
    metalness?: number;
    roughness?: number;
    clearcoat?: number;
    clearcoatRoughness?: number;
    emissive?: string;
    emissiveIntensity?: number;
    opacity?: number;
    transparent?: boolean;
    useCarbonMap?: boolean;
    useLeatherBump?: boolean;
  }
): void {
  if (!mesh.userData._motrevaMatCloned) {
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => m.clone());
    } else if (mesh.material) {
      mesh.material = mesh.material.clone();
    }
    mesh.userData._motrevaMatCloned = true;
    const baseMat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    mesh.userData._origMap = baseMat?.map ?? null;
    mesh.userData._origBump = baseMat?.bumpMap ?? null;
  }

  const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[];
  for (const m of mats) {
    if (!m) continue;
    if (patch.color !== undefined && m.color) {
      m.color.set(patch.color);
    }
    if (patch.metalness !== undefined && "metalness" in m) {
      m.metalness = patch.metalness;
    }
    if (patch.roughness !== undefined && "roughness" in m) {
      m.roughness = patch.roughness;
    }
    if ("clearcoat" in m && patch.clearcoat !== undefined) {
      (m as THREE.MeshPhysicalMaterial).clearcoat = patch.clearcoat;
    }
    if ("clearcoatRoughness" in m && patch.clearcoatRoughness !== undefined) {
      (m as THREE.MeshPhysicalMaterial).clearcoatRoughness = patch.clearcoatRoughness;
    }
    if (patch.emissive !== undefined && m.emissive) {
      m.emissive.set(patch.emissive);
    }
    if (patch.emissiveIntensity !== undefined && "emissiveIntensity" in m) {
      m.emissiveIntensity = patch.emissiveIntensity;
    }
    if (patch.opacity !== undefined) {
      m.opacity = patch.opacity;
    }
    if (patch.transparent !== undefined) {
      m.transparent = patch.transparent;
    }
    if (patch.useCarbonMap !== undefined) {
      m.map = patch.useCarbonMap ? getCarbonTexture() : (mesh.userData._origMap ?? null);
    }
    if (patch.useLeatherBump !== undefined && !m.normalMap) {
      m.bumpMap = patch.useLeatherBump ? getLeatherBumpTexture() : (mesh.userData._origBump ?? null);
      m.bumpScale = patch.useLeatherBump ? 0.005 : 0;
    }
    if ("envMapIntensity" in m) {
      m.envMapIntensity = Math.max(1.2, m.envMapIntensity || 1.4);
    }
    m.needsUpdate = true;
  }
}

export function ensureModelAccessories(root: THREE.Object3D): THREE.Group {
  const existing = root.getObjectByName("motreva_accessories_group") as THREE.Group | undefined;
  if (existing) return existing;
  const anchors = computeVehicleAnchors(root);
  root.userData.anchors = anchors;
  const group = buildSculptedAccessoryGroup(anchors);
  root.add(group);
  return group;
}

export function applyConfigurationToModel(
  root: THREE.Object3D,
  selectedOptions: Record<string, string>,
  selectedAccessories: string[],
  catalogOptions: CustomizationOption[],
  customPaintHex: string | null,
  vehicleSlug: string = "aurelia-gt"
): void {
  const byCode = new Map<string, CustomizationOption>();
  for (const o of catalogOptions) {
    byCode.set(o.option_code, o);
  }

  const roles = classifyModelRoles(root, vehicleSlug);

  // 1. Exterior Paint, Finish, Wrap, Protection & Roof
  const paintOpt = byCode.get(selectedOptions.paint);
  const finishOpt = byCode.get(selectedOptions.finish);
  const wrapOpt = byCode.get(selectedOptions.wrap);
  const ppfOpt = byCode.get(selectedOptions.protection);
  const roofOpt = byCode.get(selectedOptions.roof_options);

  const paintP = (paintOpt?.material_params_json || {}) as Record<string, any>;
  const finishP = (finishOpt?.material_params_json || {}) as Record<string, any>;
  const wrapP = (wrapOpt?.material_params_json || {}) as Record<string, any>;
  const ppfP = (ppfOpt?.material_params_json || {}) as Record<string, any>;
  const roofP = (roofOpt?.material_params_json || {}) as Record<string, any>;

  const baseColor = customPaintHex || paintP.color || "#22252b";
  const metalness = Number(finishP.metalness ?? paintP.metalness ?? 0.84);
  let roughness = Number(finishP.roughness ?? paintP.roughness ?? 0.18);
  let clearcoat = Number(finishP.clearcoat ?? paintP.clearcoat ?? 1.0);
  let clearcoatRoughness = Number(finishP.clearcoatRoughness ?? 0.04);

  if (ppfP.ppf === "stealth") {
    roughness = 0.54;
    clearcoat = 0.18;
  } else if (ppfP.ppf === "gloss") {
    clearcoat = 1.0;
    clearcoatRoughness = 0.02;
  }

  for (const mesh of roles.paintPrimary) {
    mutateMeshMaterial(mesh, {
      color: baseColor,
      metalness,
      roughness,
      clearcoat,
      clearcoatRoughness,
      useCarbonMap: wrapP.wrap === "carbon" && mesh.name.toLowerCase().includes("hood"),
    });
  }

  // Secondary contrast panels / two-tone roof panels
  const secondaryColor = roofP.roofColor || (wrapP.wrap === "two_tone" ? (wrapP.color || "#b48c58") : baseColor);
  const isTwoTone = Boolean(roofP.roofColor || wrapP.wrap === "two_tone");
  for (const mesh of roles.paintSecondary) {
    mutateMeshMaterial(mesh, {
      color: secondaryColor,
      metalness: isTwoTone ? 0.78 : metalness,
      roughness: isTwoTone ? 0.18 : roughness,
      clearcoat,
      clearcoatRoughness,
    });
  }

  // 2. Body Kit / Splitters / Diffusers
  const kitOpt = byCode.get(selectedOptions.body_kit);
  const kitP = (kitOpt?.material_params_json || {}) as Record<string, any>;
  const aeroColor = wrapP.wrap === "accent" ? wrapP.color : kitP.color || "#222428";
  for (const mesh of roles.aeroKit) {
    mutateMeshMaterial(mesh, {
      color: aeroColor,
      metalness: kitP.carbon ? 0.35 : 0.42,
      roughness: Number(kitP.roughness ?? 0.30),
      clearcoat: 0.72,
      useCarbonMap: Boolean(kitP.carbon) && vehicleSlug !== "sovereign-s1",
    });
  }

  // 3. Lighting
  const lightOpt = byCode.get(selectedOptions.lighting);
  const lightP = (lightOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.headlights) {
    mutateMeshMaterial(mesh, {
      emissive: lightP.emissive || "#eef4ff",
      emissiveIntensity: Number(lightP.intensity ?? 1.8),
      roughness: 0.10,
    });
  }

  // 4. Wheels, Tyres, Brake Calipers & Discs
  const wheelOpt = byCode.get(selectedOptions.wheel_design);
  const wFinishOpt = byCode.get(selectedOptions.wheel_finish);
  const tyreOpt = byCode.get(selectedOptions.tyre);
  const calOpt = byCode.get(selectedOptions.caliper);
  const discOpt = byCode.get(selectedOptions.brake_disc);

  const wScale = Number((wheelOpt?.material_params_json as any)?.scale ?? 1.0);
  const wfP = (wFinishOpt?.material_params_json || {}) as Record<string, any>;

  // Only scale axle wheel hubs cleanly if the model exposes wheel_fl/fr/rl/rr groups
  for (const hub of roles.wheelHubs) {
    const baseScale = hub.userData._origScale || (hub.userData._origScale = hub.scale.clone());
    hub.scale.set(baseScale.x, baseScale.y * wScale, baseScale.z * wScale);
  }

  const wFinishColor = wfP.color || (vehicleSlug === "veloce-r" || vehicleSlug === "urbania-h" ? "#c2c6ce" : "#22252b");
  for (const mesh of roles.wheelRims) {
    mutateMeshMaterial(mesh, {
      color: wFinishColor,
      metalness: Number(wfP.metalness ?? 0.88),
      roughness: Number(wfP.roughness ?? 0.20),
      clearcoat: 0.75,
    });
  }

  const tyreP = (tyreOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.tyres) {
    mutateMeshMaterial(mesh, {
      color: "#1b1c20",
      metalness: 0.03,
      roughness: Number(tyreP.roughness ?? 0.84),
    });
  }

  const calP = (calOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.calipers) {
    mutateMeshMaterial(mesh, {
      color: calP.color || "#bd161f",
      metalness: Number(calP.metalness ?? 0.65),
      roughness: Number(calP.roughness ?? 0.24),
      clearcoat: 0.9,
    });
  }

  const discP = (discOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.discs) {
    mutateMeshMaterial(mesh, {
      color: discP.color || "#a6aab0",
      metalness: Number(discP.metalness ?? 0.92),
      roughness: Number(discP.roughness ?? 0.28),
    });
  }

  // 5. Interior (Seats, Stitching, Dashboard, Steering Wheel, Ambient Lighting, Floor Mats)
  const seatOpt = byCode.get(selectedOptions.seat_material);
  const stitchOpt = byCode.get(selectedOptions.stitching);
  const dashOpt = byCode.get(selectedOptions.dash_trim);
  const steerOpt = byCode.get(selectedOptions.steering);
  const ambOpt = byCode.get(selectedOptions.ambient_light);
  const matOpt = byCode.get(selectedOptions.floor_mats);

  const seatP = (seatOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.seats) {
    mutateMeshMaterial(mesh, {
      color: seatP.color || "#8d5b36",
      roughness: Number(seatP.roughness ?? 0.56),
      metalness: Number(seatP.metalness ?? 0.04),
      useLeatherBump: true,
    });
  }

  const stitchP = (stitchOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.stitching) {
    mutateMeshMaterial(mesh, {
      color: stitchP.color || "#e9d3ae",
      roughness: 0.42,
    });
  }

  const dashP = (dashOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.dashTrim) {
    mutateMeshMaterial(mesh, {
      color: dashP.color || "#2a2b30",
      roughness: Number(dashP.roughness ?? 0.36),
      metalness: Number(dashP.metalness ?? 0.18),
      clearcoat: 0.55,
      useCarbonMap: selectedOptions.dash_trim === "dash_carbon_fiber",
    });
  }

  const steerP = (steerOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.steering) {
    mutateMeshMaterial(mesh, {
      color: steerP.color || "#222428",
      roughness: Number(steerP.roughness ?? 0.55),
      useLeatherBump: true,
    });
  }

  const ambP = (ambOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.ambientLight) {
    mutateMeshMaterial(mesh, {
      color: ambP.emissive || "#c99b58",
      emissive: ambP.emissive || "#c99b58",
      emissiveIntensity: Number(ambP.intensity ?? 1.6),
    });
  }

  const matP = (matOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.floorMats) {
    mutateMeshMaterial(mesh, {
      color: matP.color || "#18191c",
      roughness: Number(matP.roughness ?? 0.92),
    });
  }

  // 6. Exterior Details & Glass Tint
  const trimOpt = byCode.get(selectedOptions.window_trim);
  const trimP = (trimOpt?.material_params_json || {}) as Record<string, any>;
  for (const mesh of roles.exteriorTrim) {
    mutateMeshMaterial(mesh, {
      color: trimP.color || "#c2c6cc",
      metalness: Number(trimP.metalness ?? 0.92),
      roughness: Number(trimP.roughness ?? 0.16),
    });
  }

  const glassOpt = byCode.get(selectedOptions.window_tint);
  const glassOpacity = Number((glassOpt?.material_params_json as any)?.opacity ?? 0.36);
  for (const mesh of roles.glassFront) {
    mutateMeshMaterial(mesh, {
      color: "#121820",
      transparent: true,
      opacity: Math.min(0.42, glassOpacity),
      roughness: 0.05,
      metalness: 0.12,
    });
  }
  for (const mesh of roles.glassSideRear) {
    mutateMeshMaterial(mesh, {
      color: "#0e131a",
      transparent: true,
      opacity: glassOpacity,
      roughness: 0.06,
      metalness: 0.12,
    });
  }

  // 7. Toggleable 3D Sculpted Accessories mounted via per-vehicle anchors
  const accGroup = ensureModelAccessories(root);
  const accSet = new Set(selectedAccessories);
  const accMap: Record<string, string> = {
    accessory_roof_rack: "acc_roof_rack",
    accessory_roof_box: "acc_roof_box",
    accessory_side_steps: "acc_side_steps",
    accessory_mud_flaps: "acc_mud_flaps",
  };
  for (const [nodeName, optCode] of Object.entries(accMap)) {
    const node = accGroup.getObjectByName(nodeName);
    if (node) {
      node.visible = accSet.has(optCode);
    }
  }
}
