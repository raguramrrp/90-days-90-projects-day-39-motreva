import React, { useState } from "react";
import {
  CarFront,
  Check,
  ChevronDown,
  ChevronRight,
  Layers,
  Lightbulb,
  Package,
  Redo2,
  SlidersHorizontal,
  Undo2,
} from "lucide-react";
import { useConfigStore } from "../store/useConfigStore";
import { formatMoney } from "../utils/format";

const WheelSvgThumb: React.FC<{ color: string; styleType: string }> = ({ color, styleType }) => {
  const spokes = styleType === "twin5" ? 5 : styleType === "yspoke" ? 7 : styleType === "aero" ? 6 : 10;
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full">
      <circle cx="32" cy="32" r="30" fill="#181a1e" stroke="#30333a" strokeWidth="3" />
      <circle cx="32" cy="32" r="24" fill="none" stroke={color} strokeWidth="2.5" />
      {Array.from({ length: spokes }).map((_, idx) => {
        const ang = (idx * 360) / spokes;
        return (
          <g key={idx} transform={`rotate(${ang} 32 32)`}>
            <line x1="32" y1="32" x2="32" y2="9" stroke={color} strokeWidth={styleType === "aero" ? "4.5" : "2.2"} strokeLinecap="round" />
            {styleType === "yspoke" && (
              <line x1="32" y1="20" x2="26" y2="10" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
            )}
          </g>
        );
      })}
      <circle cx="32" cy="32" r="5" fill="#c99b58" stroke="#181a1e" strokeWidth="1.5" />
    </svg>
  );
};

