import React, { useEffect, useRef, useState } from "react";
import { Camera, Download, Eye, EyeOff, RotateCw, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import { ShowroomViewport, type ShowroomViewportHandle } from "../three/ShowroomViewport";
import type { CameraPresetKey, EnvironmentPresetKey, PhotographyCapture } from "../types";

const ENVS: { key: EnvironmentPresetKey; label: string }[] = [
  { key: "luxury-showroom", label: "Luxury Showroom" },
  { key: "studio", label: "Studio Dark" },
  { key: "daylight", label: "Daylight" },
  { key: "sunset", label: "Golden Sunset" },
  { key: "night", label: "Night" },
  { key: "neutral", label: "Neutral Gallery" },
];

const ANGLES: { key: CameraPresetKey; label: string }[] = [
  { key: "three_quarter", label: "3/4 Hero" },
  { key: "front", label: "Front" },
  { key: "side", label: "Profile" },
  { key: "rear", label: "Rear 3/4" },
  { key: "interior", label: "Cabin" },
  { key: "detail", label: "Wheel Detail" },
];

export const PhotographyPage: React.FC = () => {
  const viewportRef = useRef<ShowroomViewportHandle | null>(null);
  const { currentVehicle, snapshot, options, user } = useConfigStore();
  const [env, setEnv] = useState<EnvironmentPresetKey>("luxury-showroom");
  const [angle, setAngle] = useState<CameraPresetKey>("three_quarter");
  const [resolution, setResolution] = useState<"1920x1080" | "3840x2160">("1920x1080");
  const [hideHud, setHideHud] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [captures, setCaptures] = useState<PhotographyCapture[]>([]);
  const [lastImage, setLastImage] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      void api.listCaptures().then(setCaptures).catch(() => {});
    }
  }, [user?.id]);

  const handleCapture = async (saveToBackend: boolean) => {
    const [w, h] = resolution.split("x").map(Number);
    const dataUrl = viewportRef.current?.captureDataUrl(w, h);
    if (!dataUrl || !currentVehicle) return;
    setLastImage(dataUrl);

    if (saveToBackend && user) {
      try {
        const saved = await api.saveCapture({
          vehicle_slug: currentVehicle.slug,
          title: `${currentVehicle.name} — ${env} (${angle})`,
          environment_preset: env,
          camera_preset: angle,
          resolution,
          image_data_url: dataUrl,
        });
        setCaptures((prev) => [saved, ...prev]);
        setStatusMsg("Captured & saved to your studio gallery.");
      } catch (err: any) {
        setStatusMsg(err?.message || "Failed to save capture.");
      }
    } else {
      setStatusMsg(`Rendered ${resolution} PNG frame ready for download.`);
    }
  };

  const downloadImage = (url: string, filename: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
  };

  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      {!hideHud && <TopNav />}

      <main className="max-w-7xl w-full mx-auto px-6 py-6 space-y-6 flex-1">
        {!hideHud && (
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-[#E9D3AE]">Live WebGL Render Capture</div>
              <h1 className="font-serif text-4xl text-[#F3EEE6] mt-1">Virtual Photography Studio</h1>
            </div>
            <button
              type="button"
              onClick={() => setHideHud(true)}
              className="glass-control px-4 py-2 rounded-full text-xs flex items-center gap-1.5"
            >
              <EyeOff className="w-3.5 h-3.5 text-[#E9D3AE]" /> Hide Controls
            </button>
          </div>
        )}

        <div className="relative rounded-3xl overflow-hidden border border-white/20 h-[440px] sm:h-[540px]">
          <ShowroomViewport
            ref={viewportRef}
            vehicle={currentVehicle}
            selectedOptions={snapshot.selectedOptions}
            selectedAccessories={snapshot.selectedAccessories}
            catalogOptions={options}
            customPaintHex={snapshot.customPaintHex}
            cameraPreset={angle}
            environmentPreset={env}
            autoRotate={autoSpin}
            renderQuality="high"
          />

          {hideHud && (
            <button
              type="button"
              onClick={() => setHideHud(false)}
              className="absolute top-4 right-4 glass-control px-3.5 py-2 rounded-full text-xs flex items-center gap-1.5 z-20"
            >
              <Eye className="w-3.5 h-3.5 text-[#E9D3AE]" /> Show Studio Controls
            </button>
          )}
        </div>

        {!hideHud && (
          <>
            <div className="glass-panel rounded-3xl p-5 grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
              <div className="space-y-2">
                <div className="text-[11px] uppercase tracking-wider text-[#E9D3AE]">Lighting & Environment</div>
                <div className="flex flex-wrap gap-1.5">
                  {ENVS.map((e) => (
                    <button
                      key={e.key}
                      type="button"
                      onClick={() => setEnv(e.key)}
                      className={`px-3 py-1.5 rounded-full text-xs transition ${
                        env === e.key ? "gold-active text-[#F7F3EC]" : "glass-control text-[#F3EEE6]/70"
                      }`}
                    >
                      {e.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] uppercase tracking-wider text-[#E9D3AE]">Camera Framing</div>
                <div className="flex flex-wrap gap-1.5">
                  {ANGLES.map((a) => (
                    <button
                      key={a.key}
                      type="button"
                      onClick={() => setAngle(a.key)}
                      className={`px-3 py-1.5 rounded-full text-xs transition ${
                        angle === a.key ? "gold-active text-[#F7F3EC]" : "glass-control text-[#F3EEE6]/70"
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAutoSpin((s) => !s)}
                    className={`px-3 py-1.5 rounded-full text-xs flex items-center gap-1 ${
                      autoSpin ? "gold-active" : "glass-control text-[#F3EEE6]/70"
                    }`}
                  >
                    <RotateCw className="w-3 h-3" /> Spin
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] uppercase tracking-wider text-[#E9D3AE]">Resolution & Capture</div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value as any)}
                    className="glass-control px-3 py-2 rounded-full text-xs bg-[#202226] text-[#F7F3EC]"
                  >
                    <option value="1920x1080">1080p FHD (1920×1080)</option>
                    <option value="3840x2160">4K UHD (3840×2160)</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => void handleCapture(Boolean(user))}
                    className="gold-cta px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" /> Capture Frame
                  </button>

                  {lastImage && (
                    <button
                      type="button"
                      onClick={() => downloadImage(lastImage, `${currentVehicle?.slug || "motreva"}-${resolution}.png`)}
                      className="glass-control px-3.5 py-2 rounded-full text-xs flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#E9D3AE]" /> Download PNG
                    </button>
                  )}
                </div>
                {statusMsg && <div className="text-[11px] text-[#E9D3AE]">{statusMsg}</div>}
              </div>
            </div>

            {captures.length > 0 && (
              <div className="glass-panel rounded-3xl p-5 space-y-3">
                <h2 className="font-serif text-2xl text-[#F3EEE6]">Saved Studio Captures</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {captures.map((c) => (
                    <div key={c.id} className="rounded-2xl overflow-hidden bg-black/30 border border-white/15">
                      <img src={c.image_data_url} alt={c.title} className="w-full h-40 object-cover" />
                      <div className="p-3 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-medium text-[#F7F3EC] truncate max-w-[180px]">{c.title}</div>
                          <div className="text-[10px] text-[#F3EEE6]/55">{c.resolution}</div>
                        </div>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => downloadImage(c.image_data_url, `motreva-capture-${c.id}.png`)}
                            className="p-1.5 rounded-full hover:bg-white/10 text-[#E9D3AE]"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await api.deleteCapture(c.id);
                              setCaptures((p) => p.filter((x) => x.id !== c.id));
                            }}
                            className="p-1.5 rounded-full hover:bg-red-500/20 text-red-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
