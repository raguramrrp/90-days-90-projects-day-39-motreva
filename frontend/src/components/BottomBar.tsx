import React from "react";
import { ArrowRight, FileText, Heart, RotateCcw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useConfigStore } from "../store/useConfigStore";
import { formatMoney } from "../utils/format";

interface BottomBarProps {
  onSaveClick: () => void;
  onAddToGarageClick: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({ onSaveClick, onAddToGarageClick }) => {
  const navigate = useNavigate();
  const { currentVehicle, pricing, currency, resetToFactory } = useConfigStore();

  const basePrice = (pricing?.base_price_inr ?? currentVehicle?.base_price_inr ?? 0) + (pricing?.variant_delta_inr ?? 0);
  const optionsTotal = (pricing?.options_price_inr ?? 0) + (pricing?.accessories_price_inr ?? 0);
  const total = pricing?.total_inr ?? basePrice + optionsTotal;

  return (
    <div className="glass-bottom rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 pointer-events-auto">
      {/* Left: Vehicle Mini Preview & Itemized Totals */}
      <div className="flex items-center gap-3 sm:gap-5 flex-wrap">
        <div className="hidden sm:flex items-center gap-2.5 pr-2">
          <div className="w-16 h-10 rounded-xl bg-gradient-to-br from-[#2b2e35] to-[#16181c] border border-white/15 flex items-center justify-center overflow-hidden">
            <svg viewBox="0 0 80 40" className="w-14 h-8">
              <path d="M8 26 L18 14 L52 12 L70 22 L72 28 L8 28 Z" fill="#2c3038" stroke="#E9D3AE" strokeWidth="1" />
              <circle cx="22" cy="29" r="5.5" fill="#111" stroke="#C99B58" strokeWidth="1.2" />
              <circle cx="58" cy="29" r="5.5" fill="#111" stroke="#C99B58" strokeWidth="1.2" />
            </svg>
          </div>
        </div>

        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#F3EEE6]/55">Base Price</div>
          <div className="text-sm sm:text-base font-medium text-[#F3EEE6]">
            {formatMoney(basePrice, currency)}
          </div>
        </div>

        <div className="h-7 w-px bg-white/15 hidden sm:block" />

        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#F3EEE6]/55">Options</div>
          <div className="text-sm sm:text-base font-medium text-[#F3EEE6]">
            {formatMoney(optionsTotal, currency)}
          </div>
        </div>

        <div className="h-7 w-px bg-white/15 hidden sm:block" />

        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#E9D3AE]/80">Configuration Total</div>
          <div className="text-base sm:text-xl font-semibold text-[#F7F3EC] tracking-tight">
            {formatMoney(total, currency)}
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate("/summary")}
          className="hidden xl:inline-flex items-center gap-1.5 text-xs text-[#E9D3AE] hover:underline ml-2"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>View Summary</span>
        </button>
      </div>

      {/* Right: Reset | Save | Add to Garage -> */}
      <div className="flex items-center gap-2 ml-auto">
        <button
          type="button"
          onClick={resetToFactory}
          className="glass-control px-3.5 py-2 rounded-full text-xs font-medium text-[#F3EEE6]/85 hover:text-[#F7F3EC] flex items-center gap-1.5 transition"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#E9D3AE]" />
          <span>Reset</span>
        </button>

        <button
          type="button"
          onClick={onSaveClick}
          className="glass-control px-4 py-2 rounded-full text-xs font-medium text-[#F3EEE6]/90 hover:text-[#F7F3EC] flex items-center gap-1.5 transition"
        >
          <Heart className="w-3.5 h-3.5 text-[#E9D3AE]" />
          <span>Save</span>
        </button>

        <button
          type="button"
          onClick={onAddToGarageClick}
          className="gold-cta px-5 py-2 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-2 transition"
        >
          <span>Add to Garage</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
