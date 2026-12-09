import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import { ShowroomViewport } from "../three/ShowroomViewport";
import type { CameraPresetKey, SavedConfiguration } from "../types";
import { formatMoney } from "../utils/format";

export const ComparePage: React.FC = () => {
  const [params] = useSearchParams();
  const { vehicles, options, user, currency, snapshot } = useConfigStore();
  const [savedBuilds, setSavedBuilds] = useState<SavedConfiguration[]>([]);
  const [leftKey, setLeftKey] = useState<string>("vehicle:aurelia-gt");
  const [rightKey, setRightKey] = useState<string>("current");
  const [syncCamera, setSyncCamera] = useState<CameraPresetKey>("three_quarter");

  useEffect(() => {
    if (user) {
      void api.listGarage().then((list) => {
        setSavedBuilds(list);
        const lq = params.get("left");
        const rq = params.get("right");
        if (lq) setLeftKey(`saved:${lq}`);
        if (rq) setRightKey(`saved:${rq}`);
      });
    }
  }, [user?.id]);

  const resolveSide = (key: string) => {
    if (key === "current") {
      const v = vehicles[0] || null;
      return {
        label: "Current Studio Configuration",
        vehicle: v,
        opts: snapshot.selectedOptions,
        accs: snapshot.selectedAccessories,
        totalInr:
          (v?.base_price_inr || 1890000) +
          Object.values(snapshot.selectedOptions).reduce(
            (sum, code) => sum + (options.find((o) => o.option_code === code)?.price_inr || 0),
            0
          ) +
          snapshot.selectedAccessories.reduce(
            (sum, code) => sum + (options.find((o) => o.option_code === code)?.price_inr || 0),
            0
          ),
      };
    }
    if (key.startsWith("saved:")) {
      const id = Number(key.split(":")[1]);
      const cfg = savedBuilds.find((b) => b.id === id);
      const v = vehicles.find((vh) => vh.slug === cfg?.vehicle_slug) || vehicles[0] || null;
      return {
        label: cfg?.name || "Saved Build",
        vehicle: v,
        opts: cfg?.selected_options_json?.options || {},
        accs: cfg?.selected_options_json?.accessories || [],
        totalInr: cfg?.total_price_inr || v?.base_price_inr || 0,
      };
    }
    const slug = key.replace("vehicle:", "");
    const v = vehicles.find((vh) => vh.slug === slug) || vehicles[0] || null;
    return {
      label: `${v?.name || "Vehicle"} (Factory Standard)`,
      vehicle: v,
      opts: {},
      accs: [],
      totalInr: v?.base_price_inr || 0,
    };
  };

  const left = resolveSide(leftKey);
  const right = resolveSide(rightKey);
  const priceDiff = right.totalInr - left.totalInr;

  const allSubKeys = Array.from(new Set([...Object.keys(left.opts), ...Object.keys(right.opts)]));

  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <TopNav />

      <main className="max-w-7xl w-full mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#E9D3AE]">Synchronized Visual Diff</div>
            <h1 className="font-serif text-4xl text-[#F3EEE6] mt-1">Vehicle Comparison</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["three_quarter", "front", "side", "rear", "interior"] as CameraPresetKey[]).map((cam) => (
              <button
                key={cam}
                type="button"
                onClick={() => setSyncCamera(cam)}
                className={`px-3.5 py-1.5 rounded-full text-xs capitalize transition ${
                  syncCamera === cam ? "gold-active text-[#F7F3EC]" : "glass-control text-[#F3EEE6]/70"
                }`}
              >
                {cam.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {/* Selectors + Synchronized Dual 3D Viewports */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[
            { side: left, keyVal: leftKey, setKey: setLeftKey, tag: "Specification A" },
            { side: right, keyVal: rightKey, setKey: setRightKey, tag: "Specification B" },
          ].map(({ side, keyVal, setKey, tag }) => (
            <div key={tag} className="glass-panel rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-wider text-[#E9D3AE]">{tag}</span>
                <select
                  value={keyVal}
                  onChange={(e) => setKey(e.target.value)}
                  className="glass-control px-3 py-1.5 rounded-full text-xs bg-[#202226] text-[#F7F3EC]"
                >
                  <option value="current">Current Studio Build</option>
                  {vehicles.map((v) => (
                    <option key={v.slug} value={`vehicle:${v.slug}`}>
                      {v.name} (Factory Standard)
                    </option>
                  ))}
                  {savedBuilds.map((b) => (
                    <option key={b.id} value={`saved:${b.id}`}>
                      Garage: {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="h-64 rounded-2xl overflow-hidden border border-white/10">
                <ShowroomViewport
                  vehicle={side.vehicle}
                  selectedOptions={side.opts}
                  selectedAccessories={side.accs}
                  catalogOptions={options}
                  customPaintHex={null}
                  cameraPreset={syncCamera}
                  environmentPreset="luxury-showroom"
                  autoRotate={false}
                  renderQuality="adaptive"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  <div className="font-serif text-xl text-[#F3EEE6]">{side.label}</div>
                  <div className="text-xs text-[#F3EEE6]/60">{side.vehicle?.category}</div>
                </div>
                <div className="text-lg font-semibold text-[#E9D3AE]">
                  {formatMoney(side.totalInr, currency)}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Price Delta Banner */}
        <div className="glass-bottom rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="text-[#F3EEE6]/75">Configuration Price Difference (B vs A)</span>
          <span className="text-lg font-semibold text-[#E9D3AE]">
            {priceDiff >= 0 ? "+" : ""}
            {formatMoney(priceDiff, currency)}
          </span>
        </div>

        {/* Option-by-Option Matrix */}
        <div className="glass-panel rounded-3xl p-5 overflow-x-auto">
          <h2 className="font-serif text-2xl text-[#F3EEE6] mb-3">Component & Specification Comparison</h2>
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-white/15 text-[#E9D3AE]">
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 pr-4">{left.label}</th>
                <th className="py-2">{right.label}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {allSubKeys.map((k) => {
                const lName = options.find((o) => o.option_code === left.opts[k])?.name || "Factory Standard";
                const rName = options.find((o) => o.option_code === right.opts[k])?.name || "Factory Standard";
                const diff = lName !== rName;
                return (
                  <tr key={k} className={diff ? "bg-[#C99B58]/10" : ""}>
                    <td className="py-2.5 pr-4 capitalize text-[#F3EEE6]/65">{k.replace("_", " ")}</td>
                    <td className="py-2.5 pr-4">{lName}</td>
                    <td className="py-2.5 font-medium">{rName}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
};
