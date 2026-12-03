import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Landmark,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { hqRequest } from "../services/hqApi";
import { formatPounds, formatUkDate } from "../constants";
import {
  HqBadge,
  HqCard,
  HqInspectorDrawer,
  HqPageHeader,
} from "../components/HqPrimitives";
import { HqBankAccountSummary, HqPayoutRecord } from "../types";
import { useSuperAdmin } from "../context/SuperAdminContext";

export const PayoutsClearinghousePage: React.FC = () => {
  const { refreshBadges } = useSuperAdmin();
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"payouts" | "banks">("payouts");
  const [statusFilter, setStatusFilter] = useState("all");
  const [payouts, setPayouts] = useState<HqPayoutRecord[]>([]);
  const [banks, setBanks] = useState<HqBankAccountSummary[]>([]);
  const [selected, setSelected] = useState<HqPayoutRecord | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [processing, setProcessing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hqRequest<{
        payouts?: HqPayoutRecord[];
        bankAccounts?: HqBankAccountSummary[];
      }>("/admin/superadmin/overview");
      if (!res.ok) {
        toast.error(res.error || "Could not load UK payout clearinghouse.");
        return;
      }
      setPayouts(res.data?.payouts || []);
      setBanks(res.data?.bankAccounts || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSettle = async (decision: "paid" | "rejected") => {
    if (!selected) return;
    setProcessing(true);
    try {
      const res = await hqRequest(`/admin/superadmin/payouts/${selected.id}`, {
        method: "PATCH",
        body: { status: decision, note: adminNote },
      });
      if (!res.ok) throw new Error(res.error || "Failed to update payout.");
      toast.success(res.data?.message || "Payout updated.");
      setSelected(null);
      setAdminNote("");
      await load();
      await refreshBadges();
    } catch (err: any) {
      toast.error(err?.message || "Settlement action failed");
    } finally {
      setProcessing(false);
    }
  };

  const pendingTotal = useMemo(
    () =>
      payouts
        .filter((p) => ["pending", "processing"].includes(String(p.status).toLowerCase()))
        .reduce((s, p) => s + Number(p.amount || 0), 0),
    [payouts]
  );

  const settledTotal = useMemo(
    () =>
      payouts
        .filter((p) => ["paid", "completed"].includes(String(p.status).toLowerCase()))
        .reduce((s, p) => s + Number(p.amount || 0), 0),
    [payouts]
  );

  const visiblePayouts = useMemo(() => {
    if (statusFilter === "all") return payouts;
    return payouts.filter((p) => {
      const s = String(p.status || "").toLowerCase();
      if (statusFilter === "pending") return s === "pending" || s === "processing";
      return s === statusFilter;
    });
  }, [payouts, statusFilter]);

  return (
    <div>
      <HqPageHeader
        eyebrow="UK FASTER PAYMENTS TREASURY"
        title="GBP Payouts Clearinghouse"
        subtitle="Audit UK Sort Code remittances, mark Faster Payments settled, or reject & atomically refund merchant GBP wallets."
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

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <HqCard accent="saffron" className="p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#566B65]">
            Awaiting Faster Payments
          </div>
          <div className="mt-2 text-3xl font-extrabold">{formatPounds(pendingTotal)}</div>
        </HqCard>
        <HqCard accent="emerald" className="p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#566B65]">
            Total GBP Settled
          </div>
          <div className="mt-2 text-3xl font-extrabold">{formatPounds(settledTotal)}</div>
        </HqCard>
        <HqCard accent="pine" className="p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#566B65]">
            Verified UK Bank Accounts
          </div>
          <div className="mt-2 text-3xl font-extrabold">{banks.length}</div>
        </HqCard>
      </div>

      {/* Mode Tabs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#DEE6E2] bg-white p-1 dark:border-[#1B3732] dark:bg-[#0B201D]">
          <button
            onClick={() => setTab("payouts")}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
              tab === "payouts"
                ? "bg-[#09322C] text-white dark:bg-[#2C7865]"
                : "text-[#566B65] dark:text-[#8FA8A0]"
            }`}
          >
            Withdrawal Requests ({payouts.length})
          </button>
          <button
            onClick={() => setTab("banks")}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold ${
              tab === "banks"
                ? "bg-[#09322C] text-white dark:bg-[#2C7865]"
                : "text-[#566B65] dark:text-[#8FA8A0]"
            }`}
          >
            Linked UK Banks ({banks.length})
          </button>
        </div>

        {tab === "payouts" && (
          <div className="flex gap-1.5">
            {["all", "pending", "paid", "rejected"].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize ${
                  statusFilter === st
                    ? "bg-[#09322C] text-white dark:bg-[#2C7865]"
                    : "border border-[#DEE6E2] text-[#566B65] dark:border-[#1B3732] dark:text-[#8FA8A0]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {tab === "payouts" ? (
        <>
          {/* Mobile Stacked Payout Cards */}
          <div className="space-y-3 md:hidden">
            {visiblePayouts.length === 0 ? (
              <HqCard className="p-8 text-center text-xs text-[#566B65]">
                No GBP payout records in this view.
              </HqCard>
            ) : (
              visiblePayouts.map((p) => {
                const snap = p.bank_account_snapshot || {};
                return (
                  <HqCard key={p.id} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold">
                          {p.store_name || "UK Shop"}
                        </div>
                        <div className="font-mono text-[11px] text-[#566B65]">{p.reference}</div>
                      </div>
                      <HqBadge status={p.status} />
                    </div>
                    <div className="mt-3 flex items-baseline justify-between rounded-xl bg-[#F5F7F6] px-3 py-2 dark:bg-[#061311]">
                      <div className="text-xs text-[#566B65]">
                        {snap.bank_name || "UK Bank"} ·{" "}
                        <span className="font-mono">{snap.sort_code || "—"}</span>
                      </div>
                      <div className="text-base font-extrabold">{formatPounds(p.amount)}</div>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-[11px] text-[#566B65]">
                        {formatUkDate(p.created_at)}
                      </span>
                      <button
                        onClick={() => {
                          setSelected(p);
                          setAdminNote(p.note || "");
                        }}
                        className="rounded-lg bg-[#09322C] px-3.5 py-1.5 text-xs font-bold text-white dark:bg-[#2C7865]"
                      >
                        Inspect &amp; Settle
                      </button>
                    </div>
                  </HqCard>
                );
              })
            )}
          </div>

          {/* Desktop Payouts Table */}
          <HqCard className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#DEE6E2] bg-[#F5F7F6] text-[11px] uppercase tracking-wider text-[#566B65] dark:border-[#1B3732] dark:bg-[#061311]">
                  <tr>
                    <th className="px-5 py-3">Reference</th>
                    <th className="px-5 py-3">UK Shop / Merchant</th>
                    <th className="px-5 py-3">Destination UK Bank</th>
                    <th className="px-5 py-3">Amount (£)</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DEE6E2] dark:divide-[#1B3732]">
                  {visiblePayouts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-xs text-[#566B65]">
                        No GBP payout records in this view.
                      </td>
                    </tr>
                  ) : (
                    visiblePayouts.map((p) => {
                      const snap = p.bank_account_snapshot || {};
                      return (
                        <tr
                          key={p.id}
                          className="hover:bg-[#F5F7F6]/70 dark:hover:bg-white/5"
                        >
                          <td className="px-5 py-3.5 font-mono text-xs font-bold">{p.reference}</td>
                          <td className="px-5 py-3.5">
                            <div className="font-bold">{p.store_name || "UK Shop"}</div>
                            <div className="text-xs text-[#566B65]">{p.merchant_email}</div>
                          </td>
                          <td className="px-5 py-3.5 text-xs">
                            <div className="font-semibold">{snap.bank_name || "UK Bank"}</div>
                            <div className="font-mono text-[#566B65]">
                              {snap.sort_code || "—"} · ••••
                              {String(snap.account_number || "").slice(-4)}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 font-extrabold">
                            {formatPounds(p.amount)}
                          </td>
                          <td className="px-5 py-3.5">
                            <HqBadge status={p.status} />
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#566B65]">
                            {formatUkDate(p.created_at)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              onClick={() => {
                                setSelected(p);
                                setAdminNote(p.note || "");
                              }}
                              className="rounded-lg border border-[#DEE6E2] px-3 py-1.5 text-xs font-bold hover:border-[#2C7865] dark:border-[#1B3732]"
                            >
                              Inspect
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </HqCard>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {banks.map((b) => (
            <HqCard key={b.id} className="p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E7F4EF] text-[#09322C] dark:bg-[#13352F] dark:text-[#52D1A6]">
                    <Landmark className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-extrabold">{b.bank_name}</div>
                    <div className="text-xs text-[#566B65]">{b.store_name || b.merchant_email}</div>
                  </div>
                </div>
                <HqBadge status="verified" label="OTP Verified" />
              </div>
              <div className="mt-4 space-y-1 rounded-xl bg-[#F5F7F6] p-3 font-mono text-xs dark:bg-[#061311]">
                <div>Holder: {b.account_name}</div>
                <div>
                  Sort: {b.sort_code} · Acct: •••• {b.account_last4}
                </div>
              </div>
            </HqCard>
          ))}
        </div>
      )}

      {/* Remittance & Settlement Action Drawer */}
      <HqInspectorDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Remittance ${selected?.reference || ""}`}
        subtitle={`Requested ${formatUkDate(selected?.created_at, true)}`}
      >
        {selected && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#09322C] p-5 text-white">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-widest text-[#9EE0C9]">
                  UK FASTER PAYMENTS AMOUNT
                </span>
                <HqBadge status={selected.status} />
              </div>
              <div className="mt-2 text-3xl font-extrabold">
                {formatPounds(selected.amount)}
              </div>
              <div className="mt-1 text-xs text-[#B4CEC6]">
                {selected.store_name} · {selected.merchant_email}
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-[#DEE6E2] p-4 text-sm dark:border-[#1B3732]">
              <div className="flex items-center gap-2 font-bold">
                <ShieldCheck className="h-4 w-4 text-[#2C7865]" />
                Destination UK Bank Details
              </div>
              <div className="grid grid-cols-2 gap-y-2 pt-2 text-xs">
                <span className="text-[#566B65]">Bank</span>
                <span className="text-right font-bold">
                  {selected.bank_account_snapshot?.bank_name || "—"}
                </span>
                <span className="text-[#566B65]">Account Holder</span>
                <span className="text-right font-bold">
                  {selected.bank_account_snapshot?.account_name || "—"}
                </span>
                <span className="text-[#566B65]">UK Sort Code</span>
                <span className="text-right font-mono font-bold">
                  {selected.bank_account_snapshot?.sort_code || "—"}
                </span>
                <span className="text-[#566B65]">8-Digit Account No</span>
                <span className="text-right font-mono font-bold">
                  {selected.bank_account_snapshot?.account_number || "—"}
                </span>
                {selected.bank_account_snapshot?.iban && (
                  <>
                    <span className="text-[#566B65]">GB IBAN</span>
                    <span className="text-right font-mono font-bold">
                      {selected.bank_account_snapshot.iban}
                    </span>
                  </>
                )}
              </div>
            </div>

            {["pending", "processing"].includes(String(selected.status).toLowerCase()) ? (
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-[#566B65]">
                    HQ Remittance / Rejection Note
                  </label>
                  <textarea
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="e.g. Sent via Barclays Faster Payments FPS Ref 994821…"
                    className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] p-3 text-sm dark:border-[#1B3732] dark:bg-[#061311]"
                  />
                </div>
                <button
                  disabled={processing}
                  onClick={() => handleSettle("paid")}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2C7865] px-4 py-3 text-sm font-bold text-white hover:bg-[#1E6B5A] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {processing ? "Processing…" : "Mark Paid via UK Faster Payments"}
                </button>
                <button
                  disabled={processing}
                  onClick={() => handleSettle("rejected")}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reject &amp; Refund £{Number(selected.amount).toFixed(2)} to Wallet
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl bg-[#F5F7F6] p-4 text-xs text-[#566B65] dark:bg-[#061311]">
                {selected.status === "paid" ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 text-rose-600" />
                )}
                <span>
                  Finalized as <strong className="uppercase">{selected.status}</strong> on{" "}
                  {formatUkDate(selected.processed_at || selected.created_at, true)}.
                </span>
              </div>
            )}
          </div>
        )}
      </HqInspectorDrawer>
    </div>
  );
};
