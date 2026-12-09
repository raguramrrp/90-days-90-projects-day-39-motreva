import React, { useEffect, useState } from "react";
import {
  Copy,
  Download,
  Edit3,
  ExternalLink,
  GitCompare,
  Share2,
  Trash2,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import type { SavedConfiguration } from "../types";
import { formatMoney, formatShortDate } from "../utils/format";

export const GaragePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, currency, loadSavedConfiguration } = useConfigStore();
  const [configs, setConfigs] = useState<SavedConfiguration[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const loadList = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await api.listGarage();
      setConfigs(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadList();
  }, [user?.id]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleRename = async (id: number) => {
    if (!editName.trim()) return;
    const updated = await api.updateConfiguration(id, { name: editName.trim() });
    setConfigs((prev) => prev.map((c) => (c.id === id ? updated : c)));
    setEditingId(null);
    showToast("Configuration renamed.");
  };

  const handleDuplicate = async (id: number) => {
    const copy = await api.duplicateConfiguration(id);
    setConfigs((prev) => [copy, ...prev]);
    showToast("Configuration duplicated.");
  };

  const handleDelete = async (id: number) => {
    await api.deleteConfiguration(id);
    setConfigs((prev) => prev.filter((c) => c.id !== id));
    showToast("Configuration removed from Garage.");
  };

  const handleDownloadJson = (cfg: SavedConfiguration) => {
    const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${cfg.vehicle_slug}-build-${cfg.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShare = async (cfg: SavedConfiguration) => {
    const link = `${window.location.origin}/shared/${cfg.share_token}`;
    try {
      await navigator.clipboard.writeText(link);
      showToast("Shareable build link copied to clipboard.");
    } catch {
      showToast(`Share URL: /shared/${cfg.share_token}`);
    }
  };

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 2 ? [...prev, id] : [prev[1], id]
    );
  };

  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <TopNav />

      <main className="max-w-7xl w-full mx-auto px-6 py-8 space-y-6 flex-1">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em] text-[#E9D3AE]">Personal Atelier Collection</div>
            <h1 className="font-serif text-4xl text-[#F3EEE6] mt-1">My Garage</h1>
          </div>

          {compareIds.length === 2 && (
            <button
              type="button"
              onClick={() => navigate(`/compare?left=${compareIds[0]}&right=${compareIds[1]}`)}
              className="gold-cta px-5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2"
            >
              <GitCompare className="w-4 h-4" />
              <span>Compare Selected Builds</span>
            </button>
          )}
        </div>

        {!user ? (
          <div className="glass-panel rounded-3xl p-10 text-center space-y-4">
            <h2 className="font-serif text-2xl text-[#F3EEE6]">Sign In to Access Your Garage</h2>
            <p className="text-xs text-[#F3EEE6]/70 max-w-md mx-auto">
              Your saved MOTRÉVA configurations, thumbnails, and shared build links are stored securely under your
              personal account.
            </p>
            <Link to="/auth" className="gold-cta inline-block px-6 py-2.5 rounded-full text-xs font-semibold">
              Sign In / Create Account
            </Link>
          </div>
        ) : loading ? (
          <div className="glass-panel rounded-3xl p-10 text-center text-sm text-[#F3EEE6]/65">Loading saved builds...</div>
        ) : configs.length === 0 ? (
          <div className="glass-panel rounded-3xl p-10 text-center space-y-4">
            <p className="text-sm text-[#F3EEE6]/70">Your Garage has no saved configurations yet.</p>
            <Link to="/studio/aurelia-gt" className="gold-cta inline-block px-5 py-2.5 rounded-full text-xs font-semibold">
              Configure a Vehicle
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {configs.map((cfg) => (
              <div key={cfg.id} className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="h-40 rounded-2xl overflow-hidden bg-[#14161a] border border-white/10 mb-3 flex items-center justify-center">
                    {cfg.thumbnail_data_url ? (
                      <img src={cfg.thumbnail_data_url} alt={cfg.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-center px-4">
                        <div className="font-serif text-xl text-[#E9D3AE]">{cfg.vehicle_name}</div>
                        <div className="text-[11px] text-[#F3EEE6]/50 mt-1">{cfg.variant_name}</div>
                      </div>
                    )}
                  </div>

                  {editingId === cfg.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 px-2.5 py-1 rounded-lg bg-black/40 border border-[#E9D3AE]/50 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRename(cfg.id)}
                        className="gold-cta px-3 py-1 rounded-lg text-xs font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link to={`/garage/${cfg.id}`} className="font-serif text-xl text-[#F3EEE6] hover:text-[#E9D3AE]">
                          {cfg.name}
                        </Link>
                        <div className="text-xs text-[#F3EEE6]/60">{cfg.vehicle_name} · {cfg.variant_name}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(cfg.id);
                          setEditName(cfg.name);
                        }}
                        title="Rename"
                        className="p-1.5 rounded-lg hover:bg-white/10 text-[#F3EEE6]/65"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-between text-xs pt-3 border-t border-white/10">
                    <span className="text-[#F3EEE6]/55">Saved {formatShortDate(cfg.updated_at)}</span>
                    <span className="text-base font-semibold text-[#E9D3AE]">
                      {formatMoney(cfg.total_price_inr, currency)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={async () => {
                      await loadSavedConfiguration(cfg);
                      navigate(`/studio/${cfg.vehicle_slug}`);
                    }}
                    className="gold-cta px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" /> Open in Studio
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleCompare(cfg.id)}
                      title="Select for comparison"
                      className={`p-2 rounded-full border text-xs transition ${
                        compareIds.includes(cfg.id)
                          ? "gold-active text-[#E9D3AE]"
                          : "border-white/15 hover:bg-white/10 text-[#F3EEE6]/70"
                      }`}
                    >
                      <GitCompare className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDuplicate(cfg.id)}
                      title="Duplicate build"
                      className="p-2 rounded-full border border-white/15 hover:bg-white/10 text-[#F3EEE6]/70"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShare(cfg)}
                      title="Copy share link"
                      className="p-2 rounded-full border border-white/15 hover:bg-white/10 text-[#F3EEE6]/70"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadJson(cfg)}
                      title="Download configuration JSON"
                      className="p-2 rounded-full border border-white/15 hover:bg-white/10 text-[#F3EEE6]/70"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(cfg.id)}
                      title="Delete"
                      className="p-2 rounded-full border border-white/15 hover:bg-red-500/20 text-red-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 glass-panel px-4 py-2 rounded-full text-xs text-[#E9D3AE]">
          {toast}
        </div>
      )}
    </div>
  );
};

