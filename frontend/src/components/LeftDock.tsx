import React from "react";
import { Armchair, Car, Disc, Gem, Puzzle } from "lucide-react";
import type { CameraPresetKey } from "../types";
import { useConfigStore } from "../store/useConfigStore";

const CATEGORIES = [
  { key: "exterior", label: "Exterior", icon: Car },
  { key: "interior", label: "Interior", icon: Armchair },
  { key: "wheels", label: "Wheels", icon: Disc },
  { key: "accessories", label: "Accessories", icon: Puzzle },
  { key: "details", label: "Details", icon: Gem },
] as const;

const CAMERA_MODES: { key: CameraPresetKey; label: string }[] = [
  { key: "front", label: "Front" },
  { key: "side", label: "Side" },
  { key: "rear", label: "Rear" },
  { key: "interior", label: "Interior" },
  { key: "top", label: "Top" },
  { key: "free", label: "Free Camera" },
];

export const LeftDock: React.FC = () => {
  const { activeCategory, setActiveCategory, cameraPreset, setCameraPreset } = useConfigStore();

  return (
    <div className="flex flex-col gap-3 pointer-events-auto">
      {/* Main Left Category Navigation (Reference Exact) */}
      <aside className="glass-panel rounded-[20px] p-2 w-40 sm:w-44 flex flex-col gap-1">
        {CATEGORIES.map(({ key, label, icon: Icon }) => {
          const active = activeCategory === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveCategory(key)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-xs sm:text-sm font-medium transition-all ${
                active
                  ? "gold-active text-[#F7F3EC]"
                  : "text-[#F3EEE6]/75 hover:text-[#F7F3EC] hover:bg-white/5 border border-transparent"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#E9D3AE]" : "text-[#F3EEE6]/70"}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </aside>

      {/* Compact Left-Side Camera Presets */}
      <div className="glass-control rounded-2xl p-2 w-40 sm:w-44">
        <div className="text-[10px] uppercase tracking-[0.16em] text-[#E9D3AE]/75 px-2 pb-1.5">
          Camera Angle
        </div>
        <div className="grid grid-cols-2 gap-1">
          {CAMERA_MODES.map((m) => {
            const active = cameraPreset === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setCameraPreset(m.key)}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition text-center ${
                  active
                    ? "gold-active text-[#F7F3EC]"
                    : "text-[#F3EEE6]/70 hover:text-[#F7F3EC] hover:bg-white/5"
                } ${m.key === "free" ? "col-span-2" : ""}`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
