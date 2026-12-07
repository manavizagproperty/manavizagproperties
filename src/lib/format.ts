// Client-safe formatting helpers.
import { AREA_UNIT_LABEL, AREA_UNIT_SHORT, PRICE_SUFFIX, type Purpose } from "./constants";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

const inr = new Intl.NumberFormat("en-IN");

/** ₹25,00,000 style grouping */
export function formatINR(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return `₹${inr.format(Math.round(n))}`;
}

function trimDecimals(n: number, digits = 2): string {
  return n.toFixed(digits).replace(/\.?0+$/, "");
}

/** Indian price words: ₹1.25 Cr, ₹85 L, ₹25,000 */
export function formatPrice(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "Price on request";
  if (n >= 10_000_000) return `₹${trimDecimals(n / 10_000_000)} Cr`;
  if (n >= 100_000) return `₹${trimDecimals(n / 100_000)} L`;
  return formatINR(n);
}

export function formatPriceWithSuffix(n: number, purpose: Purpose): string {
  return `${formatPrice(n)}${PRICE_SUFFIX[purpose]}`;
}

/** Compact label for map markers: ₹85L, ₹1.2Cr, ₹25K */
export function formatPriceShort(n: number): string {
  if (n >= 10_000_000) return `₹${trimDecimals(n / 10_000_000, 2)}Cr`;
  if (n >= 100_000) return `₹${trimDecimals(n / 100_000, 1)}L`;
  if (n >= 1_000) return `₹${trimDecimals(n / 1_000, 1)}K`;
  return `₹${n}`;
}

export function formatArea(sqft: number | null | undefined): string | null {
  if (!sqft) return null;
  return `${inr.format(Math.round(sqft))} sq.ft`;
}

export function formatPlotArea(value: number | null | undefined, unit: keyof typeof AREA_UNIT_LABEL | null | undefined): string | null {
  if (!value || !unit) return null;
  const v = Number.isInteger(value) ? inr.format(value) : trimDecimals(value, 2);
  return `${v} ${AREA_UNIT_LABEL[unit]}`;
}

type AreaUnit = keyof typeof AREA_UNIT_LABEL;

/**
 * Plots and land for sale are quoted per unit of plot area, the way sellers price them (e.g. ₹43,000 per sq. yard),
 * so they show that rate rather than a per-sq.ft figure. Buildings (anything with bedrooms or a built-up area) return null.
 */
export function plotRate(p: {
  purpose: Purpose;
  price: number;
  hasBedrooms: boolean;
  builtUpArea: number | null;
  plotArea: number | null;
  plotAreaUnit: AreaUnit | null;
}): { amount: number; unit: string; label: string } | null {
  if (p.purpose !== "sale" || p.hasBedrooms || p.builtUpArea || !p.plotArea || !p.plotAreaUnit) return null;
  const amount = Math.round(p.price / p.plotArea);
  const unit = AREA_UNIT_SHORT[p.plotAreaUnit];
  return { amount, unit, label: `${formatINR(amount)} / ${unit}` };
}

export function formatNumber(n: number | null | undefined): string {
  return n == null ? "—" : inr.format(n);
}

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d.length === 10 ? `${d}T00:00:00+05:30` : d) : d;
  return dateFmt.format(date);
}

export function formatDateTime(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return dateTimeFmt.format(typeof d === "string" ? new Date(d) : d);
}

export function timeAgo(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  const s = Math.round((Date.now() - date.getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr${h > 1 ? "s" : ""} ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days} day${days > 1 ? "s" : ""} ago`;
  return formatDate(date);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

/** Normalise an Indian mobile number to +91XXXXXXXXXX, or null when invalid. */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(digits)) return null;
  return `+91${digits}`;
}

export function displayPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const m = phone.match(/^\+91(\d{5})(\d{5})$/);
  return m ? `+91 ${m[1]} ${m[2]}` : phone;
}

export function maskPhone(phone: string): string {
  const m = phone.match(/^(\+91\d{2})\d{6}(\d{2})$/);
  return m ? `${m[1]}xxxxxx${m[2]}` : phone.replace(/\d(?=\d{2})/g, "x");
}

export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return email;
  return `${user.slice(0, 2)}${"*".repeat(Math.max(1, user.length - 2))}@${domain}`;
}

export function propertyHref(p: { slug: string; listingCode: string }): string {
  return `/property/${p.slug}-${p.listingCode.toLowerCase()}`;
}

export function pluralize(n: number, one: string, many = `${one}s`): string {
  return `${formatNumber(n)} ${n === 1 ? one : many}`;
}

export function whatsappLink(phone: string, text: string): string {
  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}
