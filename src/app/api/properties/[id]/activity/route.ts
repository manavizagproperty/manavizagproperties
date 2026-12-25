import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/lib/db";
import { handler, json } from "@/lib/server/api";

/** Real interest in a listing — total views and visits booked — for the map preview card. */
export const GET = handler(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return json({ views: 0, visits: 0 });
  const [p] = await db.select({ views: t.properties.viewCount, status: t.properties.status }).from(t.properties).where(eq(t.properties.id, id)).limit(1);
  if (!p || p.status !== "approved") return json({ views: 0, visits: 0 });
  const [v] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(t.visitBookings)
    .where(and(eq(t.visitBookings.propertyId, id), inArray(t.visitBookings.status, ["pending", "confirmed", "rescheduled", "completed"])));
  return json({ views: p.views, visits: v?.n ?? 0 });
});
