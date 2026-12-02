import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Banknote,
  MapPin,
  RefreshCw,
  ShoppingBag,
  Store,
  Users,
} from "lucide-react";
import { supabase } from "../../supabase/SupabaseConfig";
import { hqRequest } from "../services/hqApi";
import { formatPence, formatPounds, formatUkDate, safeStr } from "../constants";
import { HqBadge, HqCard, HqPageHeader } from "../components/HqPrimitives";
import { HqOrderRecord, HqPayoutRecord, HqStoreRecord } from "../types";

export const CommandOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<"7d" | "30d" | "90d" | "all">("30d");
  const [stores, setStores] = useState<HqStoreRecord[]>([]);
  const [orders, setOrders] = useState<HqOrderRecord[]>([]);
  const [payouts, setPayouts] = useState<HqPayoutRecord[]>([]);
  const [customerCount, setCustomerCount] = useState(0);
  const [productCount, setProductCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [stRes, ordRes, liRes, addrRes, custRes, prodRes, hqRes] = await Promise.all([
        supabase.from("store").select("*").order("created_at", { ascending: false }),
        supabase
          .from("order")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(300),
        supabase.from("line_item").select("order_id, unit_price, quantity").limit(2000),
        supabase.from("address").select("id, city, postal_code").limit(1000),
        supabase.from("customer").select("id", { count: "exact", head: true }),
        supabase
          .from("product")
          .select("id", { count: "exact", head: true })
          .is("deleted_at", null),
        hqRequest<{ payouts?: HqPayoutRecord[] }>("/admin/superadmin/overview"),
      ]);

      const storeList = (stRes.data || []) as HqStoreRecord[];
      const storeMap = new Map(storeList.map((s) => [s.id, s.name]));
      const addrMap = new Map((addrRes.data || []).map((a: any) => [a.id, a]));
      const sums = new Map<string, { pence: number; qty: number }>();

      for (const li of liRes.data || []) {
        const oid = String(li.order_id || "");
        const prev = sums.get(oid) || { pence: 0, qty: 0 };
        prev.pence += Number(li.unit_price || 0) * Number(li.quantity || 1);
        prev.qty += Number(li.quantity || 1);
        sums.set(oid, prev);
      }

      const enrichedOrders: HqOrderRecord[] = (ordRes.data || []).map((o: any) => {
        const s = sums.get(o.id) || { pence: 0, qty: 0 };
        const addr: any = o.shipping_address_id ? addrMap.get(o.shipping_address_id) : null;
        return {
          ...o,
          store_name: o.store_id ? storeMap.get(o.store_id) || "UK Shop" : "Rayvvin UK",
          total_pence: s.pence,
          items_count: s.qty,
          shipping_city: addr?.city || "",
          shipping_postcode: addr?.postal_code || "",
        };
      });

      setStores(storeList);
      setOrders(enrichedOrders);
      setPayouts(hqRes.data?.payouts || []);
      setCustomerCount(custRes.count || 0);
      setProductCount(prodRes.count || 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredOrders = useMemo(() => {
    const active = orders.filter((o) => o.status !== "canceled");
    if (range === "all") return active;
    const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
    const cutoff = Date.now() - days * 86400000;
    return active.filter((o) => new Date(o.created_at).getTime() >= cutoff);
  }, [orders, range]);

  const grossPence = useMemo(
    () => filteredOrders.reduce((sum, o) => sum + o.total_pence, 0),
    [filteredOrders]
  );

  const pendingPayouts = useMemo(
    () =>
      payouts.filter((p) =>
        ["pending", "processing"].includes(String(p.status || "").toLowerCase())
      ),
    [payouts]
  );
  const pendingPayoutGbp = useMemo(
    () => pendingPayouts.reduce((sum, p) => sum + Number(p.amount || 0), 0),
    [pendingPayouts]
  );

  const dailySeries = useMemo(() => {
    const map = new Map<string, { day: string; gbp: number; orders: number }>();
    const sorted = [...filteredOrders].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    for (const o of sorted) {
      const d = new Date(o.created_at);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
      const prev = map.get(key) || { day: label, gbp: 0, orders: 0 };
      prev.gbp = Number((prev.gbp + o.total_pence / 100).toFixed(2));
      prev.orders += 1;
      map.set(key, prev);
    }
    return Array.from(map.values()).slice(-24);
  }, [filteredOrders]);

  const shopLeaderboard = useMemo(() => {
    const byShop = new Map<string, { name: string; gbp: number; orders: number }>();
    for (const o of filteredOrders) {
      const key = o.store_name || "Rayvvin UK";
      const prev = byShop.get(key) || { name: key, gbp: 0, orders: 0 };
      prev.gbp = Number((prev.gbp + o.total_pence / 100).toFixed(2));
      prev.orders += 1;
      byShop.set(key, prev);
    }
    return Array.from(byShop.values())
      .sort((a, b) => b.gbp - a.gbp)
      .slice(0, 6);
  }, [filteredOrders]);

  return (
    <div>
      <HqPageHeader
        eyebrow="UNITED KINGDOM MARKETPLACE COMMAND"
        title="Rayvvin HQ Overview"
        subtitle="Cross-shop £ GBP gross volume, Faster Payments clearing queue, and UK produce operations."
        actions={
          <>
            <div className="inline-flex rounded-xl border border-[#DEE6E2] bg-white p-1 dark:border-[#1B3732] dark:bg-[#0B201D]">
              {(["7d", "30d", "90d", "all"] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`rounded-lg px-2.5 py-1 font-mono text-xs font-bold uppercase transition ${
                    range === r
                      ? "bg-[#09322C] text-white dark:bg-[#2C7865]"
                      : "text-[#566B65] hover:text-[#09322C] dark:text-[#8FA8A0]"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <button
              onClick={load}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DEE6E2] bg-white px-3.5 py-2 text-xs font-bold hover:border-[#2C7865] dark:border-[#1B3732] dark:bg-[#0B201D]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </>
        }
      />

      {/* 4 Executive KPI Bento Tiles */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <HqCard accent="emerald" className="p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#566B65] dark:text-[#8FA8A0]">
            <span>UK GMV ({range.toUpperCase()})</span>
            <ShoppingBag className="h-4 w-4 text-[#2C7865] dark:text-[#52D1A6]" />
          </div>
          <div className="mt-3 text-3xl font-extrabold tracking-tight">
            {formatPence(grossPence)}
          </div>
          <div className="mt-1.5 text-xs text-[#566B65] dark:text-[#8FA8A0]">
            Across <span className="font-bold text-[#09322C] dark:text-white">{filteredOrders.length}</span> UK diaspora orders
          </div>
        </HqCard>

        <HqCard
          accent={pendingPayouts.length > 0 ? "saffron" : "pine"}
          className="cursor-pointer p-5 transition hover:border-[#2C7865]"
        >
          <div onClick={() => navigate("/payouts")}>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#566B65] dark:text-[#8FA8A0]">
              <span>Payouts Queue</span>
              <Banknote className="h-4 w-4 text-[#D96B27]" />
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight">
              {formatPounds(pendingPayoutGbp)}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-[#566B65] dark:text-[#8FA8A0]">
              <span>{pendingPayouts.length} Faster Payments pending</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#D96B27]" />
            </div>
          </div>
        </HqCard>

        <HqCard accent="pine" className="cursor-pointer p-5 transition hover:border-[#2C7865]">
          <div onClick={() => navigate("/shops")}>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#566B65] dark:text-[#8FA8A0]">
              <span>UK Partner Shops</span>
              <Store className="h-4 w-4 text-[#2C7865] dark:text-[#52D1A6]" />
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight">{stores.length}</div>
            <div className="mt-1.5 text-xs text-[#566B65] dark:text-[#8FA8A0]">
              {productCount} active produce SKUs listed
            </div>
          </div>
        </HqCard>

        <HqCard accent="sky" className="cursor-pointer p-5 transition hover:border-[#2C7865]">
          <div onClick={() => navigate("/users")}>
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#566B65] dark:text-[#8FA8A0]">
              <span>UK Shoppers</span>
              <Users className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="mt-3 text-3xl font-extrabold tracking-tight">{customerCount}</div>
            <div className="mt-1.5 text-xs text-[#566B65] dark:text-[#8FA8A0]">
              Registered diaspora households
            </div>
          </div>
        </HqCard>
      </div>

      {/* Charts Row */}
      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <HqCard className="p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">GBP Gross Volume Trajectory</h2>
              <p className="text-xs text-[#566B65] dark:text-[#8FA8A0]">
                Daily completed &amp; active UK basket sales (£ GBP)
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            {dailySeries.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[#DEE6E2] text-sm text-[#566B65] dark:border-[#1B3732]">
                No GBP order activity in this period yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailySeries}>
                  <defs>
                    <linearGradient id="hqGbpGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2C7865" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#2C7865" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DEE6E2" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} stroke="#8FA8A0" />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    stroke="#8FA8A0"
                    tickFormatter={(v) => `£${v}`}
                  />
                  <Tooltip
                    formatter={(val: any) => [`£${Number(val).toFixed(2)}`, "UK GMV"]}
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid #DEE6E2",
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="gbp"
                    stroke="#2C7865"
                    strokeWidth={2.5}
                    fill="url(#hqGbpGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </HqCard>

        <HqCard className="p-5 lg:col-span-4">
          <h2 className="text-base font-bold">Top UK Shops (£ GBP)</h2>
          <p className="mb-4 text-xs text-[#566B65] dark:text-[#8FA8A0]">
            Revenue share by store in selected window
          </p>
          <div className="h-64 w-full">
            {shopLeaderboard.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-[#DEE6E2] text-xs text-[#566B65] dark:border-[#1B3732]">
                Awaiting shop orders
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={shopLeaderboard} layout="vertical" margin={{ left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DEE6E2" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => `£${v}`} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={96}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip formatter={(val: any) => [`£${Number(val).toFixed(2)}`, "GMV"]} />
                  <Bar dataKey="gbp" fill="#09322C" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </HqCard>
      </div>

      {/* Bottom Split: Pending Payouts Queue + Recent UK Orders */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <HqCard className="overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#DEE6E2] px-5 py-4 dark:border-[#1B3732]">
            <div>
              <h2 className="text-sm font-bold">UK Faster Payments Queue</h2>
              <p className="text-xs text-[#566B65] dark:text-[#8FA8A0]">
                Pending GBP withdrawals awaiting settlement
              </p>
            </div>
            <button
              onClick={() => navigate("/payouts")}
              className="text-xs font-bold text-[#2C7865] hover:underline dark:text-[#52D1A6]"
            >
              Clearinghouse →
            </button>
          </div>
          <div className="divide-y divide-[#DEE6E2] dark:divide-[#1B3732]">
            {pendingPayouts.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#566B65] dark:text-[#8FA8A0]">
                All merchant GBP payouts are settled. Queue clear!
              </div>
            ) : (
              pendingPayouts.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  onClick={() => navigate("/payouts")}
                  className="flex cursor-pointer items-center justify-between px-5 py-3.5 hover:bg-[#F5F7F6] dark:hover:bg-white/5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">
                      {p.store_name || p.merchant_email || "UK Shop"}
                    </div>
                    <div className="font-mono text-[11px] text-[#566B65] dark:text-[#8FA8A0]">
                      {p.reference} · {p.bank_account_snapshot?.sort_code || "UK Bank"}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-extrabold">{formatPounds(p.amount)}</div>
                    <HqBadge status={p.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </HqCard>

        <HqCard className="overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#DEE6E2] px-5 py-4 dark:border-[#1B3732]">
            <div>
              <h2 className="text-sm font-bold">Live UK Orders Stream</h2>
              <p className="text-xs text-[#566B65] dark:text-[#8FA8A0]">
                Most recent baskets across all UK partner shops
              </p>
            </div>
            <button
              onClick={() => navigate("/orders")}
              className="text-xs font-bold text-[#2C7865] hover:underline dark:text-[#52D1A6]"
            >
              All Orders →
            </button>
          </div>
          <div className="divide-y divide-[#DEE6E2] dark:divide-[#1B3732]">
            {orders.slice(0, 7).map((o) => (
              <div
                key={o.id}
                onClick={() => navigate("/orders")}
                className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3 hover:bg-[#F5F7F6] dark:hover:bg-white/5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold">#{o.display_id}</span>
                    <HqBadge status={o.status === "canceled" ? "canceled" : o.fulfillment_status} />
                    <span className="truncate text-xs font-semibold text-[#2C7865] dark:text-[#52D1A6]">
                      {o.store_name}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[#566B65] dark:text-[#8FA8A0]">
                    <span className="truncate">{o.email}</span>
                    {(o.shipping_city || o.shipping_postcode) && (
                      <span className="inline-flex shrink-0 items-center gap-0.5">
                        <MapPin className="h-3 w-3" />
                        {[o.shipping_city, o.shipping_postcode].filter(Boolean).join(" ")}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-extrabold">{formatPence(o.total_pence)}</div>
                  <div className="text-[11px] text-[#566B65] dark:text-[#8FA8A0]">
                    {formatUkDate(o.created_at)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </HqCard>
      </div>
    </div>
  );
};
