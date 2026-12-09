import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import type { CameraPresetKey, CustomizationOption, EnvironmentPresetKey, Vehicle } from "../types";
import { applyConfigurationToModel } from "./VehicleMutator";
import { exportSceneToGlbBlob } from "./arExport";
import { getShowroomEnvTexture } from "./textures";

export interface ShowroomViewportHandle {
  captureDataUrl: (width?: number, height?: number) => string | null;
  nudgeRotation: (deltaRad: number) => void;
  resetCamera: () => void;
  exportConfiguredGlb: () => Promise<Blob | null>;
}

interface ShowroomViewportProps {
  vehicle: Vehicle | null;
  selectedOptions: Record<string, string>;
  selectedAccessories: string[];
  catalogOptions: CustomizationOption[];
  customPaintHex: string | null;
  cameraPreset: CameraPresetKey;
  environmentPreset: EnvironmentPresetKey;
  autoRotate: boolean;
  renderQuality: "high" | "adaptive";
  onFpsSample?: (fps: number) => void;
  onUserOrbit?: () => void;
  className?: string;
}

const DEFAULT_PRESETS: Record<CameraPresetKey, { pos: [number, number, number]; target: [number, number, number] }> = {
  three_quarter: { pos: [4.65, 1.62, 5.15], target: [0, 0.42, 0] },
  front: { pos: [0.0, 1.18, 5.15], target: [0, 0.55, 0] },
  side: { pos: [5.45, 1.28, 0.0], target: [0, 0.50, 0] },
  rear: { pos: [-2.85, 1.50, -4.95], target: [0, 0.52, 0] },
  top: { pos: [0.01, 6.2, 0.45], target: [0, 0.45, 0] },
  interior: { pos: [-0.30, 1.05, -0.15], target: [-0.25, 0.80, 0.85] },
  detail: { pos: [2.15, 0.56, 1.48], target: [0.68, 0.40, 1.42] },
  free: { pos: [4.65, 1.62, 5.15], target: [0, 0.42, 0] },
};

/** Strip residual third-party manufacturer chrome badges on decoded Draco meshes (e.g. urbania-h). */
function stripResidualBrandBadges(root: THREE.Object3D, slug: string): void {
  if (slug !== "urbania-h") return;
  const chrome = root.getObjectByName("chrome") as THREE.Mesh | undefined;
  if (!chrome || !chrome.isMesh || !chrome.geometry) return;

  root.updateMatrixWorld(true);
  const geom = chrome.geometry;
  const pos = geom.attributes.position;
  const idx = geom.index;
  if (!pos || !idx) return;

  const isBadgeVertex = (v: THREE.Vector3): boolean => {
    // Rear decklid badge + script emblem
    if (v.z < -2.05 && Math.abs(v.x) < 0.25 && v.y > 0.55) return true;
    // Front grille crest emblem
    if (v.z > 2.15 && Math.abs(v.x) < 0.16 && v.y > 0.22 && v.y < 0.55) return true;
    // Left/Right fender shield rims
    if (Math.abs(v.x) > 0.82 && v.z > 0.65 && v.z < 1.38 && v.y > 0.55 && v.y < 0.92) return true;
    return false;
  };

  const kept: number[] = [];
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i);
    const b = idx.getX(i + 1);
    const c = idx.getX(i + 2);
    va.fromBufferAttribute(pos, a).applyMatrix4(chrome.matrixWorld);
    vb.fromBufferAttribute(pos, b).applyMatrix4(chrome.matrixWorld);
    vc.fromBufferAttribute(pos, c).applyMatrix4(chrome.matrixWorld);
    if (isBadgeVertex(va) || isBadgeVertex(vb) || isBadgeVertex(vc)) continue;
    kept.push(a, b, c);
  }
  geom.setIndex(kept);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();
}

/** Uniformly normalize loaded vehicle to ~4.60m showroom footprint centered on floor y = 0. */
function normalizeLoadedVehicle(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.geometry?.attributes?.position) return;
    const pos = m.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 180));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      box.expandByPoint(v);
    }
  });
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const ctr = box.getCenter(new THREE.Vector3());
  const horiz = Math.max(size.x, size.z) || 1;
  const targetLen = 4.60;
  const factor = targetLen / horiz;
  root.scale.multiplyScalar(factor);
  root.position.set(
    root.position.x - ctr.x * factor,
    root.position.y - box.min.y * factor,
    root.position.z - ctr.z * factor
  );
  root.updateMatrixWorld(true);
}

