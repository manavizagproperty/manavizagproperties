import "server-only";
import { eq, sql } from "drizzle-orm";
import { db, t } from "@/lib/db";
import { fetchNearbyFast, nearbyKey, withDistances, type NearbyPlace } from "@/lib/nearby-fetch";

/** Stored lookups stay good for 90 days (schools and hospitals rarely move); `npm run nearby:refresh` renews them. */
const MAX_AGE_MS = 90 * 24 * 3600_000;

/**
 * Nearby places for a position: served from the database, so pages never wait on slow public map servers.
 * Only when nothing is stored yet (a brand-new location) is OpenStreetMap asked live — and the answer is kept.
 */
export async function getNearby(lat: number, lng: number): Promise<NearbyPlace[]> {
  const key = nearbyKey(lat, lng);
  const [row] = await db.select().from(t.nearbyCache).where(eq(t.nearbyCache.key, key)).limit(1);
  if (row && Date.now() - row.fetchedAt.getTime() < MAX_AGE_MS) return withDistances(row.places as NearbyPlace[], lat, lng);
  try {
    const places = await fetchNearbyFast(lat, lng);
    await db
      .insert(t.nearbyCache)
      .values({ key, places, fetchedAt: new Date() })
      .onConflictDoUpdate({ target: t.nearbyCache.key, set: { places, fetchedAt: sql`now()` } });
    return withDistances(places, lat, lng);
  } catch (e) {
    if (row) return withDistances(row.places as NearbyPlace[], lat, lng); // an old answer beats none
    throw e;
  }
}
