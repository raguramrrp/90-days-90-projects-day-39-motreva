import React, { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { useParams } from "react-router-dom";
import { api } from "../api/client";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import type { PricingBreakdown } from "../types";
import { formatMoney } from "../utils/format";

export const SummaryPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const { currentVehicle, snapshot, currency } = useConfigStore();
  const [includeTax, setIncludeTax] = useState(true);
  const [breakdown, setBreakdown] = useState<PricingBreakdown | null>(null);

  useEffect(() => {
    const load = async () => {
      if (id) {
        const cfg = await api.getSavedConfig(Number(id));
        const res = await api.calculatePrice({
          vehicle_slug: cfg.vehicle_slug,
          variant_id: cfg.variant_id,
          selected_options: cfg.selected_options_json?.options || {},
          selected_accessories: cfg.selected_options_json?.accessories || [],
          currency,
          include_tax: includeTax,
        });
        setBreakdown(res);
      } else if (currentVehicle) {
        const res = await api.calculatePrice({
          vehicle_slug: currentVehicle.slug,
          variant_id: snapshot.variantId,
          selected_options: snapshot.selectedOptions,
          selected_accessories: snapshot.selectedAccessories,
          currency,
          include_tax: includeTax,
        });
        setBreakdown(res);
      }
    };
    void load();
  }, [id, currentVehicle?.slug, snapshot, currency, includeTax]);

  const exportJson = () => {
    if (!breakdown) return;
    const blob = new Blob([JSON.stringify(breakdown, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${breakdown.vehicle_slug}-summary.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <div className="print:hidden">
        <TopNav />
      </div>

      <main className="max-w-4xl w-full mx-auto px-6 py-8 space-y-6 flex-1">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#E9D3AE]">MOTRÉVA Atelier Dossier</div>
            <h1 className="font-serif text-4xl text-[#F3EEE6] mt-1">Configuration Summary</h1>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <label className="glass-control px-3 py-2 rounded-full text-xs flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={includeTax} onChange={(e) => setIncludeTax(e.target.checked)} className="accent-[#C99B58]" />
              <span>Include Est. GST (18%)</span>
            </label>
            <button type="button" onClick={exportJson} className="glass-control px-3.5 py-2 rounded-full text-xs flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-[#E9D3AE]" /> JSON
            </button>
            <button type="button" onClick={() => window.print()} className="gold-cta px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5">
              <Printer className="w-3.5 h-3.5" /> Print / Save PDF
            </button>
          </div>
        </div>

        {!breakdown ? (
          <div className="glass-panel rounded-3xl p-8 text-center text-sm text-[#F3EEE6]/70">Calculating itemized summary...</div>
        ) : (
          <div className="glass-panel rounded-3xl p-6 space-y-6">
            <div className="flex flex-wrap justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="font-serif text-3xl text-[#F3EEE6]">{breakdown.vehicle_name}</div>
                <div className="text-xs text-[#E9D3AE] mt-0.5">{breakdown.variant_name}</div>
              </div>
              <div className="text-right">
                <div className="text-[11px] uppercase text-[#F3EEE6]/55">Estimated Total</div>
                <div className="text-2xl font-semibold text-[#E9D3AE]">
                  {formatMoney(breakdown.display_total_inr, currency)}
                </div>
              </div>
            </div>

            {!breakdown.compatibility_valid && (
              <div className="p-3 rounded-xl bg-red-500/20 border border-red-400/40 text-xs text-red-200">
                Compatibility alerts: {breakdown.compatibility_issues.join(" ")}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex justify-between text-sm py-2 border-b border-white/10">
                <span>Base Vehicle & Variant</span>
                <span className="font-medium">{formatMoney(breakdown.base_price_inr + breakdown.variant_delta_inr, currency)}</span>
              </div>
              {breakdown.items.map((it) => (
                <div key={it.option_code} className="flex justify-between text-xs py-1.5 border-b border-white/5">
                  <div>
                    <span className="text-[#F7F3EC]">{it.name}</span>
                    <span className="text-[#F3EEE6]/50 ml-2 capitalize">({it.sub_category.replace("_", " ")})</span>
                  </div>
                  <span className="text-[#E9D3AE]">
                    {it.net_price_inr === 0 ? "Included" : formatMoney(it.net_price_inr, currency, true)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 space-y-1.5 text-sm">
              <div className="flex justify-between text-[#F3EEE6]/70">
                <span>Subtotal (Vehicle + Options + Accessories)</span>
                <span>{formatMoney(breakdown.subtotal_inr, currency)}</span>
              </div>
              {includeTax && (
                <div className="flex justify-between text-[#F3EEE6]/70">
                  <span>Estimated Tax (18%)</span>
                  <span>{formatMoney(breakdown.tax_inr, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-semibold text-[#F7F3EC] pt-2 border-t border-white/15">
                <span>Total Configuration Estimate</span>
                <span className="text-[#E9D3AE]">{formatMoney(breakdown.display_total_inr, currency)}</span>
              </div>
            </div>

            <p className="text-[11px] text-[#F3EEE6]/55 border-t border-white/10 pt-3">
              {breakdown.pricing_disclaimer}
            </p>
          </div>
        )}
      </main>
    </div>
  );
};
