import React, { useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldAlert, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../supabase/SupabaseConfig";
import { useSuperAdmin } from "../context/SuperAdminContext";
import { tryHqMedusaLogin } from "../services/hqApi";
import { RAYVVIN_LOGO_URL } from "../constants";

export const HqAuthPage: React.FC = () => {
  const { identity, accessDenied, refreshIdentity, signOut } = useSuperAdmin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      toast.error("Enter your Rayvvin HQ superadmin email and password.");
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) throw error;
      await tryHqMedusaLogin(cleanEmail, password);
      await refreshIdentity();
    } catch (err: any) {
      toast.error(err?.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#051B18] lg:grid-cols-12">
      {/* Left Executive Architectural Panel */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#051B18] via-[#09322C] to-[#0D463D] p-8 text-white lg:col-span-6 lg:p-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#52D1A6]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-[#D96B27]/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <img
            src={RAYVVIN_LOGO_URL}
            alt="Rayvvin"
            className="h-7 w-auto brightness-0 invert"
          />
          <span className="rounded-md border border-[#52D1A6]/30 bg-[#52D1A6]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#52D1A6]">
            HQ CONTROL PLANE
          </span>
        </div>

        <div className="relative my-14 max-w-lg">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[11px] text-[#9EE0C9]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#52D1A6]" />
            United Kingdom · £ GBP Operations
          </div>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Govern Britain&apos;s African produce marketplace from one deck.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#B4CEC6]">
            Verify UK African grocers, clear GBP Faster Payments settlements, monitor chilled
            nationwide dispatches, curate storefront aisles, and audit marketplace health in real time.
          </p>

          <div className="mt-8 grid grid-cols-3 gap-3 border-t border-white/10 pt-6">
            <div>
              <div className="font-mono text-xs text-[#7FA69B]">SETTLEMENT RAIL</div>
              <div className="mt-1 text-sm font-bold text-white">UK Faster Payments</div>
            </div>
            <div>
              <div className="font-mono text-xs text-[#7FA69B]">CURRENCY</div>
              <div className="mt-1 text-sm font-bold text-white">£ GBP Primary</div>
            </div>
            <div>
              <div className="font-mono text-xs text-[#7FA69B]">ACCESS</div>
              <div className="mt-1 text-sm font-bold text-[#52D1A6]">Role-Gated HQ</div>
            </div>
          </div>
        </div>

        <div className="relative text-xs text-[#7FA69B]">
          Rayvvin UK Operations · Strictly restricted to authorised HQ administrators.
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex items-center justify-center bg-[#F5F7F6] p-6 dark:bg-[#061311] lg:col-span-6 lg:p-12">
        <div className="w-full max-w-md rounded-2xl border border-[#DEE6E2] bg-white p-8 shadow-sm dark:border-[#1B3732] dark:bg-[#0B201D]">
          {accessDenied && identity ? (
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-extrabold text-[#09322C] dark:text-white">
                Superadmin Clearance Required
              </h2>
              <p className="mt-2 text-sm text-[#566B65] dark:text-[#8FA8A0]">
                Signed in as <span className="font-semibold">{identity.email}</span> (role:{" "}
                <span className="font-mono uppercase">{identity.role}</span>). Rayvvin enforces
                strict scope separation: UK Merchant accounts cannot access the HQ Control Plane.
              </p>
              <div className="mt-6 flex flex-col gap-2.5">
                <a
                  href="https://vendor.rayvvin.com"
                  className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] px-4 py-2.5 text-center text-sm font-bold text-[#09322C] transition hover:border-[#2C7865] dark:border-[#1B3732] dark:bg-[#061311] dark:text-white"
                >
                  Go to UK Merchant Studio
                </a>
                <button
                  onClick={signOut}
                  className="w-full rounded-xl bg-[#09322C] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#124A42]"
                >
                  Sign Out &amp; Switch to HQ Superadmin
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <div className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#2C7865] dark:text-[#52D1A6]">
                  SUPERADMIN AUTHENTICATION
                </div>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#09322C] dark:text-white">
                  Sign in to Rayvvin HQ
                </h2>
                <p className="mt-1 text-sm text-[#566B65] dark:text-[#8FA8A0]">
                  Enter your verified HQ administrator credentials.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#566B65] dark:text-[#8FA8A0]">
                    HQ Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8FA8A0]" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@rayvvin.com"
                      className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#2C7865] focus:bg-white dark:border-[#1B3732] dark:bg-[#061311] dark:text-white"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#566B65] dark:text-[#8FA8A0]">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#8FA8A0]" />
                    <input
                      type={showPass ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full rounded-xl border border-[#DEE6E2] bg-[#F5F7F6] py-2.5 pl-10 pr-10 text-sm outline-none focus:border-[#2C7865] focus:bg-white dark:border-[#1B3732] dark:bg-[#061311] dark:text-white"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((s) => !s)}
                      className="absolute right-3 top-2.5 p-1 text-[#8FA8A0] hover:text-[#09322C] dark:hover:text-white"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#09322C] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#124A42] disabled:opacity-60"
                >
                  <span>{busy ? "Verifying Clearance…" : "Enter Control Plane"}</span>
                  {!busy && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