export const ShowroomViewport = forwardRef<ShowroomViewportHandle, ShowroomViewportProps>(
  function ShowroomViewport(
    {
      vehicle,
      selectedOptions,
      selectedAccessories,
      catalogOptions,
      customPaintHex,
      cameraPreset,
      environmentPreset,
      autoRotate,
      renderQuality,
      onFpsSample,
      onUserOrbit,
      className = "",
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [loadingProgress, setLoadingProgress] = useState<number>(0);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const threeRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      vehicleRoot: THREE.Object3D | null;
      turntableRing: THREE.Mesh;
      ceilingHalo: THREE.Mesh;
      floorMesh: THREE.Mesh;
      keyLight: THREE.DirectionalLight;
      rimLight: THREE.DirectionalLight;
      animGoal: { pos: THREE.Vector3; target: THREE.Vector3; fov: number; active: boolean };
      markDirty: () => void;
    } | null>(null);

    // Keep latest mutable props in refs for animation loop without recreating scene
    const autoRotateRef = useRef(autoRotate);
    autoRotateRef.current = autoRotate;
    const onFpsRef = useRef(onFpsSample);
    onFpsRef.current = onFpsSample;
    const onUserOrbitRef = useRef(onUserOrbit);
    onUserOrbitRef.current = onUserOrbit;

    useImperativeHandle(ref, () => ({
      captureDataUrl: (width?: number, height?: number) => {
        const ctx = threeRef.current;
        if (!ctx) return null;
        const { renderer, scene, camera } = ctx;
        if (width && height) {
          const prevSize = new THREE.Vector2();
          renderer.getSize(prevSize);
          const prevAspect = camera.aspect;
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          renderer.render(scene, camera);
          const url = renderer.domElement.toDataURL("image/png");
          renderer.setSize(prevSize.x, prevSize.y, false);
          camera.aspect = prevAspect;
          camera.updateProjectionMatrix();
          renderer.render(scene, camera);
          return url;
        }
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL("image/png");
      },
      nudgeRotation: (deltaRad: number) => {
        const ctx = threeRef.current;
        if (!ctx) return;
        ctx.animGoal.active = false;
        const offset = ctx.camera.position.clone().sub(ctx.controls.target);
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), deltaRad);
        ctx.camera.position.copy(ctx.controls.target).add(offset);
        ctx.controls.update();
        ctx.markDirty();
      },
      resetCamera: () => {
        const ctx = threeRef.current;
        if (!ctx) return;
        const preset = vehicle?.active_asset?.camera_presets_json?.three_quarter || DEFAULT_PRESETS.three_quarter;
        ctx.animGoal.pos.set(...preset.pos);
        ctx.animGoal.target.set(...preset.target);
        ctx.animGoal.active = true;
        ctx.markDirty();
      },
      exportConfiguredGlb: async () => {
        const ctx = threeRef.current;
        if (!ctx?.vehicleRoot) return null;
        return exportSceneToGlbBlob(ctx.vehicleRoot);
      },
    }));

    // Initialize WebGLRenderer, Architectural Showroom, Lighting & OrbitControls ONCE
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(renderQuality === "high" ? Math.min(window.devicePixelRatio, 2) : 1);
      renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#16181c");
      scene.fog = new THREE.FogExp2("#16181c", 0.022);

      const camera = new THREE.PerspectiveCamera(
        38,
        (container.clientWidth || 1280) / (container.clientHeight || 720),
        0.08,
        120
      );
      camera.position.set(4.85, 1.85, 5.35);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.065;
      controls.enablePan = false;
      controls.minDistance = 0.25;
      controls.maxDistance = 11.5;
      controls.minPolarAngle = 0.08;
      controls.maxPolarAngle = Math.PI * 0.54; // Allow slight cabin dash look without passing below floor
      controls.target.set(0, 0.52, 0);
      controls.update();

      // Architectural Showroom Floor
      const floorGeo = new THREE.CircleGeometry(28, 72);
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = new THREE.MeshStandardMaterial({
        color: "#1b1d22",
        metalness: 0.78,
        roughness: 0.24,
        envMapIntensity: 1.1,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.receiveShadow = true;
      scene.add(floorMesh);

      // Glowing Champagne-Gold Turntable Ring (exact match to MOTRÉVA reference!)
      const ringGeo = new THREE.RingGeometry(2.72, 2.755, 96);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: "#E9D3AE",
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      const turntableRing = new THREE.Mesh(ringGeo, ringMat);
      turntableRing.position.y = 0.004;
      scene.add(turntableRing);

      // Outer faint architectural floor rings
      const outerRingGeo = new THREE.RingGeometry(4.65, 4.665, 96);
      outerRingGeo.rotateX(-Math.PI / 2);
      const outerRing = new THREE.Mesh(
        outerRingGeo,
        new THREE.MeshBasicMaterial({ color: "#C99B58", side: THREE.DoubleSide, transparent: true, opacity: 0.22 })
      );
      outerRing.position.y = 0.003;
      scene.add(outerRing);

      // Overhead Architectural Ceiling Halo Ring
      const haloGeo = new THREE.TorusGeometry(4.8, 0.055, 16, 96);
      haloGeo.rotateX(Math.PI / 2);
      const haloMat = new THREE.MeshBasicMaterial({ color: "#F3DEC0" });
      const ceilingHalo = new THREE.Mesh(haloGeo, haloMat);
      ceilingHalo.position.set(0, 4.85, 0);
      scene.add(ceilingHalo);

      // Architectural Glass Curtain Wall Columns in the background
      const mullionMat = new THREE.MeshStandardMaterial({ color: "#14161a", metalness: 0.85, roughness: 0.3 });
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.14, 9.0, 0.22), mullionMat);
        col.position.set(Math.cos(ang) * 14.5, 4.5, Math.sin(ang) * 14.5);
        col.lookAt(0, 4.5, 0);
        scene.add(col);
      }

      // Architectural Dusk Showroom Skyline Backdrop Cylinder
      const skyCanvas = document.createElement("canvas");
      skyCanvas.width = 1024;
      skyCanvas.height = 256;
      const sctx = skyCanvas.getContext("2d")!;
      const sgrad = sctx.createLinearGradient(0, 0, 0, 256);
      sgrad.addColorStop(0.0, "#191b22");
      sgrad.addColorStop(0.45, "#2d2a34");
      sgrad.addColorStop(0.76, "#b88754");
      sgrad.addColorStop(0.92, "#e4ba82");
      sgrad.addColorStop(1.0, "#232227");
      sctx.fillStyle = sgrad;
      sctx.fillRect(0, 0, 1024, 256);
      // Subtle distant skyline silhouettes
      sctx.fillStyle = "rgba(22, 24, 30, 0.78)";
      for (let bx = 0; bx < 1024; bx += 22) {
        const bh = 24 + ((bx * 37) % 64);
        sctx.fillRect(bx, 224 - bh, 16, bh + 32);
      }
      const skyTex = new THREE.CanvasTexture(skyCanvas);
      skyTex.colorSpace = THREE.SRGBColorSpace;
      const backdropCyl = new THREE.Mesh(
        new THREE.CylinderGeometry(18, 18, 11, 48, 1, true),
        new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })
      );
      backdropCyl.position.y = 4.5;
      scene.add(backdropCyl);

      // Studio 3-Point + Architectural Lighting
      const ambient = new THREE.AmbientLight("#fff4e4", 0.55);
      scene.add(ambient);

      const hemi = new THREE.HemisphereLight("#f7e7d0", "#22242a", 1.25);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight("#fff1dc", 2.6);
      keyLight.position.set(6.5, 8.5, 5.5);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 25;
      keyLight.shadow.camera.left = -5;
      keyLight.shadow.camera.right = 5;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -5;
      keyLight.shadow.bias = -0.0005;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight("#d8e4f5", 1.45);
      rimLight.position.set(-6.0, 4.5, -5.5);
      scene.add(rimLight);

      const frontFill = new THREE.DirectionalLight("#f5e3c8", 1.15);
      frontFill.position.set(2.5, 2.2, 7.5);
      scene.add(frontFill);

      const warmAccent = new THREE.PointLight("#E9D3AE", 2.4, 18);
      warmAccent.position.set(0, 4.3, 0);
      scene.add(warmAccent);

      const cabinLight = new THREE.PointLight("#fff2dd", 2.2, 3.2);
      cabinLight.position.set(0, 1.02, 0.22);
      scene.add(cabinLight);

      const animGoal = {
        pos: new THREE.Vector3(4.65, 1.62, 5.15),
        target: new THREE.Vector3(0, 0.42, 0),
        fov: 38,
        active: false,
      };

      let dirtyFrames = 4;
      const markDirty = () => {
        dirtyFrames = Math.max(dirtyFrames, 4);
      };

      const onControlStart = () => {
        animGoal.active = false;
        markDirty();
        onUserOrbitRef.current?.();
      };
      const onControlChange = () => {
        markDirty();
      };
      controls.addEventListener("start", onControlStart);
      controls.addEventListener("change", onControlChange);

      threeRef.current = {
        renderer,
        scene,
        camera,
        controls,
        vehicleRoot: null,
        turntableRing,
        ceilingHalo,
        floorMesh,
        keyLight,
        rimLight,
        animGoal,
        markDirty,
      };

      // Resize observer
      const ro = new ResizeObserver(() => {
        if (!container || !threeRef.current) return;
        const w = container.clientWidth || 1280;
        const h = container.clientHeight || 720;
        threeRef.current.camera.aspect = w / h;
        threeRef.current.camera.updateProjectionMatrix();
        threeRef.current.renderer.setSize(w, h);
        threeRef.current.markDirty();
      });
      ro.observe(container);

      let rafId = 0;
      let frameCount = 0;
      let lastFpsTime = performance.now();

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        const ctx = threeRef.current;
        if (!ctx) return;

        let shouldRender = dirtyFrames > 0 || autoRotateRef.current || ctx.animGoal.active;

        if (ctx.animGoal.active) {
          ctx.camera.position.lerp(ctx.animGoal.pos, 0.14);
          ctx.controls.target.lerp(ctx.animGoal.target, 0.14);
          if (Math.abs(ctx.camera.fov - ctx.animGoal.fov) > 0.05) {
            ctx.camera.fov += (ctx.animGoal.fov - ctx.camera.fov) * 0.14;
            ctx.camera.updateProjectionMatrix();
          }
          if (ctx.camera.position.distanceTo(ctx.animGoal.pos) < 0.015 && Math.abs(ctx.camera.fov - ctx.animGoal.fov) < 0.2) {
            ctx.animGoal.active = false;
          }
          shouldRender = true;
        }

        ctx.controls.autoRotate = autoRotateRef.current;
        ctx.controls.autoRotateSpeed = 0.85;
        const moved = ctx.controls.update();
        if (moved) shouldRender = true;

        if (shouldRender) {
          ctx.renderer.render(ctx.scene, ctx.camera);
          if (dirtyFrames > 0) dirtyFrames--;
        }

        frameCount++;
        const now = performance.now();
        if (now - lastFpsTime >= 800) {
          const measured = Math.round((frameCount * 1000) / (now - lastFpsTime));
          onFpsRef.current?.(measured);
          frameCount = 0;
          lastFpsTime = now;
        }
      };
      animate();

      return () => {
        cancelAnimationFrame(rafId);
        ro.disconnect();
        controls.removeEventListener("start", onControlStart);
        controls.removeEventListener("change", onControlChange);
        controls.dispose();
        scene.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => mat?.dispose?.());
          }
        });
        renderer.dispose();
        threeRef.current = null;
      };
    }, []);

    // Update quality setting dynamically without rebuilding scene
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;
      ctx.renderer.setPixelRatio(renderQuality === "high" ? Math.min(window.devicePixelRatio, 2) : 1);
    }, [renderQuality]);

    // Update Environment / Lighting preset dynamically
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx) return;
      const envTex = getShowroomEnvTexture(ctx.renderer, environmentPreset);
      ctx.scene.environment = envTex;

      const bgColors: Record<EnvironmentPresetKey, string> = {
        "luxury-showroom": "#18191e",
        studio: "#1a1c20",
        daylight: "#b7c8da",
        sunset: "#281e24",
        night: "#090b10",
        neutral: "#3a3d42",
      };
      ctx.scene.background = new THREE.Color(bgColors[environmentPreset]);
      ctx.scene.fog = new THREE.FogExp2(bgColors[environmentPreset], environmentPreset === "daylight" ? 0.012 : 0.022);
      ctx.keyLight.intensity = environmentPreset === "night" ? 1.3 : environmentPreset === "daylight" ? 3.0 : 2.6;
      ctx.ceilingHalo.visible = environmentPreset === "luxury-showroom" || environmentPreset === "studio";
      ctx.markDirty();
    }, [environmentPreset]);

    // Load Vehicle GLB whenever active asset path changes
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx || !vehicle?.active_asset?.file_path) return;

      let cancelled = false;
      setIsLoading(true);
      setLoadError(null);
      setLoadingProgress(0);

      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath("/draco/");
      const loader = new GLTFLoader();
      loader.setDRACOLoader(dracoLoader);

      loader.load(
        vehicle.active_asset.file_path,
        (gltf) => {
          if (cancelled || !threeRef.current) return;

          // Dispose previous vehicle cleanly
          if (threeRef.current.vehicleRoot) {
            threeRef.current.scene.remove(threeRef.current.vehicleRoot);
            threeRef.current.vehicleRoot.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const m = obj as THREE.Mesh;
                m.geometry?.dispose();
                const mats = Array.isArray(m.material) ? m.material : [m.material];
                mats.forEach((mat) => mat?.dispose?.());
              }
            });
          }

          const model = gltf.scene;
          const slug = vehicle.slug || "aurelia-gt";
          stripResidualBrandBadges(model, slug);
          normalizeLoadedVehicle(model);

          model.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              if (!m.geometry.attributes.normal) {
                m.geometry.computeVertexNormals();
              }
              m.castShadow = true;
              m.receiveShadow = true;
            }
          });
          threeRef.current.vehicleRoot = model;
          threeRef.current.scene.add(model);

          applyConfigurationToModel(
            model,
            selectedOptions,
            selectedAccessories,
            catalogOptions,
            customPaintHex,
            slug
          );

          setIsLoading(false);
          setLoadingProgress(100);
          threeRef.current?.markDirty();
        },
        (evt) => {
          if (evt.total > 0) {
            setLoadingProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
        (err) => {
          if (cancelled) return;
          console.error("GLB load error:", err);
          setLoadError(`Unable to load 3D model (${vehicle.active_asset?.file_path}).`);
          setIsLoading(false);
        }
      );

      return () => {
        cancelled = true;
        dracoLoader.dispose();
      };
    }, [vehicle?.active_asset?.file_path]);

    // Apply component-level material & accessory mutations instantly (zero model reload!)
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx?.vehicleRoot) return;
      applyConfigurationToModel(
        ctx.vehicleRoot,
        selectedOptions,
        selectedAccessories,
        catalogOptions,
        customPaintHex,
        vehicle?.slug || "aurelia-gt"
      );
      ctx.markDirty();
    }, [selectedOptions, selectedAccessories, catalogOptions, customPaintHex, vehicle?.slug]);

    useEffect(() => {
      threeRef.current?.markDirty();
    }, [autoRotate]);

    // Smooth camera preset transitions
    useEffect(() => {
      const ctx = threeRef.current;
      if (!ctx || cameraPreset === "free") return;
      const preset =
        vehicle?.active_asset?.camera_presets_json?.[cameraPreset] || DEFAULT_PRESETS[cameraPreset];
      if (!preset) return;
      ctx.animGoal.pos.set(...preset.pos);
      ctx.animGoal.target.set(...preset.target);
      ctx.animGoal.fov = cameraPreset === "interior" ? 54 : cameraPreset === "detail" ? 34 : 38;
      ctx.animGoal.active = true;
      ctx.markDirty();
    }, [cameraPreset, vehicle?.slug]);

    return (
      <div className={`relative w-full h-full overflow-hidden ${className}`}>
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#181A1D]/70 backdrop-blur-md z-20 pointer-events-none">
            <div className="glass-panel rounded-2xl px-6 py-4 text-center">
              <div className="font-serif text-lg tracking-widest text-[#F3EEE6]">
                PREPARING {vehicle?.name?.toUpperCase() || "SHOWROOM"}
              </div>
              <div className="mt-2 w-48 h-1 bg-white/10 rounded-full overflow-hidden mx-auto">
                <div
                  className="h-full bg-gradient-to-r from-[#E9D3AE] to-[#C99B58] transition-all duration-200"
                  style={{ width: `${Math.max(12, loadingProgress)}%` }}
                />
              </div>
              <div className="mt-1.5 text-xs text-[#E9D3AE]/80">{loadingProgress}%</div>
            </div>
          </div>
        )}

        {loadError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#181A1D]/85 z-20 p-6">
            <div className="glass-panel rounded-2xl p-6 max-w-md text-center border border-red-400/30">
              <p className="text-sm text-red-300 font-medium">{loadError}</p>
              <p className="text-xs text-[#F3EEE6]/70 mt-2">
                Ensure the backend server is serving static GLB assets under /assets/models/.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
