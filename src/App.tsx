import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { SuperAdminProvider, useSuperAdmin } from "./hq/context/SuperAdminContext";
import { HqShell } from "./hq/components/HqShell";
import { HqAuthPage } from "./hq/pages/HqAuthPage";
import { CommandOverviewPage } from "./hq/pages/CommandOverviewPage";
import { ShopsGovernancePage } from "./hq/pages/ShopsGovernancePage";
import { PayoutsClearinghousePage } from "./hq/pages/PayoutsClearinghousePage";
import { GlobalOrdersPage } from "./hq/pages/GlobalOrdersPage";
import { CatalogueAislesPage } from "./hq/pages/CatalogueAislesPage";
import { DirectoryUsersPage } from "./hq/pages/DirectoryUsersPage";
import { PromotionsRegionsPage } from "./hq/pages/PromotionsRegionsPage";
import { InquiriesDiagnosticsPage } from "./hq/pages/InquiriesDiagnosticsPage";
import { RAYVVIN_LOGO_URL } from "./hq/constants";

const HqRouterGate: React.FC = () => {
  const { identity, loading, accessDenied } = useSuperAdmin();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#051B18] text-white">
        <img
          src={RAYVVIN_LOGO_URL}
          alt="Rayvvin HQ"
          className="h-8 w-auto brightness-0 invert"
        />
        <div className="mt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-[#52D1A6]">
          Loading UK Control Plane…
        </div>
      </div>
    );
  }

  if (!identity || accessDenied) {
    return <HqAuthPage />;
  }

  return (
    <HqShell>
      <Routes>
        <Route path="/" element={<CommandOverviewPage />} />
        <Route path="/shops" element={<ShopsGovernancePage />} />
        <Route path="/payouts" element={<PayoutsClearinghousePage />} />
        <Route path="/orders" element={<GlobalOrdersPage />} />
        <Route path="/catalogue" element={<CatalogueAislesPage />} />
        <Route path="/users" element={<DirectoryUsersPage />} />
        <Route path="/promotions" element={<PromotionsRegionsPage />} />
        <Route path="/inquiries" element={<InquiriesDiagnosticsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HqShell>
  );
};

export const App: React.FC = () => {
  return (
    <SuperAdminProvider>
      <BrowserRouter>
        <HqRouterGate />
      </BrowserRouter>
      <Toaster richColors position="top-right" />
    </SuperAdminProvider>
  );
};

export default App;