export const SavedConfigDetailPage: React.FC<{ shared?: boolean }> = ({ shared = false }) => {
  const { id, token } = useParams<{ id?: string; token?: string }>();
  const navigate = useNavigate();
  const { currency, loadSavedConfiguration } = useConfigStore();
  const [cfg, setCfg] = useState<SavedConfiguration | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        if (shared && token) {
          setCfg(await api.getSharedConfig(token));
        } else if (id) {
          setCfg(await api.getSavedConfig(Number(id)));
        }
      } catch (e: any) {
        setErr(e?.message || "Unable to load saved configuration");
      }
    };
    void load();
  }, [id, token, shared]);

  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <TopNav />
      <main className="max-w-4xl w-full mx-auto px-6 py-8 space-y-6">
        {err ? (
          <div className="glass-panel rounded-3xl p-8 text-center text-sm text-red-300">{err}</div>
        ) : !cfg ? (
          <div className="glass-panel rounded-3xl p-8 text-center text-sm text-[#F3EEE6]/70">Loading build dossier...</div>
        ) : (
          <div className="glass-panel rounded-3xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#E9D3AE]">
                  {shared ? "Shared Configuration Snapshot" : "Saved Configuration"}
                </div>
                <h1 className="font-serif text-3xl text-[#F3EEE6]">{cfg.name}</h1>
                <p className="text-xs text-[#F3EEE6]/65">{cfg.vehicle_name} · {cfg.variant_name}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await loadSavedConfiguration(cfg);
                  navigate(`/studio/${cfg.vehicle_slug}`);
                }}
                className="gold-cta px-5 py-2.5 rounded-full text-xs font-semibold"
              >
                Load into 3D Studio
              </button>
            </div>

            {cfg.thumbnail_data_url && (
              <img src={cfg.thumbnail_data_url} alt={cfg.name} className="w-full max-h-72 object-cover rounded-2xl border border-white/15" />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div className="rounded-2xl bg-black/25 p-4 border border-white/10">
                <div className="text-xs text-[#F3EEE6]/55">Base Price</div>
                <div className="text-lg font-medium mt-1">{formatMoney(cfg.base_price_inr, currency)}</div>
              </div>
              <div className="rounded-2xl bg-black/25 p-4 border border-white/10">
                <div className="text-xs text-[#F3EEE6]/55">Options & Accessories</div>
                <div className="text-lg font-medium mt-1">
                  {formatMoney(cfg.options_price_inr + cfg.accessories_price_inr, currency)}
                </div>
              </div>
              <div className="rounded-2xl bg-black/25 p-4 border border-[#E9D3AE]/40">
                <div className="text-xs text-[#E9D3AE]">Configuration Total</div>
                <div className="text-xl font-semibold mt-1">{formatMoney(cfg.total_price_inr, currency)}</div>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xs uppercase tracking-wider text-[#E9D3AE]">Selected Option Codes</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {Object.entries(cfg.selected_options_json?.options || {}).map(([k, v]) => (
                  <div key={k} className="flex justify-between rounded-xl bg-black/25 px-3 py-2 border border-white/10">
                    <span className="text-[#F3EEE6]/60 capitalize">{k.replace("_", " ")}</span>
                    <span className="text-[#F7F3EC] font-mono">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
