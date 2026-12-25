import { badRequest, clientIp, handler, HttpError, json } from "@/lib/server/api";
import { getNearby } from "@/lib/server/nearby";
import { rateLimit } from "@/lib/server/rate-limit";

export const GET = handler(async (req: Request) => {
  const p = new URL(req.url).searchParams;
  const lat = Number(p.get("lat"));
  const lng = Number(p.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 17 || lat > 18.6 || lng < 82.6 || lng > 84) throw badRequest("Invalid location.");
  rateLimit(`nearby:${clientIp(req)}`, 30, 60_000);
  try {
    return json({ places: await getNearby(lat, lng), source: "OpenStreetMap contributors" });
  } catch (e) {
    console.error("[nearby]", e instanceof AggregateError ? e.errors.map((x) => String(x?.message ?? x)).join(" | ") : e);
    throw new HttpError(503, "Nearby places are temporarily unavailable.");
  }
});
