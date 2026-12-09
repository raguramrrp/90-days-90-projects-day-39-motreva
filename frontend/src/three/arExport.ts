import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

export interface ArCapabilityStatus {
  webXrSupported: boolean;
  quickLookSupported: boolean;
  sceneViewerSupported: boolean;
  canExportGlb: boolean;
  message: string;
}

export async function detectArCapability(): Promise<ArCapabilityStatus> {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  let webXrSupported = false;

  if (typeof navigator !== "undefined" && "xr" in navigator && (navigator as any).xr?.isSessionSupported) {
    try {
      webXrSupported = await (navigator as any).xr.isSessionSupported("immersive-ar");
    } catch {
      webXrSupported = false;
    }
  }

  const supported = webXrSupported || isIos || isAndroid;
  return {
    webXrSupported,
    quickLookSupported: isIos,
    sceneViewerSupported: isAndroid,
    canExportGlb: true,
    message: supported
      ? "Device supports Augmented Reality placement. Export your configured 3D vehicle as GLB to view at 1:1 scale."
      : "Desktop browser detected without WebXR immersive-ar hardware. You can still export the exact configured GLB model for mobile AR inspection.",
  };
}

export async function exportSceneToGlbBlob(object: THREE.Object3D): Promise<Blob> {
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      object,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(new Blob([result], { type: "model/gltf-binary" }));
        } else {
          const json = JSON.stringify(result);
          resolve(new Blob([json], { type: "model/gltf+json" }));
        }
      },
      (err) => reject(err),
      { binary: true }
    );
  });
}
