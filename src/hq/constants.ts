export const UK_REGION_ID = "reg_01JMWCE1MTA2V95CGR8DNH709C";
export const DEFAULT_SALES_CHANNEL_ID = "sc_01JKTTMNQDSX3CY2T57GCZTCQM";
export const RAYVVIN_LOGO_URL = "/assets/img/rayvvin_pngs/rayvvin_logo.svg";

const gbpFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPence(minor: number | string | null | undefined): string {
  const num = Number(minor || 0) / 100;
  return gbpFormatter.format(Number.isFinite(num) ? num : 0);
}

export function formatPounds(major: number | string | null | undefined): string {
  const num = Number(major || 0);
  return gbpFormatter.format(Number.isFinite(num) ? num : 0);
}

export function formatUkDate(iso?: string | null, withTime = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function safeStr(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") {
    const t = v.trim();
    return t === "[object Object]" || t === "{}" ? "" : t;
  }
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "object") {
    const obj = v as Record<string, unknown>;
    for (const k of ["name", "label", "title", "value", "city"]) {
      if (typeof obj[k] === "string" && (obj[k] as string).trim()) {
        return (obj[k] as string).trim();
      }
    }
  }
  return "";
}

export function generateMedusaId(prefix: string): string {
  const chars = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  let out = `${prefix}_`;
  for (let i = 0; i < 26; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export const UK_DIASPORA_CITIES = [
  "London (Peckham / Southwark)",
  "London (Brixton / Lambeth)",
  "London (Barking & Dagenham)",
  "London (Thamesmead / Greenwich)",
  "London (Tottenham / Haringey)",
  "London (Hackney / Dalston)",
  "London (Croydon)",
  "Manchester",
  "Birmingham",
  "Leeds",
  "Liverpool",
  "Bristol",
  "Nottingham",
  "Sheffield",
  "Leicester",
  "Lincoln",
  "Glasgow",
  "Edinburgh",
  "Cardiff",
  "Coventry",
];

export const UK_SPECIALTY_LABELS: Record<string, string> = {
  african_groceries: "African & Nigerian Supermarket",
  fresh_produce: "Fresh Yams, Plantain & Greens",
  butcher_fish: "Halal Meats, Dried & Smoked Fish",
  swallow_grains: "Swallow Flours, Garri & Grains",
  spices_oils: "Palm Oil, Condiments & Spices",
  snacks_drinks: "Snacks, Bakery & Beverages",
  herbal_wellness: "Herbal Extracts & Wellness",
  beauty_hair: "Afro Haircare & Beauty",
  heritage_fashion: "Ankara, Aso-Oke & Fashion",
};
