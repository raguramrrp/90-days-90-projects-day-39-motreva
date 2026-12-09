import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Camera,
  ChevronRight,
  Home,
  Maximize2,
  Minimize2,
  RotateCw,
  Search,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BottomBar } from "../components/BottomBar";
import { LeftDock } from "../components/LeftDock";
import { PreviewCards } from "../components/PreviewCards";
import { RightPanel } from "../components/RightPanel";
import { SaveConfigModal } from "../components/SaveConfigModal";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import { detectArCapability, type ArCapabilityStatus } from "../three/arExport";
import { ShowroomViewport, type ShowroomViewportHandle } from "../three/ShowroomViewport";

interface StudioPageProps {
  initialCategory?: "exterior" | "interior" | "wheels" | "accessories" | "details";
}

export const StudioPage: React.FC<StudioPageProps> = ({ initialCategory }) => {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const viewportRef = useRef<ShowroomViewportHandle | null>(null);
  const studioWrapperRef = useRef<HTMLDivElement | null>(null);

  const {
    vehicles,
    currentVehicle,
    options,
    snapshot,
    cameraPreset,
    environmentPreset,
    autoRotate,
    renderQuality,
    showFps,
    fps,
    selectVehicle,
    setActiveCategory,
    setCameraPreset,
    setAutoRotate,
    setFps,
    setLatestCaptureDataUrl,
  } = useConfigStore();

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [capturePreview, setCapturePreview] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [arModalOpen, setArModalOpen] = useState(false);
  const [arStatus, setArStatus] = useState<ArCapabilityStatus | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (slug && currentVehicle?.slug !== slug) {
      void selectVehicle(slug);
    }
  }, [slug, currentVehicle?.slug]);

  useEffect(() => {
    if (initialCategory) {
      setActiveCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const handleOpenSave = () => {
    const thumb = viewportRef.current?.captureDataUrl(640, 360) ?? null;
    setCapturePreview(thumb);
    setSaveModalOpen(true);
  };

  const handleQuickCapture = () => {
    const url = viewportRef.current?.captureDataUrl();
    if (!url) return;
    setLatestCaptureDataUrl(url);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentVehicle?.slug || "motreva"}-studio.png`;
    a.click();
    showToast("3D studio frame captured & downloaded.");
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && studioWrapperRef.current) {
        await studioWrapperRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      showToast("Fullscreen is unavailable in this browser context.");
    }
  };

  const handleOpenAr = async () => {
    const status = await detectArCapability();
    setArStatus(status);
    setArModalOpen(true);
  };

  const handleExportGlb = async () => {
    const blob = await viewportRef.current?.exportConfiguredGlb();
    if (!blob) {
      showToast("Wait for the 3D vehicle to finish loading before exporting.");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentVehicle?.slug || "motreva"}-configured.glb`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported configured 3D GLB for AR / mobile preview.");
  };

  const filteredSearchVehicles = vehicles.filter((v) =>
    v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    v.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div ref={studioWrapperRef} className="relative min-h-screen w-full overflow-hidden bg-[#181A1D] flex flex-col">
      {/* FULL-BLEED 3D SHOWROOM VIEWPORT */}
      <div className="fixed inset-0 z-0">
        <ShowroomViewport
          ref={viewportRef}
          vehicle={currentVehicle}
          selectedOptions={snapshot.selectedOptions}
          selectedAccessories={snapshot.selectedAccessories}
          catalogOptions={options}
          customPaintHex={snapshot.customPaintHex}
          cameraPreset={cameraPreset}
          environmentPreset={environmentPreset}
          autoRotate={autoRotate}
          renderQuality={renderQuality}
          onFpsSample={setFps}
          onUserOrbit={() => {
            if (cameraPreset !== "free") setCameraPreset("free");
          }}
        />
        {/* Subtle atmospheric edge vignette so glass panels read cleanly */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_45%_45%,transparent_38%,rgba(16,17,20,0.65)_100%)]" />
      </div>

      {/* FLOATING TOP NAVIGATION */}
      <TopNav onOpenSaveModal={handleOpenSave} onOpenSearch={() => setSearchOpen(true)} />

      {/* MAIN WORKSPACE OVERLAY */}
      <div className="relative z-10 flex-1 flex flex-col justify-between px-4 sm:px-6 pb-4 pt-1 pointer-events-none">
        {/* Breadcrumb + Model Quick Switch */}
        <div className="flex items-center justify-between gap-2 pointer-events-auto mb-2">
          <div className="flex items-center gap-1.5 text-xs text-[#F3EEE6]/75">
            <Link to="/" className="hover:text-[#E9D3AE] flex items-center gap-1">
              <Home className="w-3.5 h-3.5 text-[#E9D3AE]" />
            </Link>
            <ChevronRight className="w-3 h-3 text-white/40" />
            <Link to="/collection" className="hover:text-[#E9D3AE]">
              {currentVehicle?.hero_badge || "Grand Tourer"}
            </Link>
            <ChevronRight className="w-3 h-3 text-white/40" />
            <span className="text-[#F7F3EC] font-medium">Customization</span>
          </div>

          <div className="flex items-center gap-2">
            {showFps && (
              <span className="glass-control px-2.5 py-1 rounded-full text-[10px] font-mono text-[#E9D3AE]">
                {fps} FPS
              </span>
            )}
            <select
              aria-label="Select vehicle model"
              value={currentVehicle?.slug || "aurelia-gt"}
              onChange={(e) => {
                void selectVehicle(e.target.value);
                navigate(`/studio/${e.target.value}`);
              }}
              className="glass-control px-3 py-1 rounded-full text-xs text-[#F7F3EC] bg-[#202226]/80 focus:outline-none focus:border-[#E9D3AE]"
            >
              {vehicles.map((v) => (
                <option key={v.slug} value={v.slug} className="bg-[#181A1D] text-[#F7F3EC]">
                  {v.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* CENTER 3-COLUMN STAGE: Left Dock | Interactive 360° Viewport | Right Customization Panel */}
        <div className="flex-1 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 my-auto">
          {/* Left Category & Camera Dock */}
          <div className="order-2 lg:order-1 self-start lg:self-center">
            <LeftDock />
          </div>

          {/* Center Viewport HUD Controls (360° Arrows + Bottom-Right Action Icons + Preview Cards) */}
          <div className="order-1 lg:order-2 flex-1 flex flex-col justify-end min-h-[300px] sm:min-h-[360px] lg:min-h-[420px] gap-2.5 sm:gap-3">
            {/* Spacer so the 3D vehicle stays unobstructed in the center */}
            <div className="flex-1" />

            {/* 360° Rotation Ring Controls + Corner Tool Buttons */}
            <div className="relative flex items-center justify-center pointer-events-auto">
              <div className="glass-control rounded-full px-3 py-1 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => viewportRef.current?.nudgeRotation(-Math.PI / 6)}
                  aria-label="Rotate vehicle left"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#F3EEE6]/85 hover:text-[#E9D3AE] hover:bg-white/10 transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRotate(!autoRotate)}
                  title="Toggle 360° auto-rotation"
                  className={`flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full transition ${
                    autoRotate ? "text-[#E9D3AE]" : "text-[#F3EEE6]"
                  }`}
                >
                  <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? "animate-spin" : ""}`} />
                  <span>360°</span>
                </button>
                <button
                  type="button"
                  onClick={() => viewportRef.current?.nudgeRotation(Math.PI / 6)}
                  aria-label="Rotate vehicle right"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#F3EEE6]/85 hover:text-[#E9D3AE] hover:bg-white/10 transition"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Right-aligned circular viewport utilities (Fullscreen, Camera Capture, AR Preview) */}
              <div className="hidden sm:flex items-center gap-2 absolute right-0">
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  title="Fullscreen"
                  aria-label="Toggle fullscreen"
                  className="glass-control w-9 h-9 rounded-full flex items-center justify-center text-[#F3EEE6]/85 hover:text-[#E9D3AE] transition"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleQuickCapture}
                  title="Capture 3D Render"
                  aria-label="Capture 3D render"
                  className="glass-control w-9 h-9 rounded-full flex items-center justify-center text-[#F3EEE6]/85 hover:text-[#E9D3AE] transition"
                >
                  <Camera className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleOpenAr}
                  title="AR Preview / Export GLB"
                  aria-label="AR vehicle preview"
                  className="glass-control w-9 h-9 rounded-full flex items-center justify-center text-[#F3EEE6]/85 hover:text-[#E9D3AE] transition"
                >
                  <Box className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Three Bottom Preview Cards (Interior View, Detail View, Rear View) */}
            <PreviewCards />
          </div>

          {/* Right Customization Glass Panel */}
          <div className="order-3 self-stretch lg:self-center">
            <RightPanel />
          </div>
        </div>

        {/* BOTTOM FLOATING PRICING & ACTION BAR */}
        <div className="mt-3">
          <BottomBar onSaveClick={handleOpenSave} onAddToGarageClick={handleOpenSave} />
        </div>
      </div>

      {/* TOAST */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 glass-panel px-4 py-2 rounded-full text-xs text-[#E9D3AE]">
          {toast}
        </div>
      )}

      {/* SAVE MODAL */}
      <SaveConfigModal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        thumbnailDataUrl={capturePreview}
      />

      {/* SEARCH OVERLAY */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-start justify-center pt-24 p-4" onClick={() => setSearchOpen(false)}>
          <div className="glass-panel rounded-3xl max-w-lg w-full p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-white/15 pb-3">
              <Search className="w-4 h-4 text-[#E9D3AE]" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search MOTRÉVA models (SUV, Sedan, Coupe, EV)..."
                className="flex-1 bg-transparent text-sm text-[#F7F3EC] focus:outline-none"
              />
              <button type="button" onClick={() => setSearchOpen(false)} className="text-[#F3EEE6]/60 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {filteredSearchVehicles.map((v) => (
                <button
                  key={v.slug}
                  type="button"
                  onClick={() => {
                    void selectVehicle(v.slug);
                    navigate(`/studio/${v.slug}`);
                    setSearchOpen(false);
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-white/10 text-left transition"
                >
                  <div>
                    <div className="text-sm font-medium text-[#F7F3EC]">{v.name}</div>
                    <div className="text-xs text-[#F3EEE6]/60">{v.category} · {v.tagline}</div>
                  </div>
                  <span className="text-xs text-[#E9D3AE]">Customize →</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AR PREVIEW & GLB EXPORT MODAL */}
      {arModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setArModalOpen(false)}>
          <div className="glass-panel rounded-3xl max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl text-[#F3EEE6]">AR Vehicle Preview</h3>
              <button type="button" onClick={() => setArModalOpen(false)} className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#F3EEE6]/80 leading-relaxed">
              {arStatus?.message || "Checking device WebXR / QuickLook compatibility..."}
            </p>
            <div className="rounded-xl bg-black/30 border border-white/10 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#F3EEE6]/60">WebXR Immersive AR</span>
                <span className={arStatus?.webXrSupported ? "text-emerald-400" : "text-[#E9D3AE]"}>
                  {arStatus?.webXrSupported ? "Supported" : "Unavailable on Desktop"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#F3EEE6]/60">Configured GLB Export</span>
                <span className="text-emerald-400">Ready (1:1 Metric Scale)</span>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setArModalOpen(false)} className="glass-control px-4 py-2 rounded-full text-xs">
                Return to Studio
              </button>
              <button type="button" onClick={handleExportGlb} className="gold-cta px-4 py-2 rounded-full text-xs font-semibold">
                Export Configured .GLB
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
