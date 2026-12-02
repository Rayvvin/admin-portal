import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "../../supabase/SupabaseConfig";
import { AdminIdentity } from "../types";
import { clearHqJwt, hqRequest, resolveSuperAdminIdentity } from "../services/hqApi";

interface HqBadges {
  pendingPayouts: number;
  unfulfilledOrders: number;
  openInquiries: number;
  totalShops: number;
}

interface SuperAdminContextValue {
  identity: AdminIdentity | null;
  loading: boolean;
  accessDenied: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  badges: HqBadges;
  refreshIdentity: () => Promise<void>;
  refreshBadges: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SuperAdminContext = createContext<SuperAdminContextValue | null>(null);

export const SuperAdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [identity, setIdentity] = useState<AdminIdentity | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem("rayvvin_hq_theme") === "dark";
  });
  const [badges, setBadges] = useState<HqBadges>({
    pendingPayouts: 0,
    unfulfilledOrders: 0,
    openInquiries: 0,
    totalShops: 0,
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("rayvvin_hq_theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => setDarkMode((d) => !d), []);

  const refreshBadges = useCallback(async () => {
    try {
      const [ordRes, shopRes, hqRes] = await Promise.all([
        supabase
          .from("order")
          .select("id", { count: "exact", head: true })
          .eq("fulfillment_status", "not_fulfilled")
          .neq("status", "canceled"),
        supabase.from("store").select("id", { count: "exact", head: true }),
        hqRequest<{ payouts?: any[]; inquiries?: any[] }>("/admin/superadmin/overview"),
      ]);

      const pendingPayouts = (hqRes.data?.payouts || []).filter((p) =>
        ["pending", "processing"].includes(String(p.status || "").toLowerCase())
      ).length;
      const openInquiries = (hqRes.data?.inquiries || []).length;

      setBadges({
        pendingPayouts,
        unfulfilledOrders: ordRes.count || 0,
        openInquiries,
        totalShops: shopRes.count || 0,
      });
    } catch (_) {}
  }, []);

  const refreshIdentity = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const user = data?.session?.user;
      if (!user) {
        setIdentity(null);
        setAccessDenied(false);
        return;
      }
      const resolved = await resolveSuperAdminIdentity(user);
      setIdentity(resolved);
      setAccessDenied(!resolved.isSuperAdmin);
      if (resolved.isSuperAdmin) {
        refreshBadges();
      }
    } catch (_) {
      setIdentity(null);
    } finally {
      setLoading(false);
    }
  }, [refreshBadges]);

  useEffect(() => {
    refreshIdentity();
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => {
      if (!session?.user) {
        setIdentity(null);
        setAccessDenied(false);
        setLoading(false);
      } else {
        refreshIdentity();
      }
    });
    return () => sub?.subscription?.unsubscribe();
  }, [refreshIdentity]);

  const signOut = useCallback(async () => {
    clearHqJwt();
    await supabase.auth.signOut();
    setIdentity(null);
    setAccessDenied(false);
  }, []);

  return (
    <SuperAdminContext.Provider
      value={{
        identity,
        loading,
        accessDenied,
        darkMode,
        toggleDarkMode,
        badges,
        refreshIdentity,
        refreshBadges,
        signOut,
      }}
    >
      {children}
    </SuperAdminContext.Provider>
  );
};

export function useSuperAdmin() {
  const ctx = useContext(SuperAdminContext);
  if (!ctx) throw new Error("useSuperAdmin must be used inside SuperAdminProvider");
  return ctx;
}
