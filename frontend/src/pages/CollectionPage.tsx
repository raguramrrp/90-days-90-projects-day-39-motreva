import React, { useMemo, useState } from "react";
import { ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import { formatMoney } from "../utils/format";

const CATEGORIES = ["All", "SUV", "Sports", "Coupe", "Electric", "Roadster"];

export const CollectionPage: React.FC = () => {
  const navigate = useNavigate();
  const { vehicles, currency, selectVehicle } = useConfigStore();
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"featured" | "price_asc" | "price_desc">("featured");

  const filtered = useMemo(() => {
    const list = vehicles.filter((v) => {
      const catOk = category === "All" || v.category.toLowerCase() === category.toLowerCase();
      const q = search.trim().toLowerCase();
      const qOk =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.tagline.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
    if (sort === "price_asc") return [...list].sort((a, b) => a.base_price_inr - b.base_price_inr);
    if (sort === "price_desc") return [...list].sort((a, b) => b.base_price_inr - a.base_price_inr);
    return list;
  }, [vehicles, category, search, sort]);

  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <TopNav />

      <main className="max-w-7xl w-full mx-auto px-6 py-8 space-y-6 flex-1">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#E9D3AE]">MOTRÉVA Atelier Lineup</div>
            <h1 className="font-serif text-4xl text-[#F3EEE6] mt-1">Vehicle Collection</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="glass-control rounded-full px-3.5 py-2 flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[#E9D3AE]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search models..."
                className="bg-transparent text-xs text-[#F7F3EC] focus:outline-none w-44"
              />
            </div>

            <div className="glass-control rounded-full px-3 py-2 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#E9D3AE]" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as any)}
                className="bg-transparent text-xs text-[#F7F3EC] focus:outline-none"
              >
                <option value="featured" className="bg-[#181A1D]">Featured</option>
                <option value="price_asc" className="bg-[#181A1D]">Price: Low to High</option>
                <option value="price_desc" className="bg-[#181A1D]">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition ${
                category === cat ? "gold-active text-[#F7F3EC]" : "glass-control text-[#F3EEE6]/70 hover:text-[#F7F3EC]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Vehicle Cards Grid */}
        {filtered.length === 0 ? (
          <div className="glass-panel rounded-3xl p-12 text-center text-sm text-[#F3EEE6]/65">
            No vehicles match your filter criteria.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((v) => {
              const defVar = v.variants.find((vr) => vr.is_default) || v.variants[0];
              return (
                <div key={v.id} className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4 hover:border-[#E9D3AE]/45 transition">
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#C99B58]/20 text-[#E9D3AE] border border-[#E9D3AE]/30">
                        {v.category}
                      </span>
                      <span className="text-[#F3EEE6]/55">{v.active_asset?.node_count || 62} 3D Components</span>
                    </div>

                    {/* Stylized Architectural Silhouette Preview */}
                    <div className="my-4 h-36 rounded-2xl bg-gradient-to-b from-[#262930] to-[#16181c] border border-white/10 flex items-center justify-center relative overflow-hidden">
                      <div className="absolute bottom-3 w-4/5 h-4 rounded-full border border-[#E9D3AE]/30" />
                      <svg viewBox="0 0 240 100" className="w-52 h-24">
                        <path
                          d={
                            v.category === "SUV"
                              ? "M24 68 L36 42 L78 24 L158 24 L204 42 L214 68 Z"
                              : v.category === "Coupe"
                                ? "M22 70 L40 48 L88 30 L154 30 L212 52 L218 70 Z"
                                : "M24 68 L38 45 L82 28 L156 28 L206 46 L216 68 Z"
                          }
                          fill="#25282f"
                          stroke="#E9D3AE"
                          strokeWidth="1.4"
                        />
                        <circle cx="68" cy="70" r="14" fill="#14161a" stroke="#C99B58" strokeWidth="2.2" />
                        <circle cx="176" cy="70" r="14" fill="#14161a" stroke="#C99B58" strokeWidth="2.2" />
                      </svg>
                    </div>

                    <h2 className="font-serif text-2xl text-[#F3EEE6]">{v.name}</h2>
                    <p className="text-xs text-[#F3EEE6]/65 mt-1">{v.tagline}</p>

                    {defVar && (
                      <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-white/10 text-[11px]">
                        <div>
                          <div className="text-[#F3EEE6]/50">Power</div>
                          <div className="font-medium text-[#F7F3EC]">{defVar.power_hp} hp</div>
                        </div>
                        <div>
                          <div className="text-[#F3EEE6]/50">0–100 km/h</div>
                          <div className="font-medium text-[#F7F3EC]">{defVar.zero_to_hundred}</div>
                        </div>
                        <div>
                          <div className="text-[#F3EEE6]/50">Drivetrain</div>
                          <div className="font-medium text-[#F7F3EC]">{defVar.drivetrain}</div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] uppercase text-[#F3EEE6]/55">Starting At</div>
                      <div className="text-base font-semibold text-[#E9D3AE]">
                        {formatMoney(v.base_price_inr, currency)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/vehicles/${v.slug}`}
                        className="glass-control px-3 py-2 rounded-full text-xs text-[#F3EEE6] hover:border-[#E9D3AE]/40"
                      >
                        Details
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          void selectVehicle(v.slug);
                          navigate(`/studio/${v.slug}`);
                        }}
                        className="gold-cta px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <span>Customize</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
