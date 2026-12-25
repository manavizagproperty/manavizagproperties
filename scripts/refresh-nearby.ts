import { eq, sql } from "drizzle-orm";
import * as t from "../src/lib/db/schema";
import { fetchNearbyPatient, nearbyKey } from "../src/lib/nearby-fetch";
import { openDatabase, run } from "./_shared";

/**
 * Look up nearby schools, hospitals, shopping, transport and landmarks (OpenStreetMap) for every live listing
 * and store them, so property pages show them instantly. Skips locations looked up in the last 30 days.
 *   npm run nearby:refresh            only missing / older than 30 days
 *   npm run nearby:refresh -- --force everything again
 */
const FRESH_MS = 30 * 24 * 3600_000;

run(async () => {
  const force = process.argv.includes("--force");
  const h = openDatabase();
  const rows = await h.db
    .select({ code: t.properties.listingCode, title: t.properties.title, lat: t.properties.lat, lng: t.properties.lng })
    .from(t.properties)
    .where(eq(t.properties.status, "approved"));
  const cached = new Map((await h.db.select({ key: t.nearbyCache.key, at: t.nearbyCache.fetchedAt }).from(t.nearbyCache)).map((r) => [r.key, r.at.getTime()]));

  // one lookup per ~100 m grid cell
  const cells = new Map<string, (typeof rows)[number][]>();
  for (const r of rows) {
    const k = nearbyKey(r.lat, r.lng);
    cells.set(k, [...(cells.get(k) ?? []), r]);
  }
  const todo = [...cells.entries()].filter(([k]) => force || !cached.has(k) || Date.now() - cached.get(k)! > FRESH_MS);
  console.log(`[nearby] ${rows.length} live listings in ${cells.size} locations — ${todo.length} to look up${force ? " (forced)" : ""}`);

  let ok = 0;
  const failed: string[] = [];
  for (const [i, [key, listings]] of todo.entries()) {
    const { lat, lng } = listings[0];
    const label = `${listings.map((l) => l.code).join(", ")} ${listings[0].title.slice(0, 50)}`;
    try {
      const places = await fetchNearbyPatient(lat, lng, { timeoutMs: 40_000, rounds: 2, log: (m) => console.log(m) });
      await h.db
        .insert(t.nearbyCache)
        .values({ key, places, fetchedAt: new Date() })
        .onConflictDoUpdate({ target: t.nearbyCache.key, set: { places, fetchedAt: sql`now()` } });
      const groups = [...new Set(places.map((p) => p.group))].join(", ") || "none mapped nearby";
      console.log(`[nearby] ${i + 1}/${todo.length} ✓ ${label} — ${places.length} places (${groups})`);
      ok++;
    } catch (e) {
      console.log(`[nearby] ${i + 1}/${todo.length} ✗ ${label} — ${(e as Error).message}`);
      failed.push(label);
    }
    await new Promise((r) => setTimeout(r, 1500)); // be gentle with the free public servers
  }
  console.log(`[nearby] done: ${ok} stored, ${failed.length} failed${failed.length ? ` (run again later: ${failed.join("; ")})` : ""}`);
  await h.close();
});
