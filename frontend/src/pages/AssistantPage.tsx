import React, { useEffect, useState } from "react";
import { AlertTriangle, Check, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import type { AssistantResponse } from "../types";
import { formatMoney } from "../utils/format";

const EXAMPLE_PROMPTS = [
  "Make the SUV look sporty and premium.",
  "Give it a black and bronze exterior.",
  "Create a luxury tan leather interior.",
  "Recommend a subtle performance-inspired appearance.",
];

export const AssistantPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentVehicle, snapshot, options, currency, applyAssistantProposal } = useConfigStore();
  const [status, setStatus] = useState<{ ai_configured: boolean; provider: string | null; message: string } | null>(null);
  const [prompt, setPrompt] = useState(EXAMPLE_PROMPTS[0]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AssistantResponse | null>(null);

  useEffect(() => {
    void api.getAssistantStatus().then(setStatus).catch(() => {});
  }, []);

  const runSuggest = async (mode: "auto" | "catalog_matcher") => {
    if (!currentVehicle || !prompt.trim()) return;
    setLoading(true);
    try {
      const res = await api.suggestConfiguration({
        vehicle_slug: currentVehicle.slug,
        prompt: prompt.trim(),
        current_options: snapshot.selectedOptions,
        mode,
      });
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  const applyAndOpenStudio = () => {
    if (!result || !currentVehicle) return;
    applyAssistantProposal(result.proposed_options, result.proposed_accessories);
    navigate(`/studio/${currentVehicle.slug}`);
  };

  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <TopNav />

      <main className="max-w-4xl w-full mx-auto px-6 py-8 space-y-6 flex-1">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#E9D3AE]">Atelier Styling Consultant</div>
          <h1 className="font-serif text-4xl text-[#F3EEE6] mt-1">AI Design Assistant</h1>
        </div>

        {/* Honest AI Configuration State Banner */}
        <div
          className={`glass-panel rounded-2xl p-4 flex items-start gap-3 text-xs ${
            status?.ai_configured ? "border-emerald-400/35" : "border-[#E9D3AE]/40"
          }`}
        >
          {status?.ai_configured ? (
            <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-[#E9D3AE] shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <div className="font-medium text-[#F7F3EC]">
              {status?.ai_configured
                ? `Live AI Integration Active (${status.provider?.toUpperCase()})`
                : "External AI API Key Not Configured"}
            </div>
            <p className="text-[#F3EEE6]/70">
              {status?.message || "Checking AI integration status..."}
            </p>
          </div>
        </div>

        {/* Prompt Input */}
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPrompt(p)}
                className="glass-control px-3 py-1.5 rounded-full text-xs text-[#F3EEE6]/80 hover:text-[#E9D3AE]"
              >
                “{p}”
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe your desired exterior finish, cabin leather, or performance theme..."
            className="w-full p-3.5 rounded-2xl bg-black/35 border border-white/20 text-sm text-[#F7F3EC] focus:outline-none focus:border-[#E9D3AE]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#F3EEE6]/60">
              Active Vehicle: <strong className="text-[#F7F3EC]">{currentVehicle?.name}</strong>
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void runSuggest("auto")}
                className="glass-control px-4 py-2 rounded-full text-xs font-medium hover:border-[#E9D3AE]/50 disabled:opacity-50"
              >
                {status?.ai_configured ? "Ask Live AI Consultant" : "Check AI Endpoint"}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void runSuggest("catalog_matcher")}
                className="gold-cta px-5 py-2 rounded-full text-xs font-semibold disabled:opacity-50"
              >
                Run Catalog Rule Matcher (Local Non-AI)
              </button>
            </div>
          </div>
        </div>

        {/* Proposal Output */}
        {result && (
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#E9D3AE]">
                  Mode: {result.mode_used}
                </div>
                <h2 className="font-serif text-2xl text-[#F3EEE6]">{result.status_message}</h2>
              </div>
              {result.estimated_total_inr > 0 && (
                <div className="text-right">
                  <div className="text-[10px] text-[#F3EEE6]/60">Estimated Total</div>
                  <div className="text-lg font-semibold text-[#E9D3AE]">
                    {formatMoney(result.estimated_total_inr, currency)}
                  </div>
                </div>
              )}
            </div>

            <p className="text-sm text-[#F3EEE6]/80">{result.explanation}</p>

            {Object.keys(result.proposed_options).length > 0 && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {Object.entries(result.proposed_options).map(([sub, code]) => {
                    const opt = options.find((o) => o.option_code === code);
                    return (
                      <div key={sub} className="flex justify-between rounded-xl bg-black/25 px-3 py-2 border border-white/10">
                        <span className="text-[#F3EEE6]/60 capitalize">{sub.replace("_", " ")}</span>
                        <span className="text-[#F7F3EC]">{opt?.name || code}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/10">
                  <span className="text-xs text-[#F3EEE6]/70">
                    Price impact: <strong className="text-[#E9D3AE]">{formatMoney(result.price_delta_inr, currency, true)}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={applyAndOpenStudio}
                    className="gold-cta px-5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> Confirm & Apply in 3D Studio
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
