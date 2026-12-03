import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, Shield } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../supabase/SupabaseConfig";
import { hqRequest } from "../services/hqApi";
import { formatPence, formatPounds, formatUkDate } from "../constants";
import { HqBadge, HqCard, HqPageHeader } from "../components/HqPrimitives";
import { HqShopperRecord, HqUserRecord } from "../types";
import { useSuperAdmin } from "../context/SuperAdminContext";

export const DirectoryUsersPage: React.FC = () => {
  const { identity } = useSuperAdmin();
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"merchants" | "shoppers">("merchants");
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<HqUserRecord[]>([]);
  const [shoppers, setShoppers] = useState<HqShopperRecord[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, stRes, hqRes, custRes, ordRes, liRes] = await Promise.all([
        supabase
          .from("user")
          .select("*")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(300),
        supabase.from("store").select("id, name"),
        hqRequest<{ walletAccounts?: any[] }>("/admin/superadmin/overview"),
        supabase
          .from("customer")
          .select("*")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(300),
        supabase.from("order").select("id, customer_id, email, status, created_at").limit(1500),
        supabase.from("line_item").select("order_id, unit_price, quantity").limit(3000),
      ]);

      const stMap = new Map((stRes.data || []).map((s: any) => [s.id, s.name]));
      const balByUser = new Map<string, number>();
      for (const wa of hqRes.data?.walletAccounts || []) {
        if (String(wa.currency || "").toLowerCase() === "gbp" && wa.user_id) {
          balByUser.set(wa.user_id, Number(wa.balance || 0));
        }
      }

      setUsers(
        (uRes.data || []).map((u: any) => ({
          id: u.id,
          email: u.email,
          first_name: u.first_name,
          last_name: u.last_name,
          role: String(u.role || "member").toLowerCase(),
          store_id: u.store_id,
          store_name: u.store_id ? stMap.get(u.store_id) || "UK Shop" : "HQ Platform",
          wallet_id: u.wallet_id,
          gbp_balance: balByUser.get(u.id) || 0,
          created_at: u.created_at,
        }))
      );

      const ordSum = new Map<string, number>();
      for (const li of liRes.data || []) {
        const oid = String(li.order_id || "");
        ordSum.set(
          oid,
          (ordSum.get(oid) || 0) + Number(li.unit_price || 0) * Number(li.quantity || 1)
        );
      }

      const custOrders = new Map<string, { count: number; spent: number; last?: string }>();
      for (const o of ordRes.data || []) {
        const key = o.customer_id || String(o.email || "").toLowerCase();
        const cur = custOrders.get(key) || { count: 0, spent: 0 };
        cur.count += 1;
        if (o.status !== "canceled") cur.spent += ordSum.get(o.id) || 0;
        if (!cur.last || o.created_at > cur.last) cur.last = o.created_at;
        custOrders.set(key, cur);
      }

      setShoppers(
        (custRes.data || []).map((c: any) => {
          const stats = custOrders.get(c.id) || custOrders.get(String(c.email || "").toLowerCase()) || {
            count: 0,
            spent: 0,
          };
          const fullName = `${c.first_name || ""} ${c.last_name || ""}`.trim();
          return {
            id: c.id,
            email: c.email || "",
            name: fullName || (c.email ? c.email.split("@")[0] : "UK Shopper"),
            phone: c.phone || "",
            location: "United Kingdom",
            order_count: stats.count,
            total_spent_pence: stats.spent,
            last_order_at: stats.last,
          };
        })
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleRole = async (u: HqUserRecord) => {
    const nextRole = u.role === "admin" ? "member" : "admin";
    const res = await hqRequest(`/admin/superadmin/users/${u.id}/role`, {
      method: "PATCH",
      body: { role: nextRole },
    });
    if (!res.ok) {
      toast.error(res.error || "Could not update role.");
      return;
    }
    toast.success(`${u.email} role set to ${nextRole}.`);
    await load();
  };

  const q = query.trim().toLowerCase();
  const visibleUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          !q ||
          `${u.email} ${u.first_name || ""} ${u.last_name || ""} ${u.store_name || ""}`
            .toLowerCase()
            .includes(q)
      ),
    [users, q]
  );

  const visibleShoppers = useMemo(
    () =>
      shoppers
        .filter((s) => !q || `${s.name} ${s.email} ${s.phone || ""}`.toLowerCase().includes(q))
        .sort((a, b) => b.total_spent_pence - a.total_spent_pence),
    [shoppers, q]
  );

  return (
    <div>
      <HqPageHeader
        eyebrow="DIRECTORY & ACCESS CONTROL"
        title="UK Merchants & Diaspora Shoppers"
        subtitle="Manage shop owner accounts, HQ superadmin privileges, and UK buyer lifetime spend."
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

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-[#DEE6E2] bg-white p-1 dark:border-[#1B3732] dark:bg-[#0B201D]">
          <button
            onClick={() => setTab("merchants")}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
              tab === "merchants"
                ? "bg-[#09322C] text-white dark:bg-[#2C7865]"
                : "text-[#566B65] dark:text-[#8FA8A0]"
            }`}
          >
            Merchants &amp; HQ ({users.length})
          </button>
          <button
            onClick={() => setTab("shoppers")}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
              tab === "shoppers"
                ? "bg-[#09322C] text-white dark:bg-[#2C7865]"
                : "text-[#566B65] dark:text-[#8FA8A0]"
            }`}
          >
            UK Shoppers ({shoppers.length})
          </button>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8FA8A0]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, or shop…"
            className="w-full rounded-xl border border-[#DEE6E2] bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#2C7865] dark:border-[#1B3732] dark:bg-[#0B201D]"
          />
        </div>
      </div>

      {/* Mobile User / Shopper Cards */}
      <div className="space-y-3 md:hidden">
        {tab === "merchants"
          ? visibleUsers.map((u) => (
              <HqCard key={u.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">
                      {`${u.first_name || ""} ${u.last_name || ""}`.trim() || u.email}
                    </div>
                    <div className="truncate text-xs text-[#566B65]">{u.email}</div>
                  </div>
                  <HqBadge status={u.role} />
                </div>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#2C7865] dark:text-[#52D1A6]">
                    {u.store_name}
                  </span>
                  <span className="font-mono font-bold">{formatPounds(u.gbp_balance)}</span>
                </div>
                {u.id !== identity?.medusaUserId && (
                  <button
                    onClick={() => toggleRole(u)}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#DEE6E2] py-2 text-xs font-bold dark:border-[#1B3732]"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    {u.role === "admin" ? "Set Member" : "Grant HQ Admin"}
                  </button>
                )}
              </HqCard>
            ))
          : visibleShoppers.slice(0, 100).map((s) => (
              <HqCard key={s.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{s.name}</div>
                    <div className="truncate text-xs text-[#566B65]">{s.email}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-extrabold">
                      {formatPence(s.total_spent_pence)}
                    </div>
                    <div className="text-[11px] text-[#566B65]">{s.order_count} orders</div>
                  </div>
                </div>
              </HqCard>
            ))}
      </div>

      {/* Desktop Directory Table */}
      <HqCard className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          {tab === "merchants" ? (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#DEE6E2] bg-[#F5F7F6] text-[11px] uppercase tracking-wider text-[#566B65] dark:border-[#1B3732] dark:bg-[#061311]">
                <tr>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3">UK Shop</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">GBP Wallet</th>
                  <th className="px-5 py-3">Joined</th>
                  <th className="px-5 py-3 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DEE6E2] dark:divide-[#1B3732]">
                {visibleUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F5F7F6]/60 dark:hover:bg-white/5">
                    <td className="px-5 py-3.5">
                      <div className="font-bold">
                        {`${u.first_name || ""} ${u.last_name || ""}`.trim() || u.email}
                      </div>
                      <div className="text-xs text-[#566B65]">{u.email}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-[#2C7865] dark:text-[#52D1A6]">
                      {u.store_name}
                    </td>
                    <td className="px-5 py-3.5">
                      <HqBadge status={u.role} />
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-bold">
                      {formatPounds(u.gbp_balance)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#566B65]">
                      {formatUkDate(u.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {u.id !== identity?.medusaUserId ? (
                        <button
                          onClick={() => toggleRole(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DEE6E2] px-2.5 py-1 text-xs font-bold hover:border-[#2C7865] dark:border-[#1B3732]"
                        >
                          <Shield className="h-3 w-3" />
                          {u.role === "admin" ? "Set Member" : "Grant HQ Admin"}
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-[#566B65]">Current HQ</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#DEE6E2] bg-[#F5F7F6] text-[11px] uppercase tracking-wider text-[#566B65] dark:border-[#1B3732] dark:bg-[#061311]">
                <tr>
                  <th className="px-5 py-3">UK Shopper</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Orders</th>
                  <th className="px-5 py-3">Lifetime GBP</th>
                  <th className="px-5 py-3">Last Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DEE6E2] dark:divide-[#1B3732]">
                {visibleShoppers.slice(0, 150).map((s) => (
                  <tr key={s.id} className="hover:bg-[#F5F7F6]/60 dark:hover:bg-white/5">
                    <td className="px-5 py-3.5">
                      <div className="font-bold">{s.name}</div>
                      <div className="text-xs text-[#566B65]">{s.email}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#566B65]">
                      {s.phone || "—"}
                    </td>
                    <td className="px-5 py-3.5 font-bold">{s.order_count}</td>
                    <td className="px-5 py-3.5 font-extrabold">
                      {formatPence(s.total_spent_pence)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#566B65]">
                      {formatUkDate(s.last_order_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </HqCard>
    </div>
  );
};
