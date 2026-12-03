import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Coins, Copy, ExternalLink, MapPin, RefreshCw, Search, Truck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../supabase/SupabaseConfig";
import { fetchEnrichedHqOrders, formatPaymentRailLabel } from "../services/orderValuation";
import { formatPence, formatUkDate, safeStr } from "../constants";
import {
  HqBadge,
  HqCard,
  HqInspectorDrawer,
  HqPageHeader,
} from "../components/HqPrimitives";
import { HqOrderRecord } from "../types";

export const GlobalOrdersPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<HqOrderRecord[]>([]);
  const [stores, setStores] = useState<Array<{ id: string; name: string }>>([]);
  const [query, setQuery] = useState("");
  const [shopFilter, setShopFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [railFilter, setRailFilter] = useState("all");

  const [selected, setSelected] = useState<HqOrderRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailItems, setDetailItems] = useState<any[]>([]);
  const [detailAddr, setDetailAddr] = useState<any>(null);
  const [detailShipments, setDetailShipments] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { orders: enrichedOrders, stores: stList } = await fetchEnrichedHqOrders(300);
      setStores(stList);
      setOrders(enrichedOrders);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const inspectOrder = async (order: HqOrderRecord) => {
    setSelected(order);
    setDetailLoading(true);
    try {
      const fallbackCartId = order.cart_id || order.metadata?.cart_id || null;
      const [liRes, cartLiRes, addrRes, fulRes] = await Promise.all([
        supabase.from("line_item").select("*").eq("order_id", order.id),
        fallbackCartId
          ? supabase.from("line_item").select("*").eq("cart_id", fallbackCartId)
          : Promise.resolve({ data: [] }),
        order.shipping_address_id
          ? supabase.from("address").select("*").eq("id", order.shipping_address_id).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase
          .from("fulfillment")
          .select("*")
          .eq("order_id", order.id)
          .order("created_at", { ascending: false }),
      ]);
      const items = (liRes.data && liRes.data.length > 0 ? liRes.data : cartLiRes.data) || [];
      setDetailItems(items);
      setDetailAddr(addrRes.data || null);
      setDetailShipments(fulRes.data || []);
    } finally {
      setDetailLoading(false);
    }
  };

  const updateOrderStatus = async (orderId: string, nextStatus: "completed" | "canceled") => {
    const { error } = await supabase
      .from("order")
      .update({
        status: nextStatus,
        ...(nextStatus === "canceled" ? { canceled_at: new Date().toISOString() } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Order updated to ${nextStatus}.`);
    setSelected(null);
    await load();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (shopFilter !== "all" && o.store_id !== shopFilter) return false;
      if (railFilter === "crypto" && !o.is_crypto) return false;
      if (railFilter === "payhelp" && o.payment_provider !== "payhelp") return false;
      if (railFilter === "coinpayments" && o.payment_provider !== "coinpayments") return false;
      if (railFilter === "stripe" && o.payment_provider !== "stripe") return false;
      if (statusFilter === "to_pack" && !(o.fulfillment_status === "not_fulfilled" && o.status !== "canceled")) return false;
      if (statusFilter === "shipped" && o.fulfillment_status !== "shipped") return false;
      if (statusFilter === "completed" && o.status !== "completed") return false;
      if (statusFilter === "canceled" && o.status !== "canceled") return false;
      if (q) {
        const hay = `#${o.display_id} ${o.email} ${o.store_name} ${o.shipping_city} ${o.shipping_postcode} ${o.tx_hash || ""} ${o.payment_provider || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, query, shopFilter, statusFilter, railFilter]);

  return (
    <div>
      <HqPageHeader
        eyebrow="NATIONWIDE FULFILMENT MONITOR"
        title="Global UK Orders"
        subtitle="Inspect baskets across all UK partner shops, monitor Royal Mail / DPD chilled tracking, and intervene on disputes."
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

      <HqCard className="mb-5 flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8FA8A0]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search #order ID, shopper email, UK shop, or postcode…"
            className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#2C7865] dark:border-[#1B3732] dark:bg-[#061311]"
          />
        </div>
        <select
          value={shopFilter}
          onChange={(e) => setShopFilter(e.target.value)}
          className="rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 text-xs font-bold dark:border-[#1B3732] dark:bg-[#061311]"
        >
          <option value="all">All UK Shops</option>
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={railFilter}
          onChange={(e) => setRailFilter(e.target.value)}
          className="rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 text-xs font-bold dark:border-[#1B3732] dark:bg-[#061311]"
        >
          <option value="all">All Payment Rails</option>
          <option value="crypto">All Crypto (PayHelp + CoinPayments)</option>
          <option value="payhelp">PayHelp On-Chain</option>
          <option value="coinpayments">CoinPayments</option>
          <option value="stripe">Stripe UK Card</option>
        </select>
        <div className="flex flex-wrap gap-1.5">
          {[
            ["all", "All"],
            ["to_pack", "Needs Packing"],
            ["shipped", "Dispatched"],
            ["completed", "Completed"],
            ["canceled", "Cancelled"],
          ].map(([k, lbl]) => (
            <button
              key={k}
              onClick={() => setStatusFilter(k)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                statusFilter === k
                  ? "bg-[#09322C] text-white dark:bg-[#2C7865]"
                  : "border border-[#DEE6E2] text-[#566B65] dark:border-[#1B3732] dark:text-[#8FA8A0]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </HqCard>

      {/* Mobile Order Cards */}
      <div className="space-y-3 md:hidden">
        {filtered.map((o) => (
          <HqCard key={o.id} className="p-4">
            <div onClick={() => inspectOrder(o)} className="cursor-pointer">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-sm font-extrabold">#{o.display_id}</span>
                  <HqBadge status={o.status === "canceled" ? "canceled" : o.fulfillment_status} />
                  {o.is_crypto && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                      <Coins className="h-3 w-3" /> {o.payment_provider === "payhelp" ? "PayHelp" : "Crypto"}
                    </span>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-sm font-extrabold">{formatPence(o.total_pence)}</span>
                  {o.amount_usd && (
                    <div className="font-mono text-[10px] text-[#566B65]">${o.amount_usd.toFixed(2)}</div>
                  )}
                </div>
              </div>
              <div className="mt-2 text-xs font-bold text-[#2C7865] dark:text-[#52D1A6]">
                {o.store_name}
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-[#566B65]">
                <span className="truncate pr-2">{o.email}</span>
                <span className="shrink-0">{formatUkDate(o.created_at)}</span>
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-[#DEE6E2] pt-2 text-[11px] text-[#566B65] dark:border-[#1B3732]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {[o.shipping_city, o.shipping_postcode].filter(Boolean).join(" · ") ||
                    "United Kingdom"}
                </span>
                <span className="font-bold text-[#2C7865]">Inspect →</span>
              </div>
            </div>
          </HqCard>
        ))}
      </div>

      {/* Desktop Orders Table */}
      <HqCard className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#DEE6E2] bg-[#F5F7F6] text-[11px] uppercase tracking-wider text-[#566B65] dark:border-[#1B3732] dark:bg-[#061311]">
              <tr>
                <th className="px-5 py-3">Order</th>
                <th className="px-5 py-3">UK Shop</th>
                <th className="px-5 py-3">Shopper &amp; Postcode</th>
                <th className="px-5 py-3">Fulfilment</th>
                <th className="px-5 py-3">Total (£)</th>
                <th className="px-5 py-3">Placed</th>
                <th className="px-5 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DEE6E2] dark:divide-[#1B3732]">
              {filtered.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => inspectOrder(o)}
                  className="cursor-pointer hover:bg-[#F5F7F6]/80 dark:hover:bg-white/5"
                >
                  <td className="px-5 py-3.5 font-mono text-xs font-extrabold">
                    #{o.display_id}
                  </td>
                  <td className="px-5 py-3.5 text-xs font-bold text-[#2C7865] dark:text-[#52D1A6]">
                    {o.store_name}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="text-xs font-semibold">{o.email}</div>
                    <div className="flex items-center gap-1 text-[11px] text-[#566B65]">
                      <MapPin className="h-3 w-3" />
                      {[o.shipping_city, o.shipping_postcode].filter(Boolean).join(" · ") ||
                        "United Kingdom"}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-wrap gap-1">
                      <HqBadge status={o.status === "canceled" ? "canceled" : o.fulfillment_status} />
                      <HqBadge status={o.payment_status} />
                      {o.is_crypto && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                          <Coins className="h-3 w-3" />{" "}
                          {o.payment_provider === "payhelp" ? "PayHelp" : "Crypto"}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-extrabold">{formatPence(o.total_pence)}</div>
                    {o.amount_usd && (
                      <div className="font-mono text-[10px] text-[#566B65]">
                        ≈ ${o.amount_usd.toFixed(2)} USD
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[#566B65]">
                    {formatUkDate(o.created_at)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="text-xs font-bold text-[#2C7865]">View →</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </HqCard>

      <HqInspectorDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Order #${selected?.display_id || ""}`}
        subtitle={`${selected?.store_name || ""} · ${formatUkDate(selected?.created_at, true)}`}
      >
        {detailLoading ? (
          <div className="py-12 text-center text-sm text-[#566B65]">Loading order details…</div>
        ) : (
          selected && (
            <div className="space-y-5">
              <div className="flex items-center justify-between rounded-xl bg-[#F5F7F6] p-4 dark:bg-[#061311]">
                <div>
                  <div className="font-mono text-[10px] uppercase text-[#566B65]">GBP TOTAL</div>
                  <div className="text-2xl font-extrabold">{formatPence(selected.total_pence)}</div>
                  {selected.amount_usd && (
                    <div className="mt-0.5 font-mono text-xs text-[#566B65]">
                      ${selected.amount_usd.toFixed(2)} USD · {formatPaymentRailLabel(selected.payment_provider)}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <HqBadge status={selected.status === "canceled" ? "canceled" : selected.fulfillment_status} />
                  <HqBadge status={selected.payment_status} />
                </div>
              </div>

              {(selected.is_crypto || selected.tx_hash || selected.deposit_address || selected.invoice_url) && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs dark:border-indigo-500/30 dark:bg-indigo-500/10">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-200">
                      <Coins className="h-3.5 w-3.5" />
                      {formatPaymentRailLabel(selected.payment_provider)} Settlement
                    </span>
                    {selected.invoice_url && (
                      <a
                        href={selected.invoice_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-indigo-700 hover:underline dark:text-indigo-300"
                      >
                        Invoice <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {selected.tx_hash && (
                    <div className="mt-1.5">
                      <div className="text-[10px] font-bold uppercase text-indigo-700/75 dark:text-indigo-300/75">
                        Transaction Hash / Reference
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <code className="flex-1 truncate rounded bg-white/80 px-2 py-1 font-mono text-[11px] text-[#09322C] dark:bg-[#061311] dark:text-indigo-100">
                          {selected.tx_hash}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(selected.tx_hash || "");
                            toast.success("Transaction hash copied.");
                          }}
                          className="rounded-lg border border-indigo-200 bg-white p-1.5 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-[#0B201D] dark:text-indigo-200"
                          title="Copy hash"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                  {selected.deposit_address && (
                    <div className="mt-2">
                      <div className="text-[10px] font-bold uppercase text-indigo-700/75 dark:text-indigo-300/75">
                        Deposit Address
                      </div>
                      <code className="mt-0.5 block truncate rounded bg-white/80 px-2 py-1 font-mono text-[11px] text-[#09322C] dark:bg-[#061311] dark:text-indigo-100">
                        {selected.deposit_address}
                      </code>
                    </div>
                  )}
                </div>
              )}

              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#566B65]">
                  Basket Items ({detailItems.length})
                </h3>
                <div className="divide-y divide-[#DEE6E2] rounded-xl border border-[#DEE6E2] dark:divide-[#1B3732] dark:border-[#1B3732]">
                  {detailItems.map((li) => (
                    <div key={li.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                      <div className="min-w-0">
                        <div className="truncate font-bold">{li.title}</div>
                        <div className="text-xs text-[#566B65]">
                          {formatPence(li.unit_price)} × {li.quantity}
                        </div>
                      </div>
                      <div className="font-bold">
                        {formatPence(Number(li.unit_price || 0) * Number(li.quantity || 1))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {detailAddr && (
                <div className="rounded-xl border border-[#DEE6E2] p-4 text-xs dark:border-[#1B3732]">
                  <div className="mb-1 font-bold uppercase tracking-wider text-[#566B65]">
                    UK Delivery Destination
                  </div>
                  <div className="text-sm font-bold">
                    {[detailAddr.first_name, detailAddr.last_name].filter(Boolean).join(" ") ||
                      selected.email}
                  </div>
                  <div className="mt-1 text-[#566B65]">
                    {[
                      detailAddr.address_1,
                      detailAddr.address_2,
                      detailAddr.city,
                      detailAddr.province,
                      detailAddr.postal_code,
                      "United Kingdom",
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </div>
                </div>
              )}

              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#566B65]">
                  <Truck className="h-3.5 w-3.5" />
                  Courier Dispatches ({detailShipments.length})
                </h3>
                {detailShipments.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#DEE6E2] p-4 text-xs text-[#566B65] dark:border-[#1B3732]">
                    Not dispatched by merchant yet.
                  </div>
                ) : (
                  detailShipments.map((f) => {
                    const meta = f.metadata || {};
                    const url = safeStr(meta.tracking_url);
                    return (
                      <div
                        key={f.id}
                        className="mb-2 rounded-xl border border-[#DEE6E2] p-3 text-xs dark:border-[#1B3732]"
                      >
                        <div className="font-bold">{safeStr(meta.carrier) || "UK Courier"}</div>
                        {safeStr(meta.tracking_number) && (
                          <div className="mt-1 font-mono">{safeStr(meta.tracking_number)}</div>
                        )}
                        {url && (
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 font-bold text-[#2C7865] hover:underline"
                          >
                            Track Parcel <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {selected.status !== "canceled" && (
                <div className="flex gap-2.5 border-t border-[#DEE6E2] pt-4 dark:border-[#1B3732]">
                  {selected.status !== "completed" && (
                    <button
                      onClick={() => updateOrderStatus(selected.id, "completed")}
                      className="flex-1 rounded-xl bg-[#2C7865] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1E6B5A]"
                    >
                      Mark Completed
                    </button>
                  )}
                  <button
                    onClick={() => updateOrderStatus(selected.id, "canceled")}
                    className="flex-1 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    Cancel Order
                  </button>
                </div>
              )}
            </div>
          )
        )}
      </HqInspectorDrawer>
    </div>
  );
};
