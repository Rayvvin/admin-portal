import React, { useCallback, useEffect, useState } from "react";
import { Globe, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../supabase/SupabaseConfig";
import { formatPence, generateMedusaId, UK_REGION_ID } from "../constants";
import { HqBadge, HqCard, HqPageHeader } from "../components/HqPrimitives";
import { HqPromoRecord } from "../types";

export const PromotionsRegionsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [promos, setPromos] = useState<HqPromoRecord[]>([]);
  const [regions, setRegions] = useState<any[]>([]);
  const [code, setCode] = useState("");
  const [ruleType, setRuleType] = useState<"percentage" | "fixed">("percentage");
  const [value, setValue] = useState("10");
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, rRes, regRes, stRes] = await Promise.all([
        supabase
          .from("discount")
          .select("*")
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(120),
        supabase.from("discount_rule").select("*").limit(200),
        supabase.from("region").select("*").is("deleted_at", null),
        supabase.from("store").select("id, name"),
      ]);

      const ruleMap = new Map((rRes.data || []).map((r: any) => [r.id, r]));
      const stMap = new Map((stRes.data || []).map((s: any) => [s.id, s.name]));

      setRegions(regRes.data || []);
      setPromos(
        (dRes.data || []).map((d: any) => {
          const rule: any = ruleMap.get(d.rule_id);
          const sid = d.metadata?.store_id || null;
          return {
            id: d.id,
            rule_id: d.rule_id,
            code: d.code,
            is_disabled: d.is_disabled === true,
            rule_type: String(rule?.type || "percentage").toLowerCase(),
            value: Number(rule?.value || 0),
            description: rule?.description || "",
            store_id: sid,
            store_name: sid ? stMap.get(sid) || "UK Shop" : "All Rayvvin UK",
            usage_count: Number(d.usage_count || 0),
            usage_limit: d.usage_limit,
            ends_at: d.ends_at,
            created_at: d.created_at,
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

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, "");
    const numVal = parseFloat(value);
    if (cleanCode.length < 3 || !Number.isFinite(numVal) || numVal <= 0) {
      toast.error("Enter a valid promo code and positive discount value.");
      return;
    }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const ruleId = generateMedusaId("dru");
      const discId = generateMedusaId("disc");
      const storedVal = ruleType === "fixed" ? Math.round(numVal * 100) : Math.round(numVal);

      await supabase.from("discount_rule").insert({
        id: ruleId,
        type: ruleType,
        value: storedVal,
        allocation: "total",
        description: desc.trim() || `Rayvvin UK Campaign (${cleanCode})`,
        created_at: now,
        updated_at: now,
      });

      await supabase.from("discount").insert({
        id: discId,
        code: cleanCode,
        is_dynamic: false,
        rule_id: ruleId,
        is_disabled: false,
        starts_at: now,
        usage_count: 0,
        metadata: { currency: "gbp", scope: "platform_uk" },
        created_at: now,
        updated_at: now,
      });

      await supabase.from("discount_regions").insert({
        discount_id: discId,
        region_id: UK_REGION_ID,
      });

      toast.success(`Launched UK-wide promo ${cleanCode}!`);
      setCode("");
      setDesc("");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to create promo");
    } finally {
      setSaving(false);
    }
  };

  const togglePromo = async (p: HqPromoRecord) => {
    await supabase
      .from("discount")
      .update({ is_disabled: !p.is_disabled, updated_at: new Date().toISOString() })
      .eq("id", p.id);
    await load();
  };

  const deletePromo = async (p: HqPromoRecord) => {
    await supabase
      .from("discount")
      .update({ is_disabled: true, deleted_at: new Date().toISOString() })
      .eq("id", p.id);
    toast.success(`Removed ${p.code}.`);
    await load();
  };

  return (
    <div>
      <HqPageHeader
        eyebrow="GBP CAMPAIGNS & UK REGION"
        title="Promotions & Regional Tax"
        subtitle="Launch platform-wide £ GBP vouchers and audit Rayvvin's United Kingdom region configuration."
      />

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {regions.map((r) => (
          <HqCard key={r.id} accent="emerald" className="p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold">
                <Globe className="h-4 w-4 text-[#2C7865]" />
                {r.name}
              </div>
              <HqBadge status="active" label={(r.currency_code || "gbp").toUpperCase()} />
            </div>
            <div className="mt-3 font-mono text-xs text-[#566B65]">
              Tax Rate: {r.tax_rate ?? 0}% · ID: {r.id}
            </div>
          </HqCard>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <HqCard className="p-5 lg:col-span-4">
          <h2 className="text-base font-bold">Launch UK-Wide Promo Code</h2>
          <p className="mt-1 text-xs text-[#566B65]">
            Applies across all UK African produce shops on Rayvvin checkout.
          </p>
          <form onSubmit={handleCreatePromo} className="mt-4 space-y-3">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. RAYVVINUK10"
              className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3.5 py-2.5 font-mono text-sm font-bold dark:border-[#1B3732] dark:bg-[#061311]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={ruleType}
                onChange={(e) => setRuleType(e.target.value as any)}
                className="rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 text-xs font-bold dark:border-[#1B3732] dark:bg-[#061311]"
              >
                <option value="percentage">% Off</option>
                <option value="fixed">£ GBP Off</option>
              </select>
              <input
                type="number"
                step="0.01"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3 py-2 text-sm dark:border-[#1B3732] dark:bg-[#061311]"
              />
            </div>
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Campaign description"
              className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3.5 py-2 text-sm dark:border-[#1B3732] dark:bg-[#061311]"
            />
            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#09322C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#124A42]"
            >
              <Plus className="h-4 w-4" />
              {saving ? "Creating…" : "Launch UK Voucher"}
            </button>
          </form>
        </HqCard>

        <HqCard className="overflow-hidden lg:col-span-8">
          <div className="border-b border-[#DEE6E2] px-5 py-4 font-bold dark:border-[#1B3732]">
            Active &amp; Archived Promo Codes ({loading ? "…" : promos.length})
          </div>
          <div className="divide-y divide-[#DEE6E2] dark:divide-[#1B3732]">
            {promos.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[#E7F4EF] px-2.5 py-0.5 font-mono text-xs font-extrabold text-[#09322C] dark:bg-[#13352F] dark:text-[#9EE0C9]">
                      {p.code}
                    </span>
                    <span className="text-sm font-extrabold">
                      {p.rule_type === "fixed" ? `${formatPence(p.value)} off` : `${p.value}% off`}
                    </span>
                    <span className="text-xs text-[#566B65]">· {p.store_name}</span>
                  </div>
                  <div className="mt-1 text-xs text-[#566B65]">
                    {p.description || "UK Voucher"} · Used {p.usage_count} time(s)
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => togglePromo(p)}
                    className="rounded-lg border border-[#DEE6E2] px-2.5 py-1 text-xs font-bold dark:border-[#1B3732]"
                  >
                    {p.is_disabled ? "Enable" : "Pause"}
                  </button>
                  <button
                    onClick={() => deletePromo(p)}
                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </HqCard>
      </div>
    </div>
  );
};
