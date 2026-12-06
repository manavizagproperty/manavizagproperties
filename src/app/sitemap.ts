import { and, eq, sql } from "drizzle-orm";
import type { MetadataRoute } from "next";
import { SITE } from "@/lib/constants";
import { db, t } from "@/lib/db";
import { propertyHref } from "@/lib/format";
import { SITEMAP_TYPE_ALIASES } from "@/lib/search/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [props, locs] = await Promise.all([
    db
      .select({ slug: t.properties.slug, listingCode: t.properties.listingCode, updatedAt: t.properties.updatedAt })
      .from(t.properties)
      .where(and(eq(t.properties.status, "approved"), eq(t.properties.isSample, false))),
    db
      .select({ slug: t.localities.slug, n: sql<number>`(select count(*)::int from properties p where p.locality_id = "localities"."id" and p.status = 'approved')` })
      .from(t.localities)
      .where(eq(t.localities.isActive, true)),
  ]);
  const now = new Date();
  const u = (path: string, priority = 0.6, lastModified: Date = now): MetadataRoute.Sitemap[number] => ({
    url: `${SITE.url}${path}`,
    lastModified,
    changeFrequency: "daily",
    priority,
  });

  const staticPages = ["/", "/map", "/list-property", "/about", "/contact", "/faqs", "/privacy-policy", "/terms-and-conditions", "/disclaimer"].map((p) =>
    u(p, p === "/" ? 1 : 0.5),
  );
  const landing = [
    "/buy-properties-in-vizag",
    "/rent-properties-in-vizag",
    "/lease-properties-in-vizag",
    "/new-properties-in-vizag",
    "/resale-properties-in-vizag",
    "/commercial-properties-in-vizag",
    "/independent-houses-and-villas-in-vizag",
    "/residential-plots-in-vizag",
    ...SITEMAP_TYPE_ALIASES.map((a) => `/${a}-in-vizag`),
  ].map((p) => u(p, 0.9));
  const localityPages = locs
    .filter((l) => l.n > 0)
    .flatMap((l) => [
      u(`/properties-in-${l.slug}`, 0.8),
      u(`/apartments-for-sale-in-${l.slug}`, 0.7),
      u(`/flats-for-rent-in-${l.slug}`, 0.7),
      u(`/plots-for-sale-in-${l.slug}`, 0.6),
    ]);
  const listings = props.map((p) => u(propertyHref(p), 0.7, p.updatedAt));
  // De-duplicate (e.g. a landing page that is also a type alias) so each URL is listed once.
  const seen = new Set<string>();
  return [...staticPages, ...landing, ...localityPages, ...listings].filter((e) => !seen.has(e.url) && Boolean(seen.add(e.url)));
}
