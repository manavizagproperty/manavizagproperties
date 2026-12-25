import { and, eq, gt, lt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/lib/db";
import { HttpError, clientIp, handler, json, readJson } from "@/lib/server/api";
import { rateLimit } from "@/lib/server/rate-limit";

/** A browser counts as "viewing now" while it has sent a heartbeat in the last 75 seconds. */
const ACTIVE_WINDOW = sql`now() - interval '75 seconds'`;

const body = z.object({
  viewer: z.string().regex(/^[a-zA-Z0-9-]{8,40}$/),
  leave: z.boolean().optional(),
});

/**
 * Heartbeat from an open property page (every 30 s). Replies with how many OTHER people have the page open right now.
 * Real presence only — nothing is estimated or padded.
 */
export const POST = handler(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "Not found.");
  const d = await readJson(req, body);
  try {
    rateLimit(`presence:${clientIp(req)}`, 120, 60_000);
  } catch {
    return json({ others: 0 });
  }
  const V = t.propertyViewers;
  if (d.leave) {
    await db.delete(V).where(and(eq(V.propertyId, id), eq(V.viewerId, d.viewer)));
    return json({ others: 0 });
  }
  const [p] = await db.select({ status: t.properties.status }).from(t.properties).where(eq(t.properties.id, id)).limit(1);
  if (!p || p.status !== "approved") return json({ others: 0 });

  await db
    .insert(V)
    .values({ propertyId: id, viewerId: d.viewer, lastSeen: sql`now()` })
    .onConflictDoUpdate({ target: [V.propertyId, V.viewerId], set: { lastSeen: sql`now()` } });
  // keep the table small: forget browsers that left long ago
  await db.delete(V).where(lt(V.lastSeen, sql`now() - interval '15 minutes'`));

  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(V)
    .where(and(eq(V.propertyId, id), ne(V.viewerId, d.viewer), gt(V.lastSeen, ACTIVE_WINDOW)));
  return json({ others: r?.n ?? 0 });
});
