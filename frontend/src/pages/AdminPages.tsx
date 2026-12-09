import React, { useEffect, useState } from "react";
import { Box, CheckCircle2, DollarSign, Layers, Plus, Shield, Sliders, Upload } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../api/client";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import { formatMoney } from "../utils/format";

const AdminNav: React.FC = () => {
  const { pathname } = useLocation();
  const links = [
    { to: "/admin", label: "Analytics", icon: Shield },
    { to: "/admin/vehicles", label: "Vehicle Catalogue", icon: Layers },
    { to: "/admin/assets", label: "3D Assets & Hierarchy", icon: Box },
    { to: "/admin/options", label: "Option Catalogue", icon: Sliders },
    { to: "/admin/pricing", label: "Pricing Manager", icon: DollarSign },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {links.map(({ to, label, icon: Icon }) => {
        const active = pathname === to;
        return (
          <Link
            key={to}
            to={to}
            className={`px-4 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 transition ${
              active ? "gold-active text-[#F7F3EC]" : "glass-control text-[#F3EEE6]/75 hover:text-[#F7F3EC]"
            }`}
          >
            <Icon className="w-3.5 h-3.5 text-[#E9D3AE]" />
            <span>{label}</span>
          </Link>
        );
      })}
    </div>
  );
};

const AdminGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useConfigStore();
  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
        <TopNav />
        <main className="max-w-xl mx-auto p-8 mt-12 glass-panel rounded-3xl text-center space-y-4">
          <h1 className="font-serif text-3xl text-[#F3EEE6]">Curator Access Required</h1>
          <p className="text-xs text-[#F3EEE6]/70">
            Sign in with an administrator account (e.g., Admin Curator Demo on the Auth page) to manage vehicles,
            options, pricing, and 3D assets.
          </p>
          <Link to="/auth" className="gold-cta inline-block px-5 py-2 rounded-full text-xs font-semibold">
            Go to Sign In
          </Link>
        </main>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <TopNav />
      <main className="max-w-7xl w-full mx-auto px-6 py-8 space-y-6 flex-1">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#E9D3AE]">MOTRÉVA Atelier Backoffice</div>
            <h1 className="font-serif text-4xl text-[#F3EEE6] mt-1">Administration Suite</h1>
          </div>
          <AdminNav />
        </div>
        {children}
      </main>
    </div>
  );
};

