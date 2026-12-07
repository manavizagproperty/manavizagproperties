import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { SearchExperience } from "@/components/search/search-experience";
import { SITE } from "@/lib/constants";
import { db, t } from "@/lib/db";
import { EMPTY_FILTERS, parseSearchParams, type SearchFilters } from "@/lib/search/params";
import { loadSearch, loadSearchMeta } from "@/lib/search/load";
import { parseSeoSlug } from "@/lib/search/seo";

type Props = { params: Promise<{ seo: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const resolve = cache(async (slug: string) => {
  const parsed = parseSeoSlug(slug);
  if (!parsed) return null;
  let locality: { name: string; description: string | null } | null = null;
  if (parsed.locality) {
    const [row] = await db
      .select({ name: t.localities.name, description: t.localities.description, isActive: t.localities.isActive })
      .from(t.localities)
      .where(eq(t.localities.slug, parsed.locality))
      .limit(1);
    if (!row || !row.isActive) return null;
    locality = row;
  }
  return { parsed, locality };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { seo } = await params;
  const r = await resolve(seo);
  if (!r) return { title: "Page not found" };
  const filters: SearchFilters = { ...EMPTY_FILTERS, ...r.parsed.filters };
  const { heading, total } = await loadSearchMeta(filters);
  const description = `${heading}: ${total} listing${total === 1 ? "" : "s"} with photos, prices in ₹ and an interactive map. Enquire directly and schedule visits on Mana Vizag Properties.`;
  return {
    title: heading,
    description,
    alternates: { canonical: `/${seo}` },
    openGraph: { title: `${heading} | ${SITE.name}`, description, url: `/${seo}` },
  };
}

export default async function SeoLandingPage({ params, searchParams }: Props) {
  const { seo } = await params;
  const r = await resolve(seo);
  if (!r) notFound();
  const extra = parseSearchParams(await searchParams);
  const filters: SearchFilters = { ...EMPTY_FILTERS, ...r.parsed.filters, page: extra.page, sort: extra.sort, view: extra.view };
  const data = await loadSearch(filters);
  const intro = r.locality?.description
    ? `${r.locality.name}: ${r.locality.description}`
    : "Listings from owners, agents and builders across Visakhapatnam. Use the map to explore neighbourhoods, then refine by budget, BHK and amenities.";

  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
      { "@type": "ListItem", position: 2, name: data.heading, item: `${SITE.url}/${seo}` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c") }} />
      <SearchExperience
        filters={filters}
        result={data.result}
        markers={data.markers}
        categories={data.categories}
        localities={data.localities}
        amenities={data.amenities}
        boundaries={data.boundaries}
        heading={data.heading}
        intro={intro}
        basePath="/search"
      />
    </>
  );
}
