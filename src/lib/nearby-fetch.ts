// Nearby places from OpenStreetMap (Overpass API). Free of "server-only" so scripts can use it too.

export interface NearbyPlace {
  id: string;
  name: string;
  group: "education" | "health" | "shopping" | "transport" | "landmark";
  kind: string;
  lat: number;
  lng: number;
  distanceKm: number;
}

const USER_AGENT = process.env.GEOCODER_USER_AGENT || "ManaVizagProperties/1.0";

/** Public Overpass servers are often busy or down — several are tried. Override with OVERPASS_URL (comma-separated). */
export const NEARBY_ENDPOINTS = (
  process.env.OVERPASS_URL ||
  "https://overpass-api.de/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter,https://overpass.private.coffee/api/interpreter,https://overpass.kumi.systems/api/interpreter"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

/** Cache key: a ~100 m grid cell, so neighbouring listings share one lookup. */
export const nearbyKey = (lat: number, lng: number) => `${lat.toFixed(3)},${lng.toFixed(3)}`;

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Re-measure stored places from a property's exact position and keep the closest few per group. */
export function withDistances(places: NearbyPlace[], lat: number, lng: number): NearbyPlace[] {
  const out = places.map((p) => ({ ...p, distanceKm: haversineKm(lat, lng, p.lat, p.lng) })).sort((a, b) => a.distanceKm - b.distanceKm);
  const per: Record<string, number> = {};
  return out.filter((p) => (per[p.group] = (per[p.group] ?? 0) + 1) <= 5);
}

function buildQuery(lat: number, lng: number) {
  const rlat = lat.toFixed(4);
  const rlng = lng.toFixed(4);
  const around = `(around:2500,${rlat},${rlng})`;
  return `[out:json][timeout:25];(
    nwr["amenity"~"^(school|college|university|kindergarten)$"]["name"]${around};
    nwr["amenity"~"^(hospital|clinic)$"]["name"]${around};
    nwr["shop"~"^(mall|supermarket|department_store)$"]["name"]${around};
    nwr["railway"="station"]["name"]${around};
    nwr["amenity"="bus_station"]["name"]${around};
    nwr["highway"="bus_stop"]["name"](around:800,${rlat},${rlng});
    nwr["tourism"~"^(attraction|museum|viewpoint)$"]["name"]${around};
    nwr["leisure"="park"]["name"](around:1500,${rlat},${rlng});
  );out center 150;`;
}

type OverpassElement = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

/** One server, one try. Rejects anything that isn't a complete JSON answer (busy servers reply with HTML or a "timed out" remark). */
async function ask(endpoint: string, query: string, signal: AbortSignal): Promise<OverpassElement[]> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", "User-Agent": USER_AGENT },
    body: new URLSearchParams({ data: query }),
    signal,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${new URL(endpoint).host} responded ${res.status}`);
  if (!text.trimStart().startsWith("{")) throw new Error(`${new URL(endpoint).host} did not return JSON`);
  const data = JSON.parse(text) as { elements?: OverpassElement[]; remark?: string };
  if (!Array.isArray(data.elements)) throw new Error(`${new URL(endpoint).host} returned no elements`);
  if (data.remark && /error|timed out|out of memory/i.test(data.remark)) throw new Error(`${new URL(endpoint).host}: ${data.remark}`);
  return data.elements;
}

function toPlaces(elements: OverpassElement[], lat: number, lng: number): NearbyPlace[] {
  const seen = new Set<string>();
  const places: NearbyPlace[] = [];
  for (const el of elements) {
    const tags = el.tags ?? {};
    const pLat = el.lat ?? el.center?.lat;
    const pLng = el.lon ?? el.center?.lon;
    if (pLat == null || pLng == null || !tags.name) continue;
    let group: NearbyPlace["group"];
    let kind: string;
    if (/school|college|university|kindergarten/.test(tags.amenity ?? "")) [group, kind] = ["education", tags.amenity];
    else if (/hospital|clinic/.test(tags.amenity ?? "")) [group, kind] = ["health", tags.amenity];
    else if (tags.shop) [group, kind] = ["shopping", tags.shop.replace("_", " ")];
    else if (tags.railway === "station") [group, kind] = ["transport", "railway station"];
    else if (tags.amenity === "bus_station" || tags.highway === "bus_stop") [group, kind] = ["transport", "bus stop"];
    else [group, kind] = ["landmark", tags.tourism ?? tags.leisure ?? "landmark"];
    const dedupe = `${group}:${tags.name.toLowerCase()}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    places.push({ id: `${el.type}/${el.id}`, name: tags.name, group, kind, lat: pLat, lng: pLng, distanceKm: haversineKm(lat, lng, pLat, pLng) });
  }
  // Store up to 8 per group; pages show the closest 5 measured from the exact listing position.
  places.sort((a, b) => a.distanceKm - b.distanceKm);
  const per: Record<string, number> = {};
  return places.filter((p) => (per[p.group] = (per[p.group] ?? 0) + 1) <= 8);
}

/** For page requests: ask every server at once and keep the first complete answer, within a time budget. */
export async function fetchNearbyFast(lat: number, lng: number, budgetMs = 9000): Promise<NearbyPlace[]> {
  const query = buildQuery(lat, lng);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), budgetMs);
  try {
    const elements = await Promise.any(NEARBY_ENDPOINTS.map((e) => ask(e, query, ctrl.signal)));
    return toPlaces(elements, lat, lng);
  } finally {
    clearTimeout(timer);
    ctrl.abort(); // stop the slower requests
  }
}

/** For the refresh script: try servers one after another, patiently, a few rounds. */
export async function fetchNearbyPatient(lat: number, lng: number, opts: { timeoutMs?: number; rounds?: number; log?: (m: string) => void } = {}): Promise<NearbyPlace[]> {
  const query = buildQuery(lat, lng);
  const errors: string[] = [];
  for (let round = 0; round < (opts.rounds ?? 3); round++) {
    for (const endpoint of NEARBY_ENDPOINTS) {
      try {
        const elements = await ask(endpoint, query, AbortSignal.timeout(opts.timeoutMs ?? 60_000));
        return toPlaces(elements, lat, lng);
      } catch (e) {
        errors.push(String((e as Error).message ?? e));
        opts.log?.(`   ${String((e as Error).message ?? e).slice(0, 90)}`);
      }
    }
    await new Promise((r) => setTimeout(r, 4000 * (round + 1)));
  }
  throw new Error(`All Overpass servers failed: ${errors.slice(-3).join(" | ")}`);
}
