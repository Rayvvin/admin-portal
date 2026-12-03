import { supabase } from "../../supabase/SupabaseConfig";
import { AdminIdentity } from "../types";
import { DEFAULT_SALES_CHANNEL_ID, safeStr } from "../constants";

const STORAGE_MEDUSA_URL_KEY = "rayvvin_hq_medusa_url";
const STORAGE_MEDUSA_JWT_KEY = "rayvvin_hq_medusa_jwt";

export function getHqMedusaUrl(): string {
  const saved = localStorage.getItem(STORAGE_MEDUSA_URL_KEY)?.trim();
  if (saved) return saved.replace(/\/+$/, "");
  const envUrl = (import.meta as any).env?.VITE_MEDUSA_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  return "http://localhost:9000";
}

export function setHqMedusaUrl(url: string) {
  const clean = url.trim().replace(/\/+$/, "");
  if (!clean) localStorage.removeItem(STORAGE_MEDUSA_URL_KEY);
  else localStorage.setItem(STORAGE_MEDUSA_URL_KEY, clean);
}

export function clearHqJwt() {
  localStorage.removeItem(STORAGE_MEDUSA_JWT_KEY);
}

export async function hqRequest<T = any>(
  endpoint: string,
  options: { method?: string; body?: any; timeoutMs?: number } = {}
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const baseUrl = getHqMedusaUrl();
  const url = `${baseUrl}${endpoint.startsWith("/") ? endpoint : "/" + endpoint}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 10000);

  try {
    const { data: sess } = await supabase.auth.getSession();
    const sbToken = sess?.session?.access_token;
    const medusaJwt = localStorage.getItem(STORAGE_MEDUSA_JWT_KEY);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (medusaJwt) headers["Authorization"] = `Bearer ${medusaJwt}`;
    if (sbToken) headers["sb-access-token"] = sbToken;

    const res = await fetch(url, {
      method: options.method || "GET",
      headers,
      credentials: "include",
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: json,
        error: json?.message || json?.error || `HTTP ${res.status}`,
      };
    }
    return { ok: true, status: res.status, data: json };
  } catch (err: any) {
    clearTimeout(timer);
    return {
      ok: false,
      status: 0,
      data: null,
      error:
        err?.name === "AbortError"
          ? "Rayvvin API timed out"
          : err?.message || "Cannot reach Rayvvin Medusa API",
    };
  }
}

export async function tryHqMedusaLogin(email: string, password: string) {
  try {
    const res = await hqRequest<{ access_token?: string }>("/admin/auth/token", {
      method: "POST",
      body: { email, password },
      timeoutMs: 6000,
    });
    if (res.ok && res.data?.access_token) {
      localStorage.setItem(STORAGE_MEDUSA_JWT_KEY, res.data.access_token);
    }
  } catch (_) {}
}

export async function resolveSuperAdminIdentity(authUser: {
  id: string;
  email?: string | null;
  user_metadata?: any;
}): Promise<AdminIdentity> {
  const email = (authUser.email || "").trim().toLowerCase();
  const { data: userRow } = email
    ? await supabase
        .from("user")
        .select("*")
        .ilike("email", email)
        .is("deleted_at", null)
        .maybeSingle()
    : { data: null };

  const meta =
    userRow?.metadata && typeof userRow.metadata === "object" ? userRow.metadata : {};
  const role = String(userRow?.role || "member").toLowerCase();
  const isSuperAdmin =
    role === "admin" &&
    meta.account_scope !== "vendor" &&
    !userRow?.store_id;

  const firstName =
    safeStr(userRow?.first_name) ||
    safeStr(authUser.user_metadata?.first_name) ||
    (email ? email.split("@")[0] : "Admin");
  const lastName = safeStr(userRow?.last_name) || safeStr(authUser.user_metadata?.last_name);
  const fullName = `${firstName} ${lastName}`.trim() || email || "Rayvvin Superadmin";

  return {
    authUserId: authUser.id,
    medusaUserId: userRow?.id || null,
    email,
    fullName,
    firstName,
    role,
    isSuperAdmin,
  };
}

export async function ensureChannelBinding(productId: string, storeId?: string | null) {
  await supabase.from("product_sales_channel").upsert(
    { product_id: productId, sales_channel_id: DEFAULT_SALES_CHANNEL_ID },
    { onConflict: "product_id,sales_channel_id", ignoreDuplicates: true }
  );
  if (storeId) {
    await supabase
      .from("store")
      .update({ default_sales_channel_id: DEFAULT_SALES_CHANNEL_ID })
      .eq("id", storeId)
      .is("default_sales_channel_id", null);
  }
}
