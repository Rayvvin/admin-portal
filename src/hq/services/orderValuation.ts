import { supabase } from "../../supabase/SupabaseConfig";
import { HqOrderRecord } from "../types";

export interface PaymentSummaryRow {
  id: string;
  order_id?: string | null;
  cart_id?: string | null;
  provider_id?: string | null;
  amount?: number | null;
  currency_code?: string | null;
  data?: Record<string, any> | null;
  captured_at?: string | null;
}

const USD_TO_GBP_FALLBACK = 1.3; // Matches PayHelp order_simulator.py GBP->USD rate

/**
 * Resolves authoritative GBP pence totals, item counts, and crypto/PayHelp/Stripe
 * payment rail metadata for every order — including:
 *   1. Standard Medusa orders (line_item.order_id + public.payment)
 *   2. CoinPayments crypto orders (public.payment provider_id='coinpayments')
 *   3. PayHelp on-chain orders (order.metadata.amount_gbp / amount_usd / tx_hash / cart_id)
 */
export async function fetchEnrichedHqOrders(limit = 300): Promise<{
  orders: HqOrderRecord[];
  stores: Array<{ id: string; name: string }>;
  paymentsByOrder: Map<string, PaymentSummaryRow>;
}> {
  const [ordRes, stRes, liRes, payRes, addrRes] = await Promise.all([
    supabase
      .from("order")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase.from("store").select("id, name").order("name"),
    supabase
      .from("line_item")
      .select("order_id, cart_id, unit_price, quantity")
      .limit(4000),
    supabase
      .from("payment")
      .select("id, order_id, cart_id, provider_id, amount, currency_code, data, captured_at")
      .order("created_at", { ascending: false })
      .limit(1500),
    supabase.from("address").select("id, city, postal_code").limit(1500),
  ]);

  const stList = (stRes.data || []) as Array<{ id: string; name: string }>;
  const stMap = new Map(stList.map((s) => [s.id, s.name]));
  const addrMap = new Map((addrRes.data || []).map((a: any) => [a.id, a]));

  const sumsByOrder = new Map<string, { pence: number; qty: number }>();
  const sumsByCart = new Map<string, { pence: number; qty: number }>();

  for (const li of liRes.data || []) {
    const amt = Number(li.unit_price || 0) * Number(li.quantity || 1);
    const qty = Number(li.quantity || 1);
    if (li.order_id) {
      const k = String(li.order_id);
      const prev = sumsByOrder.get(k) || { pence: 0, qty: 0 };
      prev.pence += amt;
      prev.qty += qty;
      sumsByOrder.set(k, prev);
    }
    if (li.cart_id) {
      const ck = String(li.cart_id);
      const prev = sumsByCart.get(ck) || { pence: 0, qty: 0 };
      prev.pence += amt;
      prev.qty += qty;
      sumsByCart.set(ck, prev);
    }
  }

  const payByOrder = new Map<string, PaymentSummaryRow>();
  const payByCart = new Map<string, PaymentSummaryRow>();
  for (const p of (payRes.data || []) as PaymentSummaryRow[]) {
    if (p.order_id && !payByOrder.has(p.order_id)) payByOrder.set(p.order_id, p);
    if (p.cart_id && !payByCart.has(p.cart_id)) payByCart.set(p.cart_id, p);
  }

  const orders: HqOrderRecord[] = (ordRes.data || []).map((o: any) => {
    const meta = o.metadata && typeof o.metadata === "object" ? o.metadata : {};
    const effectiveCartId = String(o.cart_id || meta.cart_id || "").trim();

    const liOrder = sumsByOrder.get(o.id);
    const liCart = effectiveCartId ? sumsByCart.get(effectiveCartId) : undefined;
    const pay =
      payByOrder.get(o.id) || (effectiveCartId ? payByCart.get(effectiveCartId) : undefined);

    if (pay) {
      payByOrder.set(o.id, pay);
    }

    // Authoritative GBP pence resolution (never wrongly £0.00 for PayHelp or Crypto orders)
    let totalPence = 0;
    if (pay && Number(pay.amount || 0) > 0) {
      totalPence = Math.round(Number(pay.amount));
    } else if (liOrder && liOrder.pence > 0) {
      totalPence = Math.round(liOrder.pence);
    } else if (liCart && liCart.pence > 0) {
      totalPence = Math.round(liCart.pence);
    } else if (meta.amount_gbp != null && Number(meta.amount_gbp) > 0) {
      totalPence = Math.round(Number(meta.amount_gbp) * 100);
    } else if (meta.total_pence != null && Number(meta.total_pence) > 0) {
      totalPence = Math.round(Number(meta.total_pence));
    } else if (meta.amount_usd != null && Number(meta.amount_usd) > 0) {
      totalPence = Math.round((Number(meta.amount_usd) / USD_TO_GBP_FALLBACK) * 100);
    }

    const itemsCount =
      (liOrder && liOrder.qty > 0 ? liOrder.qty : 0) ||
      (liCart && liCart.qty > 0 ? liCart.qty : 0) ||
      (totalPence > 0 ? 1 : 0);

    const isPayHelp =
      String(meta.simulation_source || "").toLowerCase() === "payhelp" ||
      String(o.id || "").startsWith("order_sim_");

    const rawProvider = String(pay?.provider_id || "").toLowerCase();
    const paymentProvider = rawProvider
      ? rawProvider
      : isPayHelp
      ? "payhelp"
      : meta.tx_hash
      ? "coinpayments"
      : meta.delivery_mode
      ? "uk_checkout"
      : "manual";

    const txHash =
      meta.tx_hash ||
      pay?.data?.tx_hash ||
      pay?.data?.txn_id ||
      pay?.data?.cp_invoice_id ||
      null;

    const depositAddress =
      meta.deposit_address ||
      pay?.data?.payment_details?.payAddress ||
      pay?.data?.payment_details?.address ||
      null;

    const invoiceUrl = pay?.data?.invoice_url || meta.invoice_url || null;
    const amountUsd =
      meta.amount_usd != null && Number(meta.amount_usd) > 0
        ? Number(meta.amount_usd)
        : null;

    const a: any = o.shipping_address_id ? addrMap.get(o.shipping_address_id) : null;

    return {
      ...o,
      metadata: meta,
      store_name: o.store_id
        ? stMap.get(o.store_id) || "UK Shop"
        : isPayHelp
        ? "Rayvvin UK (PayHelp Crypto)"
        : "Rayvvin UK",
      total_pence: totalPence,
      items_count: itemsCount,
      shipping_city: a?.city || "",
      shipping_postcode: a?.postal_code || "",
      payment_provider: paymentProvider,
      tx_hash: txHash ? String(txHash) : null,
      deposit_address: depositAddress ? String(depositAddress) : null,
      invoice_url: invoiceUrl ? String(invoiceUrl) : null,
      amount_usd: amountUsd,
      is_crypto:
        paymentProvider === "coinpayments" ||
        paymentProvider === "coinbase" ||
        paymentProvider === "payhelp" ||
        Boolean(txHash),
    };
  });

  return { orders, stores: stList, paymentsByOrder: payByOrder };
}

export function formatPaymentRailLabel(provider?: string): string {
  switch (String(provider || "").toLowerCase()) {
    case "coinpayments":
      return "CoinPayments Crypto";
    case "coinbase":
      return "Coinbase Crypto";
    case "payhelp":
      return "PayHelp On-Chain";
    case "stripe":
      return "Stripe UK Card";
    case "uk_checkout":
      return "UK Direct Checkout";
    default:
      return "Manual / Standard";
  }
}
