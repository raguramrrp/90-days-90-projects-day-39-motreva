import React, { useEffect, useState } from "react";
import { Shield, User as UserIcon } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { TopNav } from "../components/TopNav";
import { useConfigStore } from "../store/useConfigStore";
import { detectArCapability, type ArCapabilityStatus } from "../three/arExport";

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, register } = useConfigStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, fullName, password);
      }
      navigate("/garage");
    } catch (error: any) {
      setErr(error?.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPass: string, dest: string) => {
    setErr(null);
    setBusy(true);
    try {
      await login(demoEmail, demoPass);
      navigate(dest);
    } catch (error: any) {
      setErr(error?.message || "Demo sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <TopNav />
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl max-w-md w-full p-7 space-y-5">
          <div className="text-center">
            <div className="font-serif text-3xl text-[#F3EEE6]">MOTRÉVA Account</div>
            <p className="text-xs text-[#F3EEE6]/65 mt-1">
              {mode === "login" ? "Sign in to access My Garage and Atelier captures" : "Create your personal collector profile"}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-black/30 p-1 rounded-full border border-white/10">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`py-1.5 rounded-full text-xs font-medium ${mode === "login" ? "gold-active" : "text-[#F3EEE6]/70"}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode("register")}
              className={`py-1.5 rounded-full text-xs font-medium ${mode === "register" ? "gold-active" : "text-[#F3EEE6]/70"}`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "register" && (
              <div>
                <label className="block text-xs text-[#F3EEE6]/70 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-black/35 border border-white/20 text-sm focus:outline-none focus:border-[#E9D3AE]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs text-[#F3EEE6]/70 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-black/35 border border-white/20 text-sm focus:outline-none focus:border-[#E9D3AE]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#F3EEE6]/70 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-black/35 border border-white/20 text-sm focus:outline-none focus:border-[#E9D3AE]"
              />
            </div>

            {err && <div className="text-xs text-red-300">{err}</div>}

            <button
              type="submit"
              disabled={busy}
              className="w-full gold-cta py-2.5 rounded-full text-xs font-semibold disabled:opacity-50"
            >
              {busy ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          <div className="pt-3 border-t border-white/10 space-y-2">
            <div className="text-[11px] text-[#F3EEE6]/55 text-center">Local Demo Credentials</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void quickLogin("collector@motreva.local", "MotrevaUser!2026", "/garage")}
                className="glass-control px-3 py-2 rounded-xl text-[11px] flex items-center justify-center gap-1.5 hover:border-[#E9D3AE]/50"
              >
                <UserIcon className="w-3.5 h-3.5 text-[#E9D3AE]" /> Collector Demo
              </button>
              <button
                type="button"
                onClick={() => void quickLogin("curator@motreva.local", "MotrevaAdmin!2026", "/admin")}
                className="glass-control px-3 py-2 rounded-xl text-[11px] flex items-center justify-center gap-1.5 hover:border-[#E9D3AE]/50"
              >
                <Shield className="w-3.5 h-3.5 text-[#E9D3AE]" /> Admin Curator
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export const ProfilePage: React.FC = () => {
  const { user, logout, currency, setCurrency } = useConfigStore();
  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <TopNav />
      <main className="max-w-3xl w-full mx-auto px-6 py-8 space-y-6">
        <h1 className="font-serif text-4xl text-[#F3EEE6]">User Profile</h1>
        {!user ? (
          <div className="glass-panel rounded-3xl p-8 text-center space-y-3">
            <p className="text-sm text-[#F3EEE6]/70">You are currently browsing as a guest.</p>
            <Link to="/auth" className="gold-cta inline-block px-5 py-2 rounded-full text-xs font-semibold">
              Sign In
            </Link>
          </div>
        ) : (
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <div className="font-serif text-2xl text-[#F3EEE6]">{user.full_name}</div>
                <div className="text-xs text-[#F3EEE6]/60">{user.email}</div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs bg-[#C99B58]/20 border border-[#E9D3AE]/40 text-[#E9D3AE] uppercase">
                {user.role}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-2xl bg-black/25 p-4 border border-white/10">
                <div className="text-[#F3EEE6]/60 mb-1">Preferred Currency</div>
                <select
                  value={currency}
                  onChange={async (e) => {
                    setCurrency(e.target.value);
                    await api.updatePreferences({ currency: e.target.value }).catch(() => {});
                  }}
                  className="bg-[#181A1D] border border-white/20 rounded-lg px-3 py-1.5 text-sm"
                >
                  <option value="INR">INR (₹ Indian Rupee)</option>
                  <option value="USD">USD ($ US Dollar)</option>
                  <option value="EUR">EUR (€ Euro)</option>
                  <option value="GBP">GBP (£ Pound)</option>
                </select>
              </div>
              <div className="rounded-2xl bg-black/25 p-4 border border-white/10 flex items-center justify-between">
                <span>Quick Navigation</span>
                <div className="flex gap-2">
                  <Link to="/garage" className="text-[#E9D3AE] hover:underline">My Garage</Link>
                  {user.role === "admin" && <Link to="/admin" className="text-[#E9D3AE] hover:underline">Admin</Link>}
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button type="button" onClick={logout} className="glass-control px-4 py-2 rounded-full text-xs text-red-300">
                Sign Out
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const {
    user,
    currency,
    renderQuality,
    autoRotate,
    showFps,
    setCurrency,
    setRenderQuality,
    setAutoRotate,
    setShowFps,
  } = useConfigStore();
  const [arStatus, setArStatus] = useState<ArCapabilityStatus | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    void detectArCapability().then(setArStatus);
  }, []);

  const persistPrefs = async (patch: Record<string, unknown>) => {
    if (user) {
      await api.updatePreferences(patch).catch(() => {});
      setSavedMsg("Preferences saved to your account.");
      setTimeout(() => setSavedMsg(null), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[#181A1D] text-[#F7F3EC] flex flex-col">
      <TopNav />
      <main className="max-w-3xl w-full mx-auto px-6 py-8 space-y-6">
        <div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-[#E9D3AE]">Showroom Engine & Locale</div>
          <h1 className="font-serif text-4xl text-[#F3EEE6] mt-1">Application Settings</h1>
        </div>

        <div className="glass-panel rounded-3xl p-6 space-y-5 text-sm">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <div className="font-medium">Display Currency</div>
              <div className="text-xs text-[#F3EEE6]/60">Default is Indian Rupee (INR).</div>
            </div>
            <select
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value);
                void persistPrefs({ currency: e.target.value });
              }}
              className="glass-control px-3 py-1.5 rounded-xl bg-[#202226] text-xs"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>

          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <div className="font-medium">3D Rendering Quality</div>
              <div className="text-xs text-[#F3EEE6]/60">
                High uses full Retina/HiDPI pixel ratio; Adaptive targets 1× pixel ratio for integrated GPUs.
              </div>
            </div>
            <select
              value={renderQuality}
              onChange={(e) => {
                const val = e.target.value as "high" | "adaptive";
                setRenderQuality(val);
                void persistPrefs({ render_quality: val });
              }}
              className="glass-control px-3 py-1.5 rounded-xl bg-[#202226] text-xs"
            >
              <option value="high">High Quality (HiDPI)</option>
              <option value="adaptive">Adaptive Performance</option>
            </select>
          </div>

          <label className="flex items-center justify-between border-b border-white/10 pb-4 cursor-pointer">
            <div>
              <div className="font-medium">Turntable Auto-Rotation</div>
              <div className="text-xs text-[#F3EEE6]/60">Automatically orbit the vehicle on studio load.</div>
            </div>
            <input
              type="checkbox"
              checked={autoRotate}
              onChange={(e) => {
                setAutoRotate(e.target.checked);
                void persistPrefs({ auto_rotate: e.target.checked });
              }}
              className="accent-[#C99B58] w-4 h-4"
            />
          </label>

          <label className="flex items-center justify-between border-b border-white/10 pb-4 cursor-pointer">
            <div>
              <div className="font-medium">Live FPS Performance Monitor</div>
              <div className="text-xs text-[#F3EEE6]/60">Display real-time WebGL frame rate inside the studio.</div>
            </div>
            <input
              type="checkbox"
              checked={showFps}
              onChange={(e) => {
                setShowFps(e.target.checked);
                void persistPrefs({ show_fps: e.target.checked });
              }}
              className="accent-[#C99B58] w-4 h-4"
            />
          </label>

          <div className="rounded-2xl bg-black/25 border border-white/10 p-4 text-xs space-y-1">
            <div className="font-medium text-[#E9D3AE]">Augmented Reality Capability</div>
            <div className="text-[#F3EEE6]/70">{arStatus?.message || "Checking WebXR support..."}</div>
          </div>

          {savedMsg && <div className="text-xs text-[#E9D3AE]">{savedMsg}</div>}
        </div>
      </main>
    </div>
  );
};
