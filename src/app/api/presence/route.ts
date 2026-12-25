import { and, gt, inArray, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/lib/db";
import { clientIp, handler, json } from "@/lib/server/api";
import { rateLimit } from "@/lib/server/rate-limit";

/** How many people have each listed property open right now — for the "viewing now" badges on cards. */
export const GET = handler(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  // the asking browser is left out, so nobody sees themselves counted
  const viewer = /^[a-zA-Z0-9-]{8,40}$/.test(q.get("viewer") ?? "") ? q.get("viewer")! : "";
  const ids = (q.get("ids") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => z.uuid().safeParse(s).success)
    .slice(0, 60);
  if (!ids.length) return json({ counts: {} });
  try {
    rateLimit(`presence-list:${clientIp(req)}`, 60, 60_000);
  } catch {
    return json({ counts: {} });
  }
  const V = t.propertyViewers;
  const rows = await db
    .select({ id: V.propertyId, n: sql<number>`count(*)::int` })
    .from(V)
    .where(and(inArray(V.propertyId, ids), ne(V.viewerId, viewer), gt(V.lastSeen, sql`now() - interval '75 seconds'`)))
    .groupBy(V.propertyId);
  return json({ counts: Object.fromEntries(rows.map((r) => [r.id, r.n])) }, 200);
});
