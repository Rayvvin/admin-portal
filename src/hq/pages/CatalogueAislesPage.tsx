import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, Search, Tag } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../supabase/SupabaseConfig";
import { ensureChannelBinding } from "../services/hqApi";
import { formatPence, generateMedusaId, safeStr } from "../constants";
import { HqBadge, HqCard, HqPageHeader } from "../components/HqPrimitives";
import { HqProductRecord } from "../types";

export const CatalogueAislesPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"products" | "aisles">("products");
  const [products, setProducts] = useState<HqProductRecord[]>([]);
  const [aisles, setAisles] = useState<Array<{ id: string; name: string; handle: string; count: number }>>([]);
  const [query, setQuery] = useState("");
  const [aisleFilter, setAisleFilter] = useState("all");
  const [newAisleName, setNewAisleName] = useState("");
  const [creatingAisle, setCreatingAisle] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, stRes, catRes, linkRes, varRes, scRes] = await Promise.all([
        supabase
          .from("product")
          .select("*")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(300),
        supabase.from("store").select("id, name"),
        supabase.from("product_category").select("id, name, handle").order("name"),
        supabase.from("product_category_product").select("product_id, product_category_id"),
        supabase
          .from("product_variant")
          .select("id, product_id, inventory_quantity")
          .is("deleted_at", null)
          .limit(1500),
        supabase.from("product_sales_channel").select("product_id").limit(1500),
      ]);

      const stMap = new Map((stRes.data || []).map((s: any) => [s.id, s.name]));
      const catList = (catRes.data || []) as Array<{ id: string; name: string; handle: string }>;
      const catMap = new Map(catList.map((c) => [c.id, c]));
      const scSet = new Set((scRes.data || []).map((r: any) => String(r.product_id)));

      const vIds = (varRes.data || []).map((v: any) => v.id);
      const priceByVar = new Map<string, number>();
      if (vIds.length > 0) {
        const { data: joins } = await supabase
          .from("product_variant_money_amount")
          .select("variant_id, money_amount_id")
          .in("variant_id", vIds.slice(0, 800))
          .is("deleted_at", null);
        const maIds = Array.from(
          new Set((joins || []).map((j: any) => j.money_amount_id).filter(Boolean))
        );
        if (maIds.length > 0) {
          const { data: mas } = await supabase
            .from("money_amount")
            .select("id, amount, currency_code")
            .in("id", maIds.slice(0, 800))
            .is("deleted_at", null);
          const maMap = new Map((mas || []).map((m: any) => [m.id, m]));
          for (const j of joins || []) {
            const ma: any = maMap.get(j.money_amount_id);
            if (!ma) continue;
            if (String(ma.currency_code).toLowerCase() === "gbp" || !priceByVar.has(j.variant_id)) {
              priceByVar.set(j.variant_id, Number(ma.amount || 0));
            }
          }
        }
      }

      const prodVars = new Map<string, { price: number; stock: number }>();
      for (const v of varRes.data || []) {
        const cur = prodVars.get(v.product_id) || { price: 0, stock: 0 };
        cur.stock += Number(v.inventory_quantity || 0);
        const vp = priceByVar.get(v.id) || 0;
        if (vp > 0 && cur.price === 0) cur.price = vp;
        prodVars.set(v.product_id, cur);
      }

      const prodCats = new Map<string, Array<{ id: string; name: string }>>();
      const aisleCounts = new Map<string, number>();
      for (const l of linkRes.data || []) {
        const c = catMap.get(l.product_category_id);
        if (!c) continue;
        const arr = prodCats.get(l.product_id) || [];
        arr.push({ id: c.id, name: c.name });
        prodCats.set(l.product_id, arr);
        aisleCounts.set(c.id, (aisleCounts.get(c.id) || 0) + 1);
      }

      setAisles(
        catList.map((c) => ({
          ...c,
          count: aisleCounts.get(c.id) || 0,
        }))
      );

      setProducts(
        (pRes.data || []).map((p: any) => {
          const pv = prodVars.get(p.id) || { price: 0, stock: 0 };
          return {
            id: p.id,
            title: p.title,
            subtitle: p.subtitle,
            status: p.status,
            thumbnail: p.thumbnail,
            store_id: p.store_id,
            store_name: p.store_id ? stMap.get(p.store_id) || "UK Shop" : "Unassigned",
            origin_country: p.origin_country,
            metadata: p.metadata && typeof p.metadata === "object" ? p.metadata : {},
            price_pence: pv.price,
            total_stock: pv.stock,
            categories: prodCats.get(p.id) || [],
            has_sales_channel: scSet.has(p.id),
            created_at: p.created_at,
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

  const togglePublish = async (p: HqProductRecord) => {
    const next = p.status === "published" ? "draft" : "published";
    const { error } = await supabase
      .from("product")
      .update({ status: next, updated_at: new Date().toISOString() })
      .eq("id", p.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (next === "published") {
      await ensureChannelBinding(p.id, p.store_id);
    }
    toast.success(`"${p.title}" set to ${next}.`);
    await load();
  };

  const handleCreateAisle = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newAisleName.trim();
    if (!name) return;
    setCreatingAisle(true);
    try {
      const handle = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const now = new Date().toISOString();
      const { error } = await supabase.from("product_category").insert({
        id: generateMedusaId("pcat"),
        name,
        handle: `${handle}-${Math.random().toString(36).slice(2, 5)}`,
        is_active: true,
        is_internal: false,
        rank: aisles.length,
        created_at: now,
        updated_at: now,
      });
      if (error) throw error;
      toast.success(`Created Rayvvin UK aisle "${name}".`);
      setNewAisleName("");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Could not create aisle");
    } finally {
      setCreatingAisle(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (aisleFilter !== "all" && !p.categories.some((c) => c.id === aisleFilter)) {
        return false;
      }
      if (q) {
        const hay = `${p.title} ${p.store_name || ""} ${safeStr(p.metadata?.brand)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, query, aisleFilter]);

  return (
    <div>
      <HqPageHeader
        eyebrow="UK PRODUCE CURATION"
        title="Catalogue Moderation & Rayvvin Aisles"
        subtitle="Audit GBP pricing, cold-chain flags, sales channel sync, and UK storefront aisles."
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

      <div className="mb-5 inline-flex rounded-xl border border-[#DEE6E2] bg-white p-1 dark:border-[#1B3732] dark:bg-[#0B201D]">
        <button
          onClick={() => setTab("products")}
          className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
            tab === "products"
              ? "bg-[#09322C] text-white dark:bg-[#2C7865]"
              : "text-[#566B65] dark:text-[#8FA8A0]"
          }`}
        >
          All Produce ({products.length})
        </button>
        <button
          onClick={() => setTab("aisles")}
          className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
            tab === "aisles"
              ? "bg-[#09322C] text-white dark:bg-[#2C7865]"
              : "text-[#566B65] dark:text-[#8FA8A0]"
          }`}
        >
          Rayvvin UK Aisles ({aisles.length})
        </button>
      </div>

      {tab === "products" ? (
        <>
          <HqCard className="mb-5 flex flex-col gap-3 p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8FA8A0]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search produce title, UK shop, or brand…"
                className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#2C7865] dark:border-[#1B3732] dark:bg-[#061311]"
              />
            </div>
            <select
              value={aisleFilter}
              onChange={(e) => setAisleFilter(e.target.value)}
              className="rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 text-xs font-bold dark:border-[#1B3732] dark:bg-[#061311]"
            >
              <option value="all">All Aisles</option>
              {aisles.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.count})
                </option>
              ))}
            </select>
          </HqCard>

          {/* Mobile Produce Moderation Cards */}
          <div className="space-y-3 md:hidden">
            {filteredProducts.slice(0, 80).map((p) => (
              <HqCard key={p.id} className="p-3.5">
                <div className="flex items-start gap-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] dark:border-[#1B3732]">
                    {p.thumbnail ? (
                      <img src={p.thumbnail} alt={p.title} className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="truncate text-sm font-bold">{p.title}</div>
                      <span className="shrink-0 text-sm font-extrabold">
                        {p.price_pence > 0 ? formatPence(p.price_pence) : "—"}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-[#2C7865] dark:text-[#52D1A6]">
                      {p.store_name}
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <HqBadge status={p.status} />
                        <span className="font-mono text-[11px] text-[#566B65]">
                          Qty {p.total_stock}
                        </span>
                      </div>
                      <button
                        onClick={() => togglePublish(p)}
                        className="rounded-lg border border-[#DEE6E2] px-3 py-1 text-xs font-bold dark:border-[#1B3732]"
                      >
                        {p.status === "published" ? "Unpublish" : "Publish"}
                      </button>
                    </div>
                  </div>
                </div>
              </HqCard>
            ))}
          </div>

          {/* Desktop Produce Table */}
          <HqCard className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#DEE6E2] bg-[#F5F7F6] text-[11px] uppercase tracking-wider text-[#566B65] dark:border-[#1B3732] dark:bg-[#061311]">
                  <tr>
                    <th className="px-5 py-3">Item</th>
                    <th className="px-5 py-3">UK Shop</th>
                    <th className="px-5 py-3">Aisle / Temp</th>
                    <th className="px-5 py-3">GBP Price</th>
                    <th className="px-5 py-3">Stock</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Moderate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DEE6E2] dark:divide-[#1B3732]">
                  {filteredProducts.slice(0, 120).map((p) => (
                    <tr key={p.id} className="hover:bg-[#F5F7F6]/60 dark:hover:bg-white/5">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#DEE6E2] bg-[#F5F7F6] dark:border-[#1B3732]">
                            {p.thumbnail ? (
                              <img
                                src={p.thumbnail}
                                alt={p.title}
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <div className="max-w-xs truncate font-bold">{p.title}</div>
                            {!p.has_sales_channel && (
                              <span className="text-[10px] font-bold text-[#D96B27]">
                                Missing UK Sales Channel
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-xs font-semibold text-[#2C7865] dark:text-[#52D1A6]">
                        {p.store_name}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {p.categories.slice(0, 1).map((c) => (
                            <span
                              key={c.id}
                              className="rounded bg-[#E7F4EF] px-2 py-0.5 text-[11px] font-semibold text-[#09322C] dark:bg-[#13352F] dark:text-[#9EE0C9]"
                            >
                              {c.name}
                            </span>
                          ))}
                          {safeStr(p.metadata?.storage_type) &&
                            safeStr(p.metadata?.storage_type) !== "ambient" && (
                              <HqBadge status={safeStr(p.metadata?.storage_type)} />
                            )}
                        </div>
                      </td>
                      <td className="px-5 py-3 font-extrabold">
                        {p.price_pence > 0 ? formatPence(p.price_pence) : "—"}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs">{p.total_stock}</td>
                      <td className="px-5 py-3">
                        <HqBadge status={p.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          onClick={() => togglePublish(p)}
                          className="rounded-lg border border-[#DEE6E2] px-3 py-1 text-xs font-bold hover:border-[#2C7865] dark:border-[#1B3732]"
                        >
                          {p.status === "published" ? "Unpublish" : "Publish"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </HqCard>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <HqCard className="p-5 lg:col-span-4">
            <h2 className="text-base font-bold">Add Rayvvin UK Aisle</h2>
            <p className="mt-1 text-xs text-[#566B65]">
              Storefront aisles organize UK African groceries across shops.
            </p>
            <form onSubmit={handleCreateAisle} className="mt-4 space-y-3">
              <input
                value={newAisleName}
                onChange={(e) => setNewAisleName(e.target.value)}
                placeholder="e.g. Chilled Leafy Greens"
                className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3.5 py-2.5 text-sm outline-none focus:border-[#2C7865] dark:border-[#1B3732] dark:bg-[#061311]"
              />
              <button
                type="submit"
                disabled={creatingAisle}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#09322C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#124A42]"
              >
                <Plus className="h-4 w-4" />
                {creatingAisle ? "Creating…" : "Create Aisle"}
              </button>
            </form>
          </HqCard>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8">
            {aisles.map((a) => (
              <HqCard key={a.id} className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E7F4EF] text-[#09322C] dark:bg-[#13352F] dark:text-[#52D1A6]">
                    <Tag className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold">{a.name}</div>
                    <div className="font-mono text-[11px] text-[#566B65]">/{a.handle}</div>
                  </div>
                </div>
                <span className="rounded-lg bg-[#F5F7F6] px-2.5 py-1 font-mono text-xs font-bold dark:bg-[#061311]">
                  {a.count} items
                </span>
              </HqCard>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
