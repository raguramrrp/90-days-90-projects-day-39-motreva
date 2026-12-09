import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useConfigStore } from "../store/useConfigStore";
import { formatMoney } from "../utils/format";

interface SaveConfigModalProps {
  open: boolean;
  onClose: () => void;
  thumbnailDataUrl: string | null;
}

export const SaveConfigModal: React.FC<SaveConfigModalProps> = ({ open, onClose, thumbnailDataUrl }) => {
  const navigate = useNavigate();
  const { user, currentVehicle, snapshot, pricing, currency } = useConfigStore();
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && currentVehicle) {
      setName(`${currentVehicle.name.replace("MOTRÉVA ", "")} — Atelier Build`);
      setError(null);
    }
  }, [open, currentVehicle]);

  if (!open || !currentVehicle) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onClose();
      navigate("/auth");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.saveConfiguration({
        vehicle_slug: currentVehicle.slug,
        variant_id: snapshot.variantId,
        name: name.trim() || `${currentVehicle.name} Bespoke`,
        notes,
        selected_options: snapshot.selectedOptions,
        selected_accessories: snapshot.selectedAccessories,
        currency,
        thumbnail_data_url: thumbnailDataUrl,
        is_public: isPublic,
      });
      onClose();
      navigate("/garage");
    } catch (err: any) {
      setError(err?.message || "Failed to save configuration.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="glass-panel rounded-3xl max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-2xl text-[#F3EEE6]">Save to My Garage</h3>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        {thumbnailDataUrl && (
          <img src={thumbnailDataUrl} alt="Configuration preview" className="w-full h-36 object-cover rounded-2xl border border-white/15" />
        )}

        {!user && (
          <div className="p-3 rounded-xl bg-[#C99B58]/20 border border-[#E9D3AE]/40 text-xs text-[#F3EEE6]">
            Sign in required to persist builds to your personal MOTRÉVA Garage.
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs text-[#F3EEE6]/70 mb-1">Build Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-black/35 border border-white/20 text-sm text-[#F7F3EC] focus:outline-none focus:border-[#E9D3AE]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#F3EEE6]/70 mb-1">Atelier Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional personal spec notes..."
              className="w-full px-3.5 py-2 rounded-xl bg-black/35 border border-white/20 text-sm text-[#F7F3EC] focus:outline-none focus:border-[#E9D3AE]"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#F3EEE6]/80">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="accent-[#C99B58]" />
            <span>Enable shareable link for this configuration</span>
          </label>

          {error && <div className="text-xs text-red-300">{error}</div>}

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <div className="text-xs">
              <span className="text-[#F3EEE6]/60">Total: </span>
              <span className="text-sm font-semibold text-[#E9D3AE]">
                {formatMoney(pricing?.total_inr ?? currentVehicle.base_price_inr, currency)}
              </span>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="gold-cta px-5 py-2 rounded-full text-xs font-semibold disabled:opacity-50"
            >
              {!user ? "Sign In to Save" : saving ? "Saving..." : "Save Build"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
