import React from "react";
import { ArrowRight, Camera, GitCompare, Shield, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import { ShowroomViewport } from "../three/ShowroomViewport";
import { formatMoney } from "../utils/format";

export const HomePage: React.FC = () => {
  const { currentVehicle, vehicles, options, snapshot, currency } = useConfigStore();

  return (
    <div className="relative min-h-screen bg-[#181A1D] text-[#F7F3EC] overflow-hidden flex flex-col">
      {/* Live 3D Showroom Backdrop */}
      <div className="fixed inset-0 z-0 opacity-90">
        <ShowroomViewport
          vehicle={currentVehicle}
          selectedOptions={snapshot.selectedOptions}
          selectedAccessories={snapshot.selectedAccessories}
          catalogOptions={options}
          customPaintHex={snapshot.customPaintHex}
          cameraPreset="three_quarter"
          environmentPreset="luxury-showroom"
          autoRotate={true}
          renderQuality="high"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#181A1D]/90 via-[#181A1D]/45 to-transparent" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#181A1D] via-transparent to-[#181A1D]/60" />
      </div>

      <TopNav />

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-6 py-10 flex flex-col justify-between gap-12">
        <div className="max-w-xl mt-6 space-y-6">
          <div className="inline-flex items-center gap-2 glass-control px-3.5 py-1.5 rounded-full text-[11px] uppercase tracking-[0.2em] text-[#E9D3AE]">
            MOTRÉVA Digital Atelier
          </div>
          <h1 className="font-serif text-5xl sm:text-6xl font-medium tracking-wide text-[#F3EEE6] leading-[1.05]">
            The Art of Personal Motion
          </h1>
          <p className="text-sm sm:text-base text-[#F3EEE6]/75 leading-relaxed">
            Configure every surface, forged alloy, brake caliper, cabin leather, and aerodynamic detail in our real-time
            architectural 3D showroom.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to={`/studio/${currentVehicle?.slug || "aurelia-gt"}`}
              className="gold-cta px-6 py-3 rounded-full text-sm font-semibold inline-flex items-center gap-2 transition"
            >
              <span>Enter 3D Studio</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/collection"
              className="glass-control px-6 py-3 rounded-full text-sm font-medium text-[#F7F3EC] hover:border-[#E9D3AE]/50 transition"
            >
              Explore Collection ({vehicles.length})
            </Link>
          </div>
        </div>

        {/* Highlighted Atelier Modules */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            {
              to: "/studio/aurelia-gt",
              icon: Sparkles,
              title: "3D Component Studio",
              desc: "62-part interactive PBR vehicle customizer with live pricing.",
            },
            {
              to: "/compare",
              icon: GitCompare,
              title: "Side-by-Side Compare",
              desc: "Synchronized dual 3D builds & specification delta.",
            },
            {
              to: "/photography",
              icon: Camera,
              title: "Virtual Photography",
              desc: "Studio lighting presets & 1080p/4K WebGL render capture.",
            },
            {
              to: "/admin",
              icon: Shield,
              title: "Atelier Administration",
              desc: "GLB asset hierarchy inspector, options & analytics.",
            },
          ].map(({ to, icon: Icon, title, desc }) => (
            <Link
              key={to}
              to={to}
              className="glass-panel rounded-2xl p-4 hover:border-[#E9D3AE]/50 transition group"
            >
              <Icon className="w-5 h-5 text-[#E9D3AE] mb-2.5" />
              <div className="text-sm font-medium text-[#F7F3EC] flex items-center justify-between">
                <span>{title}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#E9D3AE] opacity-0 group-hover:opacity-100 transition" />
              </div>
              <p className="text-xs text-[#F3EEE6]/65 mt-1">{desc}</p>
            </Link>
          ))}
        </div>

        {/* Featured Vehicle Strip */}
        <div className="glass-bottom rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-[#E9D3AE]">Featured Model</div>
            <div className="font-serif text-2xl text-[#F3EEE6]">{currentVehicle?.name || "MOTRÉVA Aurelia GT"}</div>
          </div>
          <div className="flex items-center gap-6">
            <div>
              <div className="text-[10px] uppercase text-[#F3EEE6]/55">Starting From</div>
              <div className="text-lg font-semibold text-[#F7F3EC]">
                {formatMoney(currentVehicle?.base_price_inr ?? 1890000, currency)}
              </div>
            </div>
            <Link
              to={`/vehicles/${currentVehicle?.slug || "aurelia-gt"}`}
              className="glass-control px-4 py-2 rounded-full text-xs text-[#F7F3EC] hover:border-[#E9D3AE]/50"
            >
              Specifications
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};
