import React, { useCallback, useEffect, useState } from "react";
import { Activity, Mail, RefreshCw, Server, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getHqMedusaUrl, hqRequest, setHqMedusaUrl } from "../services/hqApi";
import { formatUkDate } from "../constants";
import { HqBadge, HqCard, HqPageHeader } from "../components/HqPrimitives";
import { HqInquiryRecord } from "../types";
import { useSuperAdmin } from "../context/SuperAdminContext";

export const InquiriesDiagnosticsPage: React.FC = () => {
  const { refreshBadges } = useSuperAdmin();
  const [loading, setLoading] = useState(true);
  const [inquiries, setInquiries] = useState<HqInquiryRecord[]>([]);
  const [health, setHealth] = useState<any>(null);
  const [apiUrl, setApiUrl] = useState(getHqMedusaUrl());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, hlRes] = await Promise.all([
        hqRequest<{ inquiries?: HqInquiryRecord[] }>("/admin/superadmin/overview"),
        hqRequest("/admin/superadmin/health"),
      ]);
      setInquiries(ovRes.data?.inquiries || []);
      setHealth(hlRes.ok ? hlRes.data : { error: hlRes.error });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveEndpoint = (e: React.FormEvent) => {
    e.preventDefault();
    setHqMedusaUrl(apiUrl);
    toast.success("Medusa HQ API URL updated.");
    load();
  };

  const clearInquiry = async (id: string) => {
    const res = await hqRequest(`/admin/superadmin/inquiries/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error(res.error || "Failed to archive inquiry");
      return;
    }
    toast.success("Partner inquiry cleared.");
    await load();
    await refreshBadges();
  };

  return (
    <div>
      <HqPageHeader
        eyebrow="PARTNER LEADS & INFRASTRUCTURE"
        title="Shop Inquiries & HQ Diagnostics"
        subtitle="Respond to inbound UK African grocer partnership leads and verify Medusa + Postgres + SMTP health."
        actions={
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DEE6E2] bg-white px-3.5 py-2 text-xs font-bold hover:border-[#2C7865] dark:border-[#1B3732] dark:bg-[#0B201D]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Re-Probe
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Partner Inquiries Inbox */}
        <HqCard className="overflow-hidden lg:col-span-7">
          <div className="border-b border-[#DEE6E2] px-5 py-4 font-bold dark:border-[#1B3732]">
            Inbound UK Grocer Inquiries ({inquiries.length})
          </div>
          <div className="divide-y divide-[#DEE6E2] dark:divide-[#1B3732]">
            {inquiries.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#566B65]">
                No pending shop partner inquiries right now.
              </div>
            ) : (
              inquiries.map((inq) => (
                <div key={inq.id} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-bold">
                        {inq.shop_name || inq.name}{" "}
                        <span className="text-xs font-normal text-[#566B65]">
                          · {inq.city || "United Kingdom"}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-[#566B65]">
                        {inq.name} · {inq.email} {inq.phone ? `· ${inq.phone}` : ""}
                      </div>
                    </div>
                    <span className="text-[11px] text-[#566B65]">
                      {formatUkDate(inq.created_at)}
                    </span>
                  </div>
                  {inq.message && (
                    <p className="mt-2.5 rounded-xl bg-[#F5F7F6] p-3 text-xs leading-relaxed dark:bg-[#061311]">
                      {inq.message}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-2">
                    <a
                      href={`mailto:${inq.email}?subject=Onboarding%20${encodeURIComponent(
                        inq.shop_name || "Your UK Shop"
                      )}%20on%20Rayvvin`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#09322C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#124A42]"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Reply via Email
                    </a>
                    <button
                      onClick={() => clearInquiry(inq.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DEE6E2] px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:border-[#1B3732]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Archive
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </HqCard>

        {/* System Health & Endpoint Config */}
        <div className="space-y-5 lg:col-span-5">
          <HqCard accent="emerald" className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                <Activity className="h-4 w-4 text-[#2C7865]" />
                Live Backend Telemetry
              </div>
              <HqBadge status={health?.dbOk ? "active" : "failed"} label={health?.dbOk ? "Healthy" : "Offline"} />
            </div>
            {health?.dbOk ? (
              <div className="space-y-2 rounded-xl bg-[#F5F7F6] p-4 font-mono text-xs dark:bg-[#061311]">
                <div className="flex justify-between">
                  <span className="text-[#566B65]">Region</span>
                  <span className="font-bold">{health.region}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#566B65]">Postgres Latency</span>
                  <span className="font-bold text-emerald-600">{health.dbLatencyMs} ms</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#566B65]">Gmail SMTP OTP</span>
                  <span className="font-bold">
                    {health.smtpConfigured ? "Configured" : "Not Set"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#566B65]">Supabase Service Role</span>
                  <span className="font-bold">
                    {health.supabaseServiceConfigured ? "Connected" : "Missing"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#566B65]">Uptime</span>
                  <span className="font-bold">{health.uptimeSeconds}s</span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                {health?.error || "Could not reach Medusa HQ backend."}
              </div>
            )}
          </HqCard>

          <HqCard className="p-5">
            <div className="mb-3 flex items-center gap-2 font-bold">
              <Server className="h-4 w-4 text-[#2C7865]" />
              Medusa API Endpoint
            </div>
            <form onSubmit={handleSaveEndpoint} className="space-y-3">
              <input
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="http://localhost:9000"
                className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-3.5 py-2.5 font-mono text-xs dark:border-[#1B3732] dark:bg-[#061311]"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-[#09322C] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#124A42]"
              >
                Save &amp; Re-Test Connection
              </button>
            </form>
          </HqCard>
        </div>
      </div>
    </div>
  );
};
