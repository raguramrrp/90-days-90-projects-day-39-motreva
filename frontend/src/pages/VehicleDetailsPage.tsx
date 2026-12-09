import React, { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import { ShowroomViewport } from "../three/ShowroomViewport";
import type { Vehicle } from "../types";
import { formatMoney } from "../utils/format";

export const VehicleDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { currency, options, selectVehicle } = useConfigStore();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [selectedVarId, setSelectedVarId] = useState<number | null>(null);

  useEffect(() => {
    if (!slug) return;
    void api.getVehicle(slug).then((v) => {
      setVehicle(v);
      const def = v.variants.find((vr) => vr.is_default) || v.variants[0];
      setSelectedVarId(def?.id ?? null);
    });
  }, [slug]);

  if (!vehicle) {
    return (
      <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC]">
        <TopNav />
        <div className="max-w-5xl mx-auto p-12 text-center text-sm text-[#F3EEE6]/70">Loading vehicle dossier...</div>
      </div>
    );
  }

  const activeVariant = vehicle.variants.find((v) => v.id === selectedVarId) || vehicle.variants[0];
  const totalStart = vehicle.base_price_inr + (activeVariant?.price_delta_inr || 0);

  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <TopNav />

      <main className="max-w-7xl w-full mx-auto px-6 py-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Interactive 3D Preview Card */}
          <div className="lg:col-span-7 glass-panel rounded-3xl overflow-hidden h-[380px] sm:h-[460px]">
            <ShowroomViewport
              vehicle={vehicle}
              selectedOptions={{}}
              selectedAccessories={[]}
              catalogOptions={options}
              customPaintHex={null}
              cameraPreset="three_quarter"
              environmentPreset="luxury-showroom"
              autoRotate={true}
              renderQuality="high"
            />
          </div>

          {/* Vehicle Dossier & Variant Selector */}
          <div className="lg:col-span-5 glass-panel rounded-3xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <span className="inline-block px-3 py-1 rounded-full text-[11px] bg-[#C99B58]/20 border border-[#E9D3AE]/40 text-[#E9D3AE]">
                {vehicle.category} · {vehicle.hero_badge}
              </span>
              <h1 className="font-serif text-4xl text-[#F3EEE6]">{vehicle.name}</h1>
              <p className="text-sm text-[#F3EEE6]/75 leading-relaxed">{vehicle.description}</p>

              <div className="pt-2 space-y-2">
                <div className="text-xs uppercase tracking-wider text-[#E9D3AE]">Powertrain Variants</div>
                {vehicle.variants.map((vr) => {
                  const active = vr.id === activeVariant?.id;
                  return (
                    <button
                      key={vr.id}
                      type="button"
                      onClick={() => setSelectedVarId(vr.id)}
                      className={`w-full p-3 rounded-2xl border text-left transition flex items-center justify-between ${
                        active ? "gold-active" : "border-white/10 bg-black/25 hover:bg-white/5"
                      }`}
                    >
                      <div>
                        <div className="text-sm font-medium text-[#F7F3EC] flex items-center gap-1.5">
                          {active && <CheckCircle2 className="w-3.5 h-3.5 text-[#E9D3AE]" />}
                          <span>{vr.name}</span>
                        </div>
                        <div className="text-[11px] text-[#F3EEE6]/60 mt-0.5">
                          {vr.powertrain} · {vr.power_hp} hp · {vr.zero_to_hundred}
                        </div>
                      </div>
                      <span className="text-xs text-[#E9D3AE]">
                        {vr.price_delta_inr === 0 ? "Base" : formatMoney(vr.price_delta_inr, currency, true)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase text-[#F3EEE6]/55">Starting Price</div>
                <div className="text-2xl font-semibold text-[#F7F3EC]">{formatMoney(totalStart, currency)}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void selectVehicle(vehicle.slug, undefined, undefined, activeVariant?.id);
                  navigate(`/studio/${vehicle.slug}`);
                }}
                className="gold-cta px-6 py-3 rounded-full text-sm font-semibold inline-flex items-center gap-2"
              >
                <span>Open in 3D Studio</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Technical Specifications Grid */}
        <div className="glass-panel rounded-3xl p-6">
          <h2 className="font-serif text-2xl text-[#F3EEE6] mb-4">Technical Specifications</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {vehicle.specifications.map((s) => (
              <div key={s.id} className="rounded-2xl bg-black/25 border border-white/10 p-4">
                <div className="text-[10px] uppercase tracking-wider text-[#E9D3AE]">{s.spec_group}</div>
                <div className="text-xs text-[#F3EEE6]/65 mt-1">{s.spec_key}</div>
                <div className="text-sm font-medium text-[#F7F3EC] mt-0.5">{s.spec_value}</div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};
