import React, { useState } from "react";
import {
  Bookmark,
  Camera,
  Car,
  ChevronDown,
  GitCompare,
  LayoutGrid,
  Search,
  Settings,
  Shield,
  Sparkles,
  User as UserIcon,
  Warehouse,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useConfigStore } from "../store/useConfigStore";

interface TopNavProps {
  onOpenSaveModal?: () => void;
  onOpenSearch?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({ onOpenSaveModal, onOpenSearch }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, currentVehicle } = useConfigStore();
  const [menuOpen, setMenuOpen] = useState(false);

  const isStudio = location.pathname.startsWith("/studio") || location.pathname === "/";
  const isCollection = location.pathname.startsWith("/collection") || location.pathname.startsWith("/vehicles");
  const isGarage = location.pathname.startsWith("/garage");

  const studioPath = currentVehicle ? `/studio/${currentVehicle.slug}` : "/studio";

  return (
    <header className="relative z-40 w-full px-4 sm:px-6 pt-3 pb-1 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
      {/* Brand Mark */}
      <Link to="/" className="flex items-center gap-3 shrink-0 group order-1">
        <div>
          <div className="font-serif text-lg sm:text-2xl tracking-[0.24em] text-[#F3EEE6] font-medium leading-none">
            MOTRÉVA
          </div>
          <div className="text-[8px] sm:text-[9px] tracking-[0.22em] text-[#E9D3AE]/80 uppercase mt-1">
            The Art of Personal Motion
          </div>
        </div>
        <span className="hidden md:inline-block h-7 w-px bg-white/20 ml-2" />
      </Link>

      {/* Center Floating Glass Nav Pill (wraps cleanly below header on mobile) */}
      <nav className="glass-nav rounded-full p-1 flex items-center justify-center gap-1 order-3 w-full sm:order-2 sm:w-auto">
        <Link
          to={studioPath}
          className={`flex items-center gap-2 px-3.5 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all ${
            isStudio ? "gold-active text-[#F7F3EC]" : "text-[#F3EEE6]/80 hover:text-[#F7F3EC] hover:bg-white/5"
          }`}
        >
          <Car className="w-4 h-4 text-[#E9D3AE]" />
          <span>Studio</span>
        </Link>
        <Link
          to="/collection"
          className={`flex items-center gap-2 px-3.5 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all ${
            isCollection ? "gold-active text-[#F7F3EC]" : "text-[#F3EEE6]/80 hover:text-[#F7F3EC] hover:bg-white/5"
          }`}
        >
          <LayoutGrid className="w-4 h-4 text-[#E9D3AE]/85" />
          <span>Collection</span>
        </Link>
        <Link
          to="/garage"
          className={`flex items-center gap-2 px-3.5 sm:px-5 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all ${
            isGarage ? "gold-active text-[#F7F3EC]" : "text-[#F3EEE6]/80 hover:text-[#F7F3EC] hover:bg-white/5"
          }`}
        >
          <Warehouse className="w-4 h-4 text-[#E9D3AE]/85" />
          <span>My Garage</span>
        </Link>

        {/* Secondary Atelier Suites Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="More studio modules"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs text-[#F3EEE6]/75 hover:text-[#F7F3EC] hover:bg-white/5 transition-all"
          >
            <span className="hidden lg:inline">Atelier</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          {menuOpen && (
            <div
              onMouseLeave={() => setMenuOpen(false)}
              className="absolute right-0 mt-2 w-56 glass-panel rounded-2xl p-1.5 z-50 text-xs"
            >
              <Link
                to="/compare"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-[#F3EEE6]"
              >
                <GitCompare className="w-3.5 h-3.5 text-[#E9D3AE]" /> Vehicle Comparison
              </Link>
              <Link
                to="/photography"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-[#F3EEE6]"
              >
                <Camera className="w-3.5 h-3.5 text-[#E9D3AE]" /> Photography Studio
              </Link>
              <Link
                to="/assistant"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-[#F3EEE6]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#E9D3AE]" /> AI Design Assistant
              </Link>
              <Link
                to="/summary"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-[#F3EEE6]"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#E9D3AE]" /> Configuration Summary
              </Link>
              <div className="my-1 border-t border-white/10" />
              <Link
                to="/settings"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-[#F3EEE6]"
              >
                <Settings className="w-3.5 h-3.5 text-[#E9D3AE]" /> Application Settings
              </Link>
              {user?.role === "admin" && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 text-[#E9D3AE]"
                >
                  <Shield className="w-3.5 h-3.5" /> Admin Suite
                </Link>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Right Action Cluster */}
      <div className="flex items-center gap-2 shrink-0 order-2 sm:order-3">
        <button
          type="button"
          onClick={() => (onOpenSearch ? onOpenSearch() : navigate("/collection"))}
          aria-label="Search vehicles and options"
          className="glass-control w-9 h-9 rounded-full flex items-center justify-center text-[#F3EEE6]/85 hover:text-[#E9D3AE] transition"
        >
          <Search className="w-4 h-4" />
        </button>

        <span className="hidden sm:inline-block h-6 w-px bg-white/20" />

        <Link
          to={user ? "/profile" : "/auth"}
          aria-label="User account"
          title={user ? `${user.full_name} (${user.role})` : "Sign in"}
          className="glass-control w-9 h-9 rounded-full flex items-center justify-center text-[#F3EEE6]/85 hover:text-[#E9D3AE] transition relative"
        >
          <UserIcon className="w-4 h-4" />
          {user && <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#C99B58] border border-[#181A1D]" />}
        </Link>

        <button
          type="button"
          onClick={() => {
            if (onOpenSaveModal) {
              onOpenSaveModal();
            } else {
              navigate(studioPath);
            }
          }}
          className="glass-control px-3.5 py-2 rounded-full flex items-center gap-2 text-xs font-medium text-[#F7F3EC] hover:border-[#E9D3AE]/50 transition"
        >
          <Bookmark className="w-3.5 h-3.5 text-[#E9D3AE]" />
          <span className="hidden md:inline">Save Configuration</span>
        </button>

        {user && (
          <button
            type="button"
            onClick={logout}
            className="hidden xl:inline-flex text-[11px] text-[#F3EEE6]/60 hover:text-[#E9D3AE] px-2"
          >
            Sign Out
          </button>
        )}
      </div>
    </header>
  );
};
