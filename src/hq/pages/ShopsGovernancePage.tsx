import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../supabase/SupabaseConfig";
import { hqRequest } from "../services/hqApi";
import {
  formatPence,
  formatUkDate,
  safeStr,
  UK_DIASPORA_CITIES,
  UK_SPECIALTY_LABELS,
} from "../constants";
import {
  HqBadge,
  HqCard,
  HqInspectorDrawer,
  HqPageHeader,
} from "../components/HqPrimitives";
import { HqStoreRecord } from "../types";

export const ShopsGovernancePage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [shops, setShops] = useState<HqStoreRecord[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<HqStoreRecord | null>(null);
  const [saving, setSaving] = useState(false);

  // Inspector form state
  const [editName, setEditName] = useState("");
  const [editStatus, setEditStatus] = useState("open");
  const [editHygiene, setEditHygiene] = useState("5");
  const [editCity, setEditCity] = useState("");
  const [editPostcode, setEditPostcode] = useState("");
  const [editVerified, setEditVerified] = useState(false);
  const [editFeatured, setEditFeatured] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [stRes, prodRes, ordRes, liRes] = await Promise.all([
        supabase.from("store").select("*").order("created_at", { ascending: false }),
        supabase
          .from("product")
          .select("id, store_id, status")
          .is("deleted_at", null)
          .limit(2000),
        supabase.from("order").select("id, store_id, status").limit(2000),
        supabase.from("line_item").select("order_id, unit_price, quantity").limit(4000),
      ]);

      const orderSum = new Map<string, number>();
      for (const li of liRes.data || []) {
        const oid = String(li.order_id || "");
        orderSum.set(
          oid,
          (orderSum.get(oid) || 0) + Number(li.unit_price || 0) * Number(li.quantity || 1)
        );
      }

      const prodStats = new Map<string, { total: number; live: number }>();
      for (const p of prodRes.data || []) {
        const sid = String(p.store_id || "");
        const cur = prodStats.get(sid) || { total: 0, live: 0 };
        cur.total += 1;
        if (p.status === "published") cur.live += 1;
        prodStats.set(sid, cur);
      }

      const ordStats = new Map<string, { count: number; gmv: number }>();
      for (const o of ordRes.data || []) {
        if (o.status === "canceled") continue;
        const sid = String(o.store_id || "");
        const cur = ordStats.get(sid) || { count: 0, gmv: 0 };
        cur.count += 1;
        cur.gmv += orderSum.get(o.id) || 0;
        ordStats.set(sid, cur);
      }

      const rows: HqStoreRecord[] = (stRes.data || []).map((s: any) => {
        const ps = prodStats.get(s.id) || { total: 0, live: 0 };
        const os = ordStats.get(s.id) || { count: 0, gmv: 0 };
        return {
          ...s,
          metadata: s.metadata && typeof s.metadata === "object" ? s.metadata : {},
          productCount: ps.total,
          liveProductCount: ps.live,
          orderCount: os.count,
          grossPence: os.gmv,
        };
      });

      setShops(rows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openInspector = (shop: HqStoreRecord) => {
    setSelected(shop);
    setEditName(shop.name || "");
    setEditStatus(safeStr(shop.metadata?.trading_status) || "open");
    setEditHygiene(safeStr(shop.metadata?.food_hygiene_rating) || "5");
    setEditCity(safeStr(shop.metadata?.city));
    setEditPostcode(safeStr(shop.metadata?.postcode || shop.metadata?.postal_code));
    setEditVerified(shop.metadata?.is_verified === true);
    setEditFeatured(shop.metadata?.is_featured === true);
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await hqRequest(`/admin/superadmin/stores/${selected.id}`, {
        method: "PATCH",
        body: {
          name: editName,
          trading_status: editStatus,
          food_hygiene_rating: editHygiene,
          city: editCity,
          postcode: editPostcode,
          is_verified: editVerified,
          is_featured: editFeatured,
        },
      });
      if (!res.ok) throw new Error(res.error || "Could not save shop governance settings.");
      toast.success(res.data?.message || "Shop updated.");
      setSelected(null);
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shops.filter((s) => {
      const tr = (safeStr(s.metadata?.trading_status) || "open").toLowerCase();
      if (statusFilter === "verified" && !s.metadata?.is_verified) return false;
      if (statusFilter === "featured" && !s.metadata?.is_featured) return false;
      if (statusFilter === "paused" && tr !== "paused") return false;
      if (q) {
        const hay = `${s.name} ${safeStr(s.metadata?.city)} ${safeStr(s.metadata?.postcode)} ${s.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [shops, query, statusFilter]);

  return (
    <div>
      <HqPageHeader
        eyebrow="UK MERCHANT GOVERNANCE"
        title="UK African Produce Shops"
        subtitle="Verify FSA hygiene ratings, toggle storefront Featured placement, or pause trading across British boroughs."
        actions={
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DEE6E2] bg-white px-3.5 py-2 text-xs font-bold hover:border-[#2C7865] dark:border-[#1B3732] dark:bg-[#0B201D]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        }
      />

      {/* Search & Filter Strip */}
      <HqCard className="mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8FA8A0]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search UK shop name, borough, or postcode…"
            className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#2C7865] dark:border-[#1B3732] dark:bg-[#061311]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            ["all", `All (${shops.length})`],
            ["verified", "HQ Verified"],
            ["featured", "Featured"],
            ["paused", "Paused"],
          ].map(([k, lbl]) => (
            <button
              key={k}
              onClick={() => setStatusFilter(k)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                statusFilter === k
                  ? "bg-[#09322C] text-white dark:bg-[#2C7865]"
                  : "border border-[#DEE6E2] text-[#566B65] hover:border-[#2C7865] dark:border-[#1B3732] dark:text-[#8FA8A0]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </HqCard>

      {/* Shops Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-[#566B65]">Loading UK partner shops…</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((shop) => {
            const city = safeStr(shop.metadata?.city);
            const postcode = safeStr(shop.metadata?.postcode || shop.metadata?.postal_code);
            const trading = safeStr(shop.metadata?.trading_status) || "open";
            const hygiene = safeStr(shop.metadata?.food_hygiene_rating);
            const specialty =
              UK_SPECIALTY_LABELS[safeStr(shop.metadata?.specialty)] ||
              "UK African & Diaspora Grocer";

            return (
              <HqCard
                key={shop.id}
                accent={shop.metadata?.is_featured ? "saffron" : "emerald"}
                className="flex flex-col justify-between p-5 transition hover:border-[#2C7865]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DEE6E2] bg-[#E7F4EF] dark:border-[#1B3732] dark:bg-[#102E29]">
                        {safeStr(shop.metadata?.logo) ? (
                          <img
                            src={safeStr(shop.metadata?.logo)}
                            alt={shop.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Store className="h-5 w-5 text-[#2C7865] dark:text-[#52D1A6]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-extrabold">{shop.name}</h3>
                        <p className="truncate text-xs text-[#566B65] dark:text-[#8FA8A0]">
                          {specialty}
                        </p>
                      </div>
                    </div>
                    <HqBadge status={trading} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {shop.metadata?.is_verified && (
                      <HqBadge status="verified" label="HQ Verified" />
                    )}
                    {shop.metadata?.is_featured && (
                      <HqBadge status="featured" label="Featured Storefront" />
                    )}
                    {hygiene && hygiene !== "na" && (
                      <span className="rounded-md bg-[#E7F4EF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#09322C] dark:bg-[#13352F] dark:text-[#9EE0C9]">
                        FSA {hygiene}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center gap-1.5 text-xs text-[#566B65] dark:text-[#8FA8A0]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#2C7865]" />
                    <span className="truncate">
                      {[city, postcode].filter(Boolean).join(" · ") || "United Kingdom"}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F5F7F6] p-3 text-center dark:bg-[#061311]">
                    <div>
                      <div className="font-mono text-[10px] text-[#566B65]">SKUS LIVE</div>
                      <div className="text-sm font-extrabold">
                        {shop.liveProductCount}/{shop.productCount}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] text-[#566B65]">ORDERS</div>
                      <div className="text-sm font-extrabold">{shop.orderCount}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] text-[#566B65]">GBP GMV</div>
                      <div className="text-sm font-extrabold">
                        {formatPence(shop.grossPence)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#DEE6E2] pt-3 dark:border-[#1B3732]">
                  <span className="text-[11px] text-[#566B65] dark:text-[#8FA8A0]">
                    Joined {formatUkDate(shop.created_at)}
                  </span>
                  <button
                    onClick={() => openInspector(shop)}
                    className="rounded-lg bg-[#09322C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#124A42] dark:bg-[#2C7865]"
                  >
                    Govern Shop
                  </button>
                </div>
              </HqCard>
            );
          })}
        </div>
      )}

      {/* Split Governance Inspector Drawer */}
      <HqInspectorDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || "Shop Governance"}
        subtitle={`Store ID: ${selected?.id || ""} · Primary Currency: £ GBP`}
      >
        {selected && (
          <form onSubmit={handleSaveShop} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-[#566B65]">
                UK Shop Name
              </label>
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 text-sm dark:border-[#1B3732] dark:bg-[#061311]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-[#566B65]">
                  Trading Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 text-sm dark:border-[#1B3732] dark:bg-[#061311]"
                >
                  <option value="open">Open (Accepting Orders)</option>
                  <option value="busy">Busy Prep</option>
                  <option value="paused">Paused / Suspended</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-[#566B65]">
                  FSA Hygiene Rating
                </label>
                <select
                  value={editHygiene}
                  onChange={(e) => setEditHygiene(e.target.value)}
                  className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 text-sm dark:border-[#1B3732] dark:bg-[#061311]"
                >
                  <option value="5">5 — Very Good</option>
                  <option value="4">4 — Good</option>
                  <option value="3">3 — Satisfactory</option>
                  <option value="awaiting">Awaiting Inspection</option>
                  <option value="na">Not Applicable</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-[#566B65]">
                  UK City / Borough
                </label>
                <input
                  list="uk-cities-list"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  placeholder="London (Peckham)"
                  className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 text-sm dark:border-[#1B3732] dark:bg-[#061311]"
                />
                <datalist id="uk-cities-list">
                  {UK_DIASPORA_CITIES.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-[#566B65]">
                  UK Postcode
                </label>
                <input
                  value={editPostcode}
                  onChange={(e) => setEditPostcode(e.target.value.toUpperCase())}
                  placeholder="SW9 7AP"
                  className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 font-mono text-sm dark:border-[#1B3732] dark:bg-[#061311]"
                />
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-[#DEE6E2] p-4 dark:border-[#1B3732]">
              <label className="flex cursor-pointer items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[#2C7865]" />
                  <div>
                    <div className="text-sm font-bold">HQ Verified UK Grocer</div>
                    <div className="text-xs text-[#566B65]">
                      Displays verified trust badge on Rayvvin UK storefront
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={editVerified}
                  onChange={(e) => setEditVerified(e.target.checked)}
                  className="h-4 w-4 accent-[#2C7865]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between border-t border-[#DEE6E2] pt-2.5 dark:border-[#1B3732]">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-[#D96B27]" />
                  <div>
                    <div className="text-sm font-bold">Featured on Homepage</div>
                    <div className="text-xs text-[#566B65]">
                      Pins shop to the UK Featured Diaspora Shops carousel
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={editFeatured}
                  onChange={(e) => setEditFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#D96B27]"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#09322C] px-4 py-3 text-sm font-bold text-white hover:bg-[#124A42] disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? "Saving Governance Changes…" : "Save Shop Settings"}
            </button>
          </form>
        )}
      </HqInspectorDrawer>
    </div>
  );
};
