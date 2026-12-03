import React, { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import clsx from "clsx";
import {
  Activity,
  Banknote,
  Command,
  Inbox,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShoppingBag,
  Store,
  Sun,
  Tag,
  Users,
  X,
} from "lucide-react";
import { useSuperAdmin } from "../context/SuperAdminContext";
import { RAYVVIN_LOGO_URL } from "../constants";

const NAV_ITEMS = [
  { to: "/", label: "Command Deck", icon: LayoutGrid, end: true },
  { to: "/shops", label: "UK Shops", icon: Store, badgeKey: "totalShops" as const },
  { to: "/payouts", label: "GBP Payouts", icon: Banknote, badgeKey: "pendingPayouts" as const, urgent: true },
  { to: "/orders", label: "UK Orders", icon: ShoppingBag, badgeKey: "unfulfilledOrders" as const },
  { to: "/catalogue", label: "Catalogue & Aisles", icon: Package },
  { to: "/users", label: "Merchants & Buyers", icon: Users },
  { to: "/promotions", label: "Promos & UK Region", icon: Tag },
  { to: "/inquiries", label: "Inquiries & Health", icon: Inbox, badgeKey: "openInquiries" as const },
];

export const HqShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { identity, darkMode, toggleDarkMode, badges, signOut } = useSuperAdmin();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [ukClock, setUkClock] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const tick = () => {
      setUkClock(
        new Date().toLocaleTimeString("en-GB", {
          timeZone: "Europe/London",
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    };
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
      if (e.key === "Escape") setPaletteOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const quickRoutes = NAV_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(paletteQuery.trim().toLowerCase())
  );

  const railContent = (
    <div className="flex h-full flex-col bg-[#051B18] text-white">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <img
            src={RAYVVIN_LOGO_URL}
            alt="Rayvvin"
            className="h-6 w-auto shrink-0 brightness-0 invert"
          />
          {!collapsed && (
            <span className="rounded bg-[#52D1A6]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#52D1A6]">
              HQ UK
            </span>
          )}
        </div>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:inline-flex"
          title={collapsed ? "Expand rail" : "Collapse rail"}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const badgeVal = item.badgeKey ? badges[item.badgeKey] : 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                clsx(
                  "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all",
                  isActive
                    ? "bg-[#0F3933] text-white shadow-inner"
                    : "text-[#9AB4AC] hover:bg-white/5 hover:text-white"
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#52D1A6]" />
                  )}
                  <Icon
                    className={clsx(
                      "h-[18px] w-[18px] shrink-0",
                      isActive ? "text-[#52D1A6]" : "text-[#7A9C92] group-hover:text-white"
                    )}
                  />
                  {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                  {!collapsed && badgeVal > 0 && (
                    <span
                      className={clsx(
                        "rounded-full px-2 py-0.5 font-mono text-[10px] font-bold",
                        item.urgent
                          ? "bg-[#D96B27] text-white"
                          : "bg-white/10 text-[#9EE0C9]"
                      )}
                    >
                      {badgeVal}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Operator Card */}
      <div className="border-t border-white/10 p-3">
        <div className={clsx("flex items-center gap-2.5", collapsed && "justify-center")}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2C7865] text-xs font-extrabold text-white">
            {(identity?.firstName || "HQ").slice(0, 2).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-bold text-white">{identity?.fullName}</div>
              <div className="truncate font-mono text-[10px] text-[#7DA89C]">Superadmin · UK</div>
            </div>
          )}
          {!collapsed && (
            <button
              onClick={signOut}
              title="Sign Out"
              className="rounded-lg p-1.5 text-white/60 hover:bg-rose-500/20 hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F7F6] text-[#09322C] dark:bg-[#061311] dark:text-[#ECF3F0]">
      {/* Desktop Collapsible Icon-Rail */}
      <aside
        className={clsx(
          "sticky top-0 hidden h-screen shrink-0 transition-all duration-200 lg:block",
          collapsed ? "w-[68px]" : "w-[242px]"
        )}
      >
        {railContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64">{railContent}</div>
        </div>
      )}

      {/* Main Executive Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Frosted Command Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2.5 border-b border-[#DEE6E2] bg-white/85 px-3.5 backdrop-blur-md dark:border-[#1B3732] dark:bg-[#0B201D]/85 sm:gap-4 sm:px-4 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open HQ navigation"
              className="shrink-0 rounded-lg p-2 text-[#09322C] hover:bg-slate-100 dark:text-white dark:hover:bg-white/10 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              onClick={() => setPaletteOpen(true)}
              className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 text-left text-xs text-[#566B65] transition hover:border-[#2C7865] dark:border-[#1B3732] dark:bg-[#061311] dark:text-[#8FA8A0] sm:max-w-sm"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[#2C7865] dark:text-[#52D1A6]" />
              <span className="flex-1 truncate">Search UK shops, orders, payouts…</span>
              <kbd className="hidden items-center gap-0.5 rounded border border-[#DEE6E2] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold dark:border-[#1B3732] dark:bg-[#0B201D] sm:inline-flex">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-full border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-1 font-mono text-[11px] font-semibold text-[#09322C] dark:border-[#1B3732] dark:bg-[#061311] dark:text-[#9EE0C9] md:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>UK £ GBP</span>
              <span className="opacity-40">·</span>
              <span>LDN {ukClock}</span>
            </div>

            <button
              onClick={() => navigate("/inquiries")}
              title="Platform Diagnostics"
              className="rounded-xl border border-[#DEE6E2] p-2 text-[#566B65] hover:border-[#2C7865] hover:text-[#09322C] dark:border-[#1B3732] dark:text-[#8FA8A0] dark:hover:text-white"
            >
              <Activity className="h-4 w-4" />
            </button>

            <button
              onClick={toggleDarkMode}
              title="Toggle Light / Obsidian Dark"
              className="rounded-xl border border-[#DEE6E2] p-2 text-[#566B65] hover:border-[#2C7865] hover:text-[#09322C] dark:border-[#1B3732] dark:text-[#8FA8A0] dark:hover:text-white"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 pb-24 lg:px-8 lg:py-6 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Sticky Mobile Bottom Dock (lg:hidden) */}
      <nav
        aria-label="HQ Mobile Dock"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#DEE6E2] bg-white/95 px-1 pt-1.5 backdrop-blur-md safe-pb dark:border-[#1B3732] dark:bg-[#0B201D]/95 lg:hidden"
      >
        {[
          { to: "/", label: "Deck", icon: LayoutGrid, end: true, badge: 0, urgent: false },
          { to: "/shops", label: "Shops", icon: Store, end: false, badge: 0, urgent: false },
          {
            to: "/payouts",
            label: "Payouts",
            icon: Banknote,
            end: false,
            badge: badges.pendingPayouts,
            urgent: true,
          },
          {
            to: "/orders",
            label: "Orders",
            icon: ShoppingBag,
            end: false,
            badge: badges.unfulfilledOrders,
            urgent: false,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                clsx(
                  "relative flex min-h-[46px] flex-col items-center justify-center rounded-xl text-[10px] font-bold transition",
                  isActive
                    ? "bg-[#E7F4EF] text-[#09322C] dark:bg-[#13352F] dark:text-[#52D1A6]"
                    : "text-[#566B65] dark:text-[#8FA8A0]"
                )
              }
            >
              <Icon className="mb-0.5 h-[18px] w-[18px]" />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span
                  className={clsx(
                    "absolute right-2.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[9px] font-extrabold text-white",
                    tab.urgent ? "bg-[#D96B27]" : "bg-[#2C7865]"
                  )}
                >
                  {tab.badge > 99 ? "99+" : tab.badge}
                </span>
              )}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex min-h-[46px] flex-col items-center justify-center rounded-xl text-[10px] font-bold text-[#566B65] dark:text-[#8FA8A0]"
        >
          <Menu className="mb-0.5 h-[18px] w-[18px]" />
          <span>More</span>
        </button>
      </nav>

      {/* ⌘K Global Command Palette Modal */}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-24">
          <div
            className="fixed inset-0 bg-[#051B18]/60 backdrop-blur-xs"
            onClick={() => setPaletteOpen(false)}
          />
          <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-[#DEE6E2] bg-white shadow-2xl dark:border-[#1B3732] dark:bg-[#0B201D]">
            <div className="flex items-center gap-3 border-b border-[#DEE6E2] px-4 py-3 dark:border-[#1B3732]">
              <Search className="h-4 w-4 text-[#2C7865] dark:text-[#52D1A6]" />
              <input
                autoFocus
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                placeholder="Type a module name (e.g. Payouts, Shops, Orders, Aisles)…"
                className="w-full bg-transparent text-sm outline-none placeholder:text-[#8FA8A0]"
              />
              <button onClick={() => setPaletteOpen(false)}>
                <X className="h-4 w-4 text-[#8FA8A0]" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2">
              {quickRoutes.map((r) => {
                const Icon = r.icon;
                return (
                  <button
                    key={r.to}
                    onClick={() => {
                      navigate(r.to);
                      setPaletteOpen(false);
                      setPaletteQuery("");
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold hover:bg-[#E7F4EF] dark:hover:bg-white/10"
                  >
                    <Icon className="h-4 w-4 text-[#2C7865] dark:text-[#52D1A6]" />
                    <span>{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
