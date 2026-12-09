import * as THREE from "three";
import type { EnvironmentPresetKey } from "../types";

const textureCache = new Map<string, THREE.Texture>();

export function getCarbonTexture(): THREE.CanvasTexture {
  const key = "carbon-twill";
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#181a1d";
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = diag ? "#2a2d33" : "#121417";
      ctx.fillRect(x, y, 7, 7);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function getLeatherBumpTexture(): THREE.CanvasTexture {
  const key = "leather-bump";
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const v = 108 + ((i * 29) % 42);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  textureCache.set(key, tex);
  return tex;
}

export function getShowroomEnvTexture(
  renderer: THREE.WebGLRenderer,
  preset: EnvironmentPresetKey
): THREE.Texture {
  const key = `env-${preset}`;
  if (textureCache.has(key)) return textureCache.get(key)!;

  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Sky / ceiling gradient per environment preset
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (preset === "daylight") {
    grad.addColorStop(0.0, "#7ea6d6");
    grad.addColorStop(0.42, "#dbe8f5");
    grad.addColorStop(0.55, "#f3eee6");
    grad.addColorStop(0.56, "#2a2d33");
    grad.addColorStop(1.0, "#15171a");
  } else if (preset === "sunset") {
    grad.addColorStop(0.0, "#1f2438");
    grad.addColorStop(0.35, "#7d4f4a");
    grad.addColorStop(0.52, "#f0b475");
    grad.addColorStop(0.56, "#252024");
    grad.addColorStop(1.0, "#121316");
  } else if (preset === "night") {
    grad.addColorStop(0.0, "#090b10");
    grad.addColorStop(0.45, "#151a26");
    grad.addColorStop(0.54, "#242c3c");
    grad.addColorStop(1.0, "#0b0c0e");
  } else if (preset === "studio") {
    grad.addColorStop(0.0, "#2c2f36");
    grad.addColorStop(0.45, "#5c6068");
    grad.addColorStop(0.55, "#23252a");
    grad.addColorStop(1.0, "#121316");
  } else if (preset === "neutral") {
    grad.addColorStop(0.0, "#50545c");
    grad.addColorStop(0.5, "#9297a0");
    grad.addColorStop(0.55, "#36383e");
    grad.addColorStop(1.0, "#1c1d20");
  } else {
    // Default luxury-showroom: luminous warm studio ceiling + dusk city skyline reflections
    grad.addColorStop(0.0, "#4a4844");
    grad.addColorStop(0.28, "#7e766b");
    grad.addColorStop(0.47, "#e2b980");
    grad.addColorStop(0.53, "#f7e6cb");
    grad.addColorStop(0.58, "#3a3836");
    grad.addColorStop(1.0, "#18191c");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Large overhead & side studio softboxes for crisp automotive clearcoat speculars
  ctx.fillStyle = preset === "night" ? "rgba(180,210,255,0.65)" : "rgba(255,247,232,0.95)";
  ctx.fillRect(40, 28, 944, 48);   // Main overhead ring softbox
  ctx.fillRect(90, 105, 360, 44);  // Left studio softbox
  ctx.fillRect(574, 105, 360, 44); // Right studio softbox
  ctx.fillStyle = "rgba(233,211,174,0.75)";
  ctx.fillRect(0, 215, 1024, 34);  // Horizon dusk reflection band

  // Vertical architectural window mullions
  if (preset === "luxury-showroom" || preset === "sunset") {
    ctx.fillStyle = "rgba(16,18,22,0.75)";
    for (let x = 0; x < 1024; x += 128) {
      ctx.fillRect(x, 150, 12, 135);
    }
  }

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();

  textureCache.set(key, envRT.texture);
  return envRT.texture;
}