export const RightPanel: React.FC = () => {
  const {
    currentVehicle,
    options,
    snapshot,
    currency,
    activeCategory,
    setActiveCategory,
    setOption,
    setCustomPaintHex,
    toggleAccessory,
    setVariant,
    undo,
    redo,
    undoStack,
    redoStack,
    compatibilityAlert,
    clearAlert,
  } = useConfigStore();

  const [extTab, setExtTab] = useState<"paint" | "finish" | "wrap" | "protection">("paint");
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);
  const [intTab, setIntTab] = useState<"seat_material" | "stitching" | "dash_trim" | "steering" | "ambient_light" | "floor_mats">("seat_material");
  const [wheelTab, setWheelTab] = useState<"wheel_design" | "wheel_finish" | "tyre" | "caliper" | "brake_disc">("wheel_design");

  const optsBySub = (sub: string) => options.filter((o) => o.sub_category === sub);
  const activeCode = (sub: string) => snapshot.selectedOptions[sub];
  const findOpt = (code?: string) => options.find((o) => o.option_code === code);

  const toggleAccRow = (key: string) => setOpenAccordion((prev) => (prev === key ? null : key));

  return (
    <aside className="glass-panel rounded-[22px] w-full lg:w-[348px] flex flex-col max-h-[calc(100vh-175px)] pointer-events-auto overflow-hidden">
      {/* Panel Header */}
      <div className="px-4 pt-4 pb-3 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-[#E9D3AE]" />
          <h2 className="text-[15px] font-medium text-[#F7F3EC] tracking-tight">
            Customize Your Vehicle
          </h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={undo}
            disabled={undoStack.length === 0}
            title="Undo"
            aria-label="Undo configuration change"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#F3EEE6]/75 hover:bg-white/10 disabled:opacity-30 transition"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={redoStack.length === 0}
            title="Redo"
            aria-label="Redo configuration change"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#F3EEE6]/75 hover:bg-white/10 disabled:opacity-30 transition"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Compatibility / Auto-Pairing Banner */}
      {compatibilityAlert && (
        <div className="mx-3.5 mt-2.5 px-3 py-2 rounded-xl bg-[#C99B58]/20 border border-[#E9D3AE]/40 text-[11px] text-[#F3EEE6] flex items-start justify-between gap-2">
          <span>{compatibilityAlert}</span>
          <button type="button" onClick={clearAlert} className="text-[#E9D3AE] hover:underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto glass-scroll p-4 space-y-4">
        {/* Variant selector compact pill */}
        {currentVehicle && currentVehicle.variants.length > 1 && (
          <div className="flex items-center gap-1.5 bg-black/25 p-1 rounded-xl border border-white/10">
            {currentVehicle.variants.map((v) => {
              const active = snapshot.variantId === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVariant(v.id)}
                  className={`flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition truncate ${
                    active ? "gold-active text-[#F7F3EC]" : "text-[#F3EEE6]/65 hover:text-[#F7F3EC]"
                  }`}
                >
                  {v.name.replace(currentVehicle.name.replace("MOTRÉVA ", ""), "").trim() || v.name}
                </button>
              );
            })}
          </div>
        )}

        {/* EXTERIOR CATEGORY (Reference Exact Layout) */}
        {activeCategory === "exterior" && (
          <>
            {/* Sub-tabs: Paint | Finish | Wrap | Protection */}
            <div className="grid grid-cols-4 gap-1 bg-black/25 p-1 rounded-full border border-white/10">
              {(["paint", "finish", "wrap", "protection"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setExtTab(tab)}
                  className={`py-1.5 rounded-full text-xs font-medium capitalize transition ${
                    extTab === tab ? "gold-active text-[#F7F3EC]" : "text-[#F3EEE6]/70 hover:text-[#F7F3EC]"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {extTab === "paint" && (
              <div className="space-y-3">
                <div className="grid grid-cols-5 gap-2.5">
                  {optsBySub("paint").map((opt) => {
                    const selected = !snapshot.customPaintHex && activeCode("paint") === opt.option_code;
                    return (
                      <button
                        key={opt.option_code}
                        type="button"
                        onClick={() => setOption("paint", opt.option_code)}
                        title={opt.name}
                        aria-label={opt.name}
                        className={`relative w-11 h-11 rounded-full mx-auto transition-transform ${
                          selected
                            ? "ring-2 ring-[#E9D3AE] ring-offset-2 ring-offset-[#25272B] scale-105 shadow-[0_0_16px_rgba(233,211,174,0.45)]"
                            : "ring-1 ring-white/25 hover:scale-105"
                        }`}
                        style={{
                          background: `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.45) 0%, ${
                            opt.preview_hex || "#222"
                          } 45%, #0b0c0e 100%)`,
                        }}
                      />
                    );
                  })}
                  {/* Custom Color Picker Swatch */}
                  <label
                    title="Custom Bespoke Colour"
                    className={`relative w-11 h-11 rounded-full mx-auto cursor-pointer flex items-center justify-center border border-dashed ${
                      snapshot.customPaintHex ? "border-[#E9D3AE] ring-2 ring-[#E9D3AE]/50" : "border-white/35 hover:border-[#E9D3AE]"
                    }`}
                    style={{
                      background: snapshot.customPaintHex || "conic-gradient(from 0deg, #c99b58, #7e121b, #142648, #103227, #c99b58)",
                    }}
                  >
                    <input
                      type="color"
                      aria-label="Custom paint color picker"
                      value={snapshot.customPaintHex || "#C99B58"}
                      onChange={(e) => setCustomPaintHex(e.target.value)}
                      className="sr-only"
                    />
                    <span className="text-[9px] font-semibold bg-black/60 px-1 rounded text-white">HEX</span>
                  </label>
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-b border-white/10 pb-2.5">
                  <span className="text-[#F3EEE6]/90 font-medium">
                    {snapshot.customPaintHex
                      ? `Bespoke Paint (${snapshot.customPaintHex.toUpperCase()})`
                      : findOpt(activeCode("paint"))?.name || "Select Paint"}
                  </span>
                  <span className="text-[#E9D3AE] font-medium">
                    {formatMoney(findOpt(activeCode("paint"))?.price_inr || 0, currency, true)}
                  </span>
                </div>
              </div>
            )}

            {extTab !== "paint" && (
              <div className="space-y-2">
                {optsBySub(extTab).map((opt) => {
                  const selected = activeCode(extTab) === opt.option_code;
                  return (
                    <button
                      key={opt.option_code}
                      type="button"
                      onClick={() => setOption(extTab, opt.option_code)}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition ${
                        selected ? "gold-active" : "border-white/10 bg-white/5 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-5 h-5 rounded-full border border-white/30 shrink-0"
                          style={{ backgroundColor: opt.preview_hex || "#333" }}
                        />
                        <div>
                          <div className="text-xs font-medium text-[#F7F3EC]">{opt.name}</div>
                          <div className="text-[10px] text-[#F3EEE6]/60">{opt.description}</div>
                        </div>
                      </div>
                      <span className="text-xs text-[#E9D3AE] shrink-0 ml-2">
                        {opt.price_inr === 0 ? "Included" : formatMoney(opt.price_inr, currency, true)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Wheel Options Strip (Reference Exact) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#F3EEE6]">Wheel Options</span>
                <button
                  type="button"
                  onClick={() => setActiveCategory("wheels")}
                  className="text-[11px] text-[#E9D3AE] hover:underline flex items-center gap-0.5"
                >
                  View All <ChevronRight className="w-3 h-3" />
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {optsBySub("wheel_design").map((opt) => {
                  const selected = activeCode("wheel_design") === opt.option_code;
                  const styleType = String((opt.material_params_json as any)?.spokeStyle || "multi");
                  return (
                    <button
                      key={opt.option_code}
                      type="button"
                      onClick={() => setOption("wheel_design", opt.option_code)}
                      title={`${opt.name} (${formatMoney(opt.price_inr, currency, true)})`}
                      className={`w-12 h-12 rounded-full p-0.5 transition mx-auto ${
                        selected
                          ? "ring-2 ring-[#E9D3AE] shadow-[0_0_14px_rgba(233,211,174,0.4)]"
                          : "opacity-80 hover:opacity-100 ring-1 ring-white/20"
                      }`}
                    >
                      <WheelSvgThumb color={opt.preview_hex || "#b8bcc4"} styleType={styleType} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Accordion Sections (Body Kit, Lighting, Exterior Accessories, Roof Options) */}
            <div className="space-y-1.5 pt-1">
              {[
                { key: "body_kit", label: "Body Kit", icon: CarFront },
                { key: "lighting", label: "Lighting", icon: Lightbulb },
                { key: "ext_acc", label: "Exterior Accessories", icon: Package },
                { key: "roof_options", label: "Roof Options", icon: Layers },
              ].map(({ key, label, icon: Icon }) => {
                const isOpen = openAccordion === key;
                return (
                  <div key={key} className="rounded-xl border border-white/10 bg-black/20 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleAccRow(key)}
                      className="w-full px-3 py-2.5 flex items-center justify-between text-xs text-[#F3EEE6]/90 hover:bg-white/5 transition"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 text-[#E9D3AE]/85" />
                        <span>{label}</span>
                      </span>
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[#E9D3AE]" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-[#F3EEE6]/50" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-2.5 pb-2.5 space-y-1.5 border-t border-white/10 pt-2">
                        {key === "ext_acc"
                          ? options
                              .filter((o) => o.group_name === "accessories")
                              .map((acc) => {
                                const on = snapshot.selectedAccessories.includes(acc.option_code);
                                return (
                                  <button
                                    key={acc.option_code}
                                    type="button"
                                    onClick={() => toggleAccessory(acc.option_code)}
                                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[11px] border transition ${
                                      on ? "gold-active text-[#F7F3EC]" : "border-white/10 text-[#F3EEE6]/75 hover:bg-white/5"
                                    }`}
                                  >
                                    <span>{acc.name}</span>
                                    <span className="text-[#E9D3AE]">{formatMoney(acc.price_inr, currency, true)}</span>
                                  </button>
                                );
                              })
                          : optsBySub(key).map((opt) => {
                              const selected = activeCode(key) === opt.option_code;
                              return (
                                <button
                                  key={opt.option_code}
                                  type="button"
                                  onClick={() => setOption(key, opt.option_code)}
                                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[11px] border transition ${
                                    selected
                                      ? "gold-active text-[#F7F3EC]"
                                      : "border-white/10 text-[#F3EEE6]/75 hover:bg-white/5"
                                  }`}
                                >
                                  <span>{opt.name}</span>
                                  <span className="text-[#E9D3AE]">
                                    {opt.price_inr === 0 ? "Std" : formatMoney(opt.price_inr, currency, true)}
                                  </span>
                                </button>
                              );
                            })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* INTERIOR CATEGORY */}
        {activeCategory === "interior" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1 bg-black/25 p-1 rounded-xl border border-white/10">
              {(
                [
                  ["seat_material", "Seats"],
                  ["stitching", "Stitching"],
                  ["dash_trim", "Dash"],
                  ["steering", "Wheel"],
                  ["ambient_light", "Ambient"],
                  ["floor_mats", "Mats"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setIntTab(k)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                    intTab === k ? "gold-active text-[#F7F3EC]" : "text-[#F3EEE6]/70 hover:text-[#F7F3EC]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              {optsBySub(intTab).map((opt) => {
                const selected = activeCode(intTab) === opt.option_code;
                return (
                  <button
                    key={opt.option_code}
                    type="button"
                    onClick={() => setOption(intTab, opt.option_code)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition ${
                      selected ? "gold-active" : "border-white/10 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-6 h-6 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: opt.preview_hex || "#666" }}
                      />
                      <div>
                        <div className="text-xs font-medium text-[#F7F3EC]">{opt.name}</div>
                        <div className="text-[10px] text-[#F3EEE6]/60">{opt.description}</div>
                      </div>
                    </div>
                    <span className="text-xs text-[#E9D3AE] shrink-0 ml-2">
                      {opt.price_inr === 0 ? "Included" : formatMoney(opt.price_inr, currency, true)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* WHEELS, TYRES & BRAKES CATEGORY */}
        {activeCategory === "wheels" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1 bg-black/25 p-1 rounded-xl border border-white/10">
              {(
                [
                  ["wheel_design", "Alloys"],
                  ["wheel_finish", "Finish"],
                  ["tyre", "Tyres"],
                  ["caliper", "Calipers"],
                  ["brake_disc", "Rotors"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setWheelTab(k)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition ${
                    wheelTab === k ? "gold-active text-[#F7F3EC]" : "text-[#F3EEE6]/70 hover:text-[#F7F3EC]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              {optsBySub(wheelTab).map((opt) => {
                const selected = activeCode(wheelTab) === opt.option_code;
                return (
                  <button
                    key={opt.option_code}
                    type="button"
                    onClick={() => setOption(wheelTab, opt.option_code)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition ${
                      selected ? "gold-active" : "border-white/10 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {wheelTab === "wheel_design" ? (
                        <div className="w-8 h-8 shrink-0">
                          <WheelSvgThumb
                            color={opt.preview_hex || "#b8bcc4"}
                            styleType={String((opt.material_params_json as any)?.spokeStyle || "multi")}
                          />
                        </div>
                      ) : (
                        <span
                          className="w-6 h-6 rounded-full border border-white/30 shrink-0"
                          style={{ backgroundColor: opt.preview_hex || "#444" }}
                        />
                      )}
                      <div>
                        <div className="text-xs font-medium text-[#F7F3EC]">{opt.name}</div>
                        <div className="text-[10px] text-[#F3EEE6]/60">{opt.description}</div>
                      </div>
                    </div>
                    <span className="text-xs text-[#E9D3AE] shrink-0 ml-2">
                      {opt.price_inr === 0 ? "Included" : formatMoney(opt.price_inr, currency, true)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ACCESSORIES CATEGORY */}
        {activeCategory === "accessories" && (
          <div className="space-y-2">
            <div className="text-[11px] text-[#E9D3AE]/80 uppercase tracking-wider">
              Compatible Touring & Protection Accessories
            </div>
            {options
              .filter((o) => o.group_name === "accessories")
              .map((acc) => {
                const on = snapshot.selectedAccessories.includes(acc.option_code);
                return (
                  <button
                    key={acc.option_code}
                    type="button"
                    onClick={() => toggleAccessory(acc.option_code)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition ${
                      on ? "gold-active" : "border-white/10 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    <div className="pr-2">
                      <div className="text-xs font-medium text-[#F7F3EC] flex items-center gap-1.5">
                        {on && <Check className="w-3.5 h-3.5 text-[#E9D3AE]" />}
                        <span>{acc.name}</span>
                      </div>
                      <div className="text-[10px] text-[#F3EEE6]/60 mt-0.5">{acc.description}</div>
                    </div>
                    <span className="text-xs text-[#E9D3AE] shrink-0">
                      {formatMoney(acc.price_inr, currency, true)}
                    </span>
                  </button>
                );
              })}
          </div>
        )}

        {/* DETAILS CATEGORY */}
        {activeCategory === "details" && (
          <div className="space-y-3">
            {["window_trim", "window_tint"].map((sub) => (
              <div key={sub} className="space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider text-[#E9D3AE]/80">
                  {sub === "window_trim" ? "Exterior Trim, Handles & Exhaust" : "Glass & Privacy Tint"}
                </div>
                {optsBySub(sub).map((opt) => {
                  const selected = activeCode(sub) === opt.option_code;
                  return (
                    <button
                      key={opt.option_code}
                      type="button"
                      onClick={() => setOption(sub, opt.option_code)}
                      className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-left transition ${
                        selected ? "gold-active" : "border-white/10 bg-white/5 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-5 h-5 rounded-full border border-white/30"
                          style={{ backgroundColor: opt.preview_hex || "#333" }}
                        />
                        <div>
                          <div className="text-xs font-medium text-[#F7F3EC]">{opt.name}</div>
                          <div className="text-[10px] text-[#F3EEE6]/60">{opt.description}</div>
                        </div>
                      </div>
                      <span className="text-xs text-[#E9D3AE]">
                        {opt.price_inr === 0 ? "Included" : formatMoney(opt.price_inr, currency, true)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
