import React from "react";
import { Armchair, ArrowRight, Disc, Eye } from "lucide-react";
import { useConfigStore } from "../store/useConfigStore";

export const PreviewCards: React.FC = () => {
  const { setCameraPreset, setActiveCategory, cameraPreset } = useConfigStore();

  const cards = [
    {
      id: "interior",
      title: "Interior View",
      icon: Armchair,
      active: cameraPreset === "interior",
      onClick: () => {
        setActiveCategory("interior");
        setCameraPreset("interior");
      },
      gradient: "from-[#4a321f]/85 via-[#251d17]/75 to-[#18191c]/90",
      accent: "#C99B58",
    },
    {
      id: "detail",
      title: "Detail View",
      icon: Disc,
      active: cameraPreset === "detail",
      onClick: () => {
        setActiveCategory("wheels");
        setCameraPreset("detail");
      },
      gradient: "from-[#2d1a1e]/85 via-[#222428]/75 to-[#15161a]/90",
      accent: "#b81620",
    },
    {
      id: "rear",
      title: "Rear View",
      icon: Eye,
      active: cameraPreset === "rear",
      onClick: () => {
        setCameraPreset("rear");
      },
      gradient: "from-[#2c2824]/85 via-[#1f2126]/75 to-[#141519]/90",
      accent: "#E9D3AE",
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3 w-full pointer-events-auto">
      {cards.map(({ id, title, icon: Icon, active, onClick, gradient, accent }) => (
        <button
          key={id}
          type="button"
          onClick={onClick}
          className={`group relative h-14 sm:h-20 rounded-xl sm:rounded-2xl overflow-hidden text-left border transition-all bg-gradient-to-br ${gradient} ${
            active
              ? "border-[#E9D3AE]/70 shadow-[0_0_20px_rgba(201,155,88,0.28)]"
              : "border-white/20 hover:border-[#E9D3AE]/50"
          }`}
        >
          {/* Stylized automotive preview vector silhouette */}
          <svg
            viewBox="0 0 220 90"
            className="absolute inset-0 w-full h-full opacity-55 group-hover:scale-105 transition-transform duration-300"
          >
            {id === "interior" && (
              <>
                <path d="M18 74 Q60 28 130 34 Q180 38 205 68 L205 88 L18 88 Z" fill="#8b5930" opacity="0.55" />
                <circle cx="152" cy="46" r="18" fill="none" stroke="#e9d3ae" strokeWidth="3.5" opacity="0.7" />
                <rect x="75" y="42" width="52" height="16" rx="4" fill="#1e242c" stroke="#c99b58" strokeWidth="1" />
              </>
            )}
            {id === "detail" && (
              <>
                <circle cx="110" cy="45" r="36" fill="none" stroke="#c8cdd4" strokeWidth="3" opacity="0.5" />
                <circle cx="110" cy="45" r="24" fill="none" stroke="#e9d3ae" strokeWidth="2" opacity="0.6" />
                <path d="M128 32 A22 22 0 0 1 128 58" fill="none" stroke={accent} strokeWidth="7" strokeLinecap="round" />
              </>
            )}
            {id === "rear" && (
              <>
                <path d="M24 62 Q65 30 155 32 L195 56 L195 72 L24 72 Z" fill="#2c3038" opacity="0.7" />
                <line x1="56" y1="48" x2="178" y2="48" stroke="#e03038" strokeWidth="3" strokeLinecap="round" />
                <circle cx="72" cy="70" r="12" fill="#181a1d" stroke="#888" strokeWidth="2" />
                <circle cx="164" cy="70" r="12" fill="#181a1d" stroke="#888" strokeWidth="2" />
              </>
            )}
          </svg>

          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
          <div className="relative z-10 h-full p-3 flex items-end justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F7F3EC]">
              <Icon className="w-3.5 h-3.5 text-[#E9D3AE]" />
              <span>{title}</span>
              <ArrowRight className="w-3 h-3 text-[#E9D3AE] group-hover:translate-x-0.5 transition-transform" />
            </span>
          </div>
        </button>
      ))}
    </div>
  );
};