export const AdminDashboardPage: React.FC = () => {
  const { currency } = useConfigStore();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    void api.getAdminAnalytics().then(setData).catch(() => {});
  }, []);

  return (
    <AdminGuard>
      {!data ? (
        <div className="glass-panel rounded-3xl p-8 text-sm text-[#F3EEE6]/70">Loading live database analytics...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              ["Saved Builds", data.summary.saved_configurations],
              ["Published Vehicles", data.summary.published_vehicles],
              ["Catalogue Options", data.summary.catalog_options],
              ["Registered Users", data.summary.registered_users],
              ["Avg Build Total", formatMoney(data.summary.average_build_inr, currency)],
            ].map(([label, val]) => (
              <div key={String(label)} className="glass-panel rounded-2xl p-4">
                <div className="text-[11px] text-[#F3EEE6]/60">{label}</div>
                <div className="text-2xl font-semibold text-[#E9D3AE] mt-1">{val}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="glass-panel rounded-3xl p-5 space-y-3">
              <h2 className="font-serif text-2xl text-[#F3EEE6]">Popular Models (Database)</h2>
              {data.popular_vehicles.map((pv: any) => (
                <div key={pv.slug} className="flex items-center justify-between text-xs py-2 border-b border-white/10">
                  <span>{pv.name}</span>
                  <span className="text-[#E9D3AE] font-medium">{pv.builds} saved builds</span>
                </div>
              ))}
            </div>

            <div className="glass-panel rounded-3xl p-5 space-y-3">
              <h2 className="font-serif text-2xl text-[#F3EEE6]">Most Selected Options</h2>
              {data.most_selected_options.length === 0 ? (
                <p className="text-xs text-[#F3EEE6]/60">No saved option items recorded yet.</p>
              ) : (
                data.most_selected_options.map((op: any) => (
                  <div key={op.option_code} className="flex items-center justify-between text-xs py-2 border-b border-white/10">
                    <span>{op.name}</span>
                    <span className="text-[#E9D3AE]">{op.selections}×</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </AdminGuard>
  );
};

export const AdminVehiclesPage: React.FC = () => {
  const { currency, initApp } = useConfigStore();
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [form, setForm] = useState({ slug: "", name: "", category: "SUV", base_price_inr: 1950000, tagline: "" });
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => setVehicles(await api.getVehicles({ include_unpublished: true }));
  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createVehicle(form);
      setForm({ slug: "", name: "", category: "SUV", base_price_inr: 1950000, tagline: "" });
      await load();
      await initApp();
      setMsg("Vehicle added to catalogue.");
    } catch (err: any) {
      setMsg(err?.message || "Failed to create vehicle.");
    }
  };

  return (
    <AdminGuard>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-4 glass-panel rounded-3xl p-5 space-y-3 h-fit">
          <h2 className="font-serif text-2xl text-[#F3EEE6]">Add Vehicle Model</h2>
          <input
            required
            placeholder="Slug (e.g. zenith-gt)"
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs"
          />
          <input
            required
            placeholder="Display Name (e.g. MOTRÉVA Zenith GT)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-[#181A1D] border border-white/15 text-xs"
          >
            <option value="SUV">SUV</option>
            <option value="Sedan">Sedan</option>
            <option value="Coupe">Coupe</option>
            <option value="Electric">Electric</option>
            <option value="Hatchback">Hatchback</option>
          </select>
          <input
            type="number"
            required
            value={form.base_price_inr}
            onChange={(e) => setForm({ ...form, base_price_inr: Number(e.target.value) })}
            className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs"
          />
          <input
            placeholder="Tagline"
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs"
          />
          <button type="submit" className="w-full gold-cta py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Add Vehicle
          </button>
          {msg && <div className="text-xs text-[#E9D3AE]">{msg}</div>}
        </form>

        <div className="lg:col-span-8 glass-panel rounded-3xl p-5 space-y-3">
          <h2 className="font-serif text-2xl text-[#F3EEE6]">Catalogue Vehicles</h2>
          {vehicles.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-black/25 border border-white/10 text-xs">
              <div>
                <div className="text-sm font-medium text-[#F7F3EC]">{v.name}</div>
                <div className="text-[#F3EEE6]/60">{v.category} · {formatMoney(v.base_price_inr, currency)}</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.updateVehicle(v.slug, { is_published: !v.is_published });
                  await load();
                }}
                className={`px-3 py-1.5 rounded-full border ${
                  v.is_published ? "border-emerald-400/40 text-emerald-300" : "border-white/20 text-[#F3EEE6]/60"
                }`}
              >
                {v.is_published ? "Published" : "Unpublished"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </AdminGuard>
  );
};

export const AdminAssetsPage: React.FC = () => {
  const { vehicles } = useConfigStore();
  const [selectedSlug, setSelectedSlug] = useState("aurelia-gt");
  const [validation, setValidation] = useState<any>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const inspect = async (slug: string) => {
    setSelectedSlug(slug);
    const res = await api.validateAsset(slug);
    setValidation(res);
  };

  useEffect(() => {
    void inspect(selectedSlug);
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("version", "1.1.0");
    try {
      await api.uploadAsset(selectedSlug, fd);
      setUploadStatus(`Uploaded ${file.name} and inspected hierarchy.`);
      await inspect(selectedSlug);
    } catch (err: any) {
      setUploadStatus(err?.message || "Upload failed.");
    }
  };

  return (
    <AdminGuard>
      <div className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <select
              value={selectedSlug}
              onChange={(e) => void inspect(e.target.value)}
              className="glass-control px-4 py-2 rounded-full text-xs bg-[#181A1D]"
            >
              {vehicles.map((v) => (
                <option key={v.slug} value={v.slug}>
                  {v.name} ({v.slug})
                </option>
              ))}
            </select>
            <label className="gold-cta px-4 py-2 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" /> Upload GLB/glTF
              <input type="file" accept=".glb,.gltf" onChange={handleUpload} className="sr-only" />
            </label>
          </div>
          {uploadStatus && <span className="text-xs text-[#E9D3AE]">{uploadStatus}</span>}
        </div>

        {validation && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-2xl bg-black/25 p-4 border border-white/10">
                <div className="text-[#F3EEE6]/60">Active Asset Path</div>
                <div className="font-mono text-[#E9D3AE] mt-1">{validation.file_path}</div>
              </div>
              <div className="rounded-2xl bg-black/25 p-4 border border-white/10">
                <div className="text-[#F3EEE6]/60">Named Component Nodes</div>
                <div className="text-xl font-semibold mt-1">{validation.node_count}</div>
              </div>
              <div className="rounded-2xl bg-black/25 p-4 border border-white/10">
                <div className="text-[#F3EEE6]/60">Core Mapping Validation</div>
                <div className={`text-sm font-medium mt-1 flex items-center gap-1 ${validation.valid ? "text-emerald-400" : "text-red-300"}`}>
                  <CheckCircle2 className="w-4 h-4" />
                  {validation.valid ? "All Core Components Present" : `Missing: ${validation.missing_components?.join(", ")}`}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs uppercase tracking-wider text-[#E9D3AE] mb-2">
                Inspected GLB Node Hierarchy ({validation.present_components?.length || 0} nodes)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 max-h-64 overflow-y-auto glass-scroll">
                {(validation.present_components || []).map((node: string) => (
                  <div key={node} className="px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 text-[11px] font-mono text-[#F3EEE6]/85 truncate">
                    {node}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminGuard>
  );
};

export const AdminOptionsPage: React.FC = () => {
  const { currency } = useConfigStore();
  const [opts, setOpts] = useState<any[]>([]);
  const [form, setForm] = useState({
    option_code: "",
    category_slug: "exterior",
    sub_category: "paint",
    name: "",
    price_inr: 25000,
    preview_hex: "#C99B58",
  });
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => setOpts(await api.getOptions());
  useEffect(() => {
    void load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createOption({
        ...form,
        material_params_json: { color: form.preview_hex },
        component_targets_json: ["body_shell"],
      });
      setForm({ ...form, option_code: "", name: "" });
      await load();
      setMsg("Option created.");
    } catch (err: any) {
      setMsg(err?.message || "Failed to add option.");
    }
  };

  return (
    <AdminGuard>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleAdd} className="lg:col-span-4 glass-panel rounded-3xl p-5 space-y-3 h-fit">
          <h2 className="font-serif text-2xl text-[#F3EEE6]">Add Customization Option</h2>
          <input required placeholder="Option Code (e.g. paint_gold_leaf)" value={form.option_code} onChange={(e) => setForm({ ...form, option_code: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs" />
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs" />
          <select value={form.category_slug} onChange={(e) => setForm({ ...form, category_slug: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-[#181A1D] border border-white/15 text-xs">
            <option value="exterior">Exterior</option>
            <option value="interior">Interior</option>
            <option value="wheels">Wheels</option>
            <option value="accessories">Accessories</option>
            <option value="details">Details</option>
          </select>
          <input required placeholder="Sub-Category (e.g. paint)" value={form.sub_category} onChange={(e) => setForm({ ...form, sub_category: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs" />
          <div className="flex gap-2">
            <input type="number" required value={form.price_inr} onChange={(e) => setForm({ ...form, price_inr: Number(e.target.value) })} className="flex-1 px-3 py-2 rounded-xl bg-black/35 border border-white/15 text-xs" />
            <input type="color" value={form.preview_hex} onChange={(e) => setForm({ ...form, preview_hex: e.target.value })} className="w-10 h-9 rounded-lg bg-transparent" />
          </div>
          <button type="submit" className="w-full gold-cta py-2 rounded-full text-xs font-semibold">Create Option</button>
          {msg && <div className="text-xs text-[#E9D3AE]">{msg}</div>}
        </form>

        <div className="lg:col-span-8 glass-panel rounded-3xl p-5 space-y-2 max-h-[540px] overflow-y-auto glass-scroll">
          <h2 className="font-serif text-2xl text-[#F3EEE6] mb-2">Option Catalogue ({opts.length})</h2>
          {opts.map((o) => (
            <div key={o.option_code} className="flex items-center justify-between p-2.5 rounded-xl bg-black/25 border border-white/10 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-4 h-4 rounded-full border border-white/30" style={{ backgroundColor: o.preview_hex || "#444" }} />
                <div>
                  <span className="font-medium text-[#F7F3EC]">{o.name}</span>
                  <span className="text-[#F3EEE6]/50 ml-2 font-mono">{o.option_code}</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[#E9D3AE]">{formatMoney(o.price_inr, currency)}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await api.updateOption(o.option_code, { is_available: !o.is_available });
                    await load();
                  }}
                  className={`px-2.5 py-1 rounded-full border text-[10px] ${
                    o.is_available ? "border-emerald-400/40 text-emerald-300" : "border-white/20 text-white/50"
                  }`}
                >
                  {o.is_available ? "Active" : "Disabled"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminGuard>
  );
};

export const AdminPricingPage: React.FC = () => {
  const { currency } = useConfigStore();
  const [opts, setOpts] = useState<any[]>([]);
  const [savedCode, setSavedCode] = useState<string | null>(null);

  useEffect(() => {
    void api.getOptions().then(setOpts);
  }, []);

  const updatePrice = async (code: string, newPrice: number) => {
    await api.updateOption(code, { price_inr: newPrice });
    setOpts((prev) => prev.map((o) => (o.option_code === code ? { ...o, price_inr: newPrice } : o)));
    setSavedCode(code);
    setTimeout(() => setSavedCode(null), 1500);
  };

  return (
    <AdminGuard>
      <div className="glass-panel rounded-3xl p-6 space-y-3 max-h-[600px] overflow-y-auto glass-scroll">
        <h2 className="font-serif text-2xl text-[#F3EEE6]">Catalogue Pricing Manager ({currency})</h2>
        <div className="space-y-2">
          {opts.map((o) => (
            <div key={o.option_code} className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-black/25 border border-white/10 text-xs">
              <div>
                <span className="font-medium text-[#F7F3EC]">{o.name}</span>
                <span className="text-[#F3EEE6]/50 ml-2 capitalize">({o.sub_category})</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  defaultValue={o.price_inr}
                  onBlur={(e) => void updatePrice(o.option_code, Number(e.target.value))}
                  className="w-28 px-2.5 py-1 rounded-lg bg-black/40 border border-white/20 text-right"
                />
                {savedCode === o.option_code && <span className="text-emerald-400">Saved</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AdminGuard>
  );
};
