import React, { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import {
  AdminAssetsPage,
  AdminDashboardPage,
  AdminOptionsPage,
  AdminPricingPage,
  AdminVehiclesPage,
} from "./pages/AdminPages";
import { AssistantPage } from "./pages/AssistantPage";
import { AuthPage, ProfilePage, SettingsPage } from "./pages/AuthProfileSettingsPages";
import { CollectionPage } from "./pages/CollectionPage";
import { ComparePage } from "./pages/ComparePage";
import { GaragePage, SavedConfigDetailPage } from "./pages/GaragePage";
import { HomePage } from "./pages/HomePage";
import { PhotographyPage } from "./pages/PhotographyPage";
import { StudioPage } from "./pages/StudioPage";
import { SummaryPage } from "./pages/SummaryPage";
import { VehicleDetailsPage } from "./pages/VehicleDetailsPage";
import { useConfigStore } from "./store/useConfigStore";

export const App: React.FC = () => {
  const initApp = useConfigStore((s) => s.initApp);

  useEffect(() => {
    void initApp();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/collection" element={<CollectionPage />} />
        <Route path="/vehicles/:slug" element={<VehicleDetailsPage />} />

        {/* 3D Studio & Focused Studio Modes */}
        <Route path="/studio" element={<StudioPage />} />
        <Route path="/studio/:slug" element={<StudioPage />} />
        <Route path="/studio/:slug/interior" element={<StudioPage initialCategory="interior" />} />
        <Route path="/studio/:slug/exterior" element={<StudioPage initialCategory="exterior" />} />
        <Route path="/studio/:slug/wheels" element={<StudioPage initialCategory="wheels" />} />
        <Route path="/studio/:slug/accessories" element={<StudioPage initialCategory="accessories" />} />

        {/* Core Platform Modules */}
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/photography" element={<PhotographyPage />} />
        <Route path="/assistant" element={<AssistantPage />} />
        <Route path="/garage" element={<GaragePage />} />
        <Route path="/garage/:id" element={<SavedConfigDetailPage />} />
        <Route path="/shared/:token" element={<SavedConfigDetailPage shared />} />
        <Route path="/summary" element={<SummaryPage />} />
        <Route path="/summary/:id" element={<SummaryPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/settings" element={<SettingsPage />} />

        {/* Administration Suite */}
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/admin/vehicles" element={<AdminVehiclesPage />} />
        <Route path="/admin/assets" element={<AdminAssetsPage />} />
        <Route path="/admin/options" element={<AdminOptionsPage />} />
        <Route path="/admin/pricing" element={<AdminPricingPage />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
