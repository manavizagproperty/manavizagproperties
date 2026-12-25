import "server-only";
import { VIZAG_BOUNDS } from "@/lib/constants";

/* Small TTL cache shared by geocoding and nearby-place lookups. */
const cache = new Map<string, { at: number; value: unknown }>();
function cached<T>(key: string, ttlMs: number): T | undefined {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  return undefined;
}
function store(key: string, value: unknown) {
  if (cache.size > 2000) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), value });
}

/** Nominatim's usage policy allows at most 1 request/second — serialise calls. */
let chain: Promise<unknown> = Promise.resolve();
let last = 0;
function throttled<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = Math.max(0, last + 1100 - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    return fn();
  });
  chain = run.catch(() => {});
  return run;
}

export interface GeocodeResult {
  label: string;
  lat: number;
  lng: number;
}

/** Address search restricted to the Visakhapatnam region (Nominatim-compatible API). */
export async function geocode(q: string): Promise<GeocodeResult[]> {
  const key = `geo:${q.toLowerCase()}`;
  const hit = cached<GeocodeResult[]>(key, 24 * 3600_000);
  if (hit) return hit;
  const base = (process.env.GEOCODER_BASE_URL || "https://nominatim.openstreetmap.org").replace(/\/$/, "");
  const [[south, west], [north, east]] = VIZAG_BOUNDS;
  const u = new URL(`${base}/search`);
  u.searchParams.set("q", /vizag|visakhapatnam/i.test(q) ? q : `${q}, Visakhapatnam`);
  u.searchParams.set("format", "jsonv2");
  u.searchParams.set("limit", "6");
  u.searchParams.set("countrycodes", "in");
  u.searchParams.set("viewbox", `${west},${north},${east},${south}`);
  u.searchParams.set("bounded", "1");
  if (process.env.GEOCODER_API_KEY) u.searchParams.set("key", process.env.GEOCODER_API_KEY);
  const res = await throttled(() =>
    fetch(u, {
      headers: { "User-Agent": process.env.GEOCODER_USER_AGENT || "ManaVizagProperties/1.0", "Accept-Language": "en" },
      signal: AbortSignal.timeout(8000),
    }),
  );
  if (!res.ok) throw new Error(`Geocoder responded ${res.status}`);
  const rows = (await res.json()) as { display_name: string; lat: string; lon: string }[];
  const results = rows.map((r) => ({
    label: r.display_name.replace(/, (Andhra Pradesh|India|\d{6})/g, "").slice(0, 140),
    lat: Number(r.lat),
    lng: Number(r.lon),
  }));
  store(key, results);
  return results;
}
