import { and, eq, inArray, sql } from "drizzle-orm";
import { BadgeCheck, Bath, BedDouble, Building, CalendarDays, Check, Compass, FileText, Layers, MapPin, Ruler, ShieldCheck, Sofa, TriangleExclamationPoint } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { ContactPanel } from "@/components/property/contact-panel";
import { Gallery } from "@/components/property/gallery";
import { PropertyCard, purposeBadge } from "@/components/property/property-card";
import { PropertyLocation, ViewTracker } from "@/components/property/property-location";
import { ActivityChip, LiveViewersNow } from "@/components/property/live-viewers";
import { SampleNotice } from "@/components/ui/misc";
import { getCurrentUser, isAdmin } from "@/lib/auth/session";
import {
  FACING_LABEL,
  FURNISHING_LABEL,
  LISTED_BY_LABEL,
  LISTING_STATUS_LABEL,
  PARKING_LABEL,
  POSSESSION_LABEL,
  PRICE_SUFFIX,
  SITE,
  USAGE_LABEL,
} from "@/lib/constants";
import { db, t } from "@/lib/db";
import { codeFromSlug, getPropertyRowByCode, getSimilarProperties } from "@/lib/data/properties";
import { cn, formatArea, formatDate, formatINR, formatPlotArea, formatPrice, plotRate, pluralize, propertyHref } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) => {
  const code = codeFromSlug(slug);
  return code ? getPropertyRowByCode(code) : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const row = await load(slug);
  if (!row) return { title: "Property not found" };
  const p = row.p;
  const title = `${p.title} — ${formatPrice(p.price)}${PRICE_SUFFIX[p.purpose]} in ${row.localityName}`;
  const description = `${row.categoryName} ${p.purpose === "sale" ? "for sale" : p.purpose === "rent" ? "for rent" : "for lease"} in ${row.localityName}, Visakhapatnam. ${p.description.split("\n")[0].slice(0, 140)}`;
  const image = row.images.find((i) => i.kind !== "floor_plan")?.url;
  return {
    title,
    description,
    alternates: { canonical: propertyHref(p) },
    robots: p.status !== "approved" || p.isSample ? { index: false, follow: true } : undefined,
    openGraph: { title, description, url: propertyHref(p), images: image ? [{ url: image }] : undefined, type: "website" },
  };
}

function Fact({ icon: Icon, label, value }: { icon: typeof Ruler; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-s1 px-4 py-3">
      <Icon size={20} className="shrink-0 text-accent" />
      <div>
        <p className="text-xs font-semibold text-subtle">{label}</p>
        <p className="font-bold">{value}</p>
      </div>
    </div>
  );
}

export default async function PropertyPage({ params }: Props) {
  const { slug } = await params;
  const row = await load(slug);
  if (!row) notFound();
  const p = row.p;
  const user = await getCurrentUser();
  const manager = Boolean(user && (user.id === p.ownerId || isAdmin(user)));
  const closed = ["sold", "rented", "leased"].includes(p.status);
  if (p.status !== "approved" && !closed && !manager) notFound();

  const canonical = propertyHref(p);
  if (`/property/${slug}` !== canonical) permanentRedirect(canonical);

  const [similar, documents, [visits]] = await Promise.all([
    getSimilarProperties({ id: p.id, purpose: p.purpose, price: p.price, categoryId: p.categoryId, localityId: p.localityId, bhk: p.bhk }),
    manager ? db.select().from(t.propertyDocuments).where(eq(t.propertyDocuments.propertyId, p.id)) : Promise.resolve([]),
    // real interest shown under the title: visits booked (cancelled ones don't count)
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(t.visitBookings)
      .where(and(eq(t.visitBookings.propertyId, p.id), inArray(t.visitBookings.status, ["pending", "confirmed", "rescheduled", "completed"]))),
  ]);
  const visitsBooked = visits?.n ?? 0;

  const badge = purposeBadge(p);
  const area = formatArea(p.builtUpArea);
  const plot = formatPlotArea(p.plotArea, p.plotAreaUnit);
  const rate = plotRate({ ...p, hasBedrooms: row.hasBedrooms });
  const purposeWord = p.purpose === "sale" ? "Buy" : p.purpose === "rent" ? "Rent" : "Lease";
  const address = p.showExactAddress && p.addressLine ? `${p.addressLine}, ${row.localityName}, Visakhapatnam${p.pinCode ? ` – ${p.pinCode}` : ""}` : null;

  const details: [string, string | null | undefined][] = [
    ["Listing ID", p.listingCode],
    ["Property type", row.categoryName],
    ["Listing purpose", purposeWord],
    ["New / Resale", p.purpose === "sale" && p.saleType ? (p.saleType === "new" ? "New property" : "Resale") : null],
    [p.purpose === "sale" ? "Total price" : p.purpose === "rent" ? "Monthly rent" : "Lease amount (per month)", formatINR(p.price)],
    rate ? [`Price per ${rate.unit}`, formatINR(rate.amount)] : ["Price per sq.ft", p.pricePerSqft ? formatINR(p.pricePerSqft) : null],
    // Shown only when the seller has said the price is negotiable; "not negotiable" is never assumed.
    ["Price negotiable", p.purpose === "sale" && p.priceNegotiable ? "Yes" : null],
    ["Security deposit", p.securityDeposit != null ? formatINR(p.securityDeposit) : null],
    ["Maintenance", p.maintenanceCharges != null ? `${formatINR(p.maintenanceCharges)} / month` : null],
    ["Available from", p.availableFrom ? formatDate(p.availableFrom) : null],
    ["Lease duration", p.leaseDurationMonths ? `${p.leaseDurationMonths} months` : null],
    ["Advance amount", p.advanceAmount != null ? formatINR(p.advanceAmount) : null],
    ["Permitted usage", p.propertyUsage ? USAGE_LABEL[p.propertyUsage] : null],
    ["Built-up area", area],
    ["Carpet area", formatArea(p.carpetArea)],
    ["Plot area", plot],
    ["Bedrooms", p.bedrooms != null ? String(p.bedrooms) : null],
    ["Bathrooms", p.bathrooms != null ? String(p.bathrooms) : null],
    ["Balconies", p.balconies != null ? String(p.balconies) : null],
    ["Floor", p.floorNumber != null ? `${p.floorNumber === 0 ? "Ground" : p.floorNumber}${p.totalFloors ? ` of ${p.totalFloors}` : ""}` : p.totalFloors ? `${p.totalFloors} floors in total` : null],
    ["Furnishing", p.furnishing ? FURNISHING_LABEL[p.furnishing] : null],
    ["Parking", p.parking ? `${PARKING_LABEL[p.parking]}${p.parkingCount ? ` (${p.parkingCount})` : ""}` : null],
    ["Facing", p.facing ? FACING_LABEL[p.facing] : null],
    ["Age of property", p.ageYears != null ? (p.ageYears === 0 ? "New construction" : `${p.ageYears} year${p.ageYears > 1 ? "s" : ""}`) : null],
    ["Possession", p.possessionStatus ? `${POSSESSION_LABEL[p.possessionStatus]}${p.possessionDate ? ` (expected ${formatDate(p.possessionDate)})` : ""}` : null],
    ["Gated community", p.gatedCommunity ? "Yes" : null],
    ["Listed by", LISTED_BY_LABEL[p.listedBy]],
  ];

  const jsonLd =
    p.status === "approved" && !p.isSample
      ? {
          "@context": "https://schema.org",
          "@type": "RealEstateListing",
          name: p.title,
          description: p.description.slice(0, 500),
          url: `${SITE.url}${canonical}`,
          datePosted: (p.approvedAt ?? p.createdAt).toISOString(),
          image: row.images.filter((i) => i.kind !== "floor_plan").map((i) => (i.url.startsWith("http") ? i.url : `${SITE.url}${i.url}`)),
          offers: { "@type": "Offer", price: p.price, priceCurrency: "INR", availability: "https://schema.org/InStock" },
          contentLocation: {
            "@type": "Place",
            name: `${row.localityName}, Visakhapatnam`,
            address: { "@type": "PostalAddress", addressLocality: row.localityName, addressRegion: "Andhra Pradesh", postalCode: p.pinCode ?? undefined, addressCountry: "IN" },
            geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lng },
          },
        }
      : null;
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE.url },
      { "@type": "ListItem", position: 2, name: `${purposeWord} properties in Vizag`, item: `${SITE.url}/${purposeWord.toLowerCase()}-properties-in-vizag` },
      { "@type": "ListItem", position: 3, name: row.localityName, item: `${SITE.url}/properties-in-${row.localitySlug}` },
      { "@type": "ListItem", position: 4, name: p.title, item: `${SITE.url}${canonical}` },
    ],
  };

  return (
    <div className="container-page pb-24 pt-5 lg:pb-8">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c") }} />
      {p.status === "approved" && <ViewTracker id={p.id} />}

      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-subtle">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="hover:text-fg">Home</Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={`/${purposeWord.toLowerCase()}-properties-in-vizag`} className="hover:text-fg">{purposeWord}</Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={`/properties-in-${row.localitySlug}`} className="hover:text-fg">{row.localityName}</Link>
          </li>
          <li aria-hidden>/</li>
          <li className="font-semibold text-muted" aria-current="page">{p.listingCode}</li>
        </ol>
      </nav>

      {manager && p.status !== "approved" && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-warning bg-warning/15 px-4 py-3 text-sm">
          <TriangleExclamationPoint size={18} className="text-warn" />
          <span>
            Preview — status: <b>{LISTING_STATUS_LABEL[p.status]}</b>. {p.status === "pending" ? "Not visible to the public until approved." : closed ? "" : "Not visible to the public."}
            {p.rejectionReason && <> Reason: {p.rejectionReason}</>}
          </span>
          <Link href={`/dashboard/listings/${p.id}/edit`} className="btn btn-outline btn-sm ml-auto">Edit listing</Link>
        </div>
      )}
      {closed && (
        <div className="mb-4 rounded-2xl bg-s2 px-4 py-3 text-sm font-semibold">
          This property has been marked as {LISTING_STATUS_LABEL[p.status].toLowerCase()} and is no longer available.{" "}
          <Link href={`/properties-in-${row.localitySlug}`} className="text-accent underline">See similar properties in {row.localityName}</Link>
        </div>
      )}
      {p.isSample && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-dashed border-[#C9A227] bg-[#FDF3D6] px-4 py-3 text-sm text-[#5A4300] dark:bg-[#3A3016] dark:text-[#F3DC94]">
          <SampleNotice />
          Demonstration data for testing the platform. This is not a real offer and the photos are stock images.
        </div>
      )}

      <Gallery images={row.images} title={p.title} videoUrl={p.videoUrl} virtualTourUrl={p.virtualTourUrl} />

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("badge", badge.className)}>{badge.label}</span>
            <span className="badge badge-neutral">{row.categoryName}</span>
            {p.isVerified && (
              <span className="badge badge-verified">
                <BadgeCheck size={13} /> Verified
              </span>
            )}
            {p.gatedCommunity && <span className="badge badge-neutral">Gated community</span>}
          </div>
          <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">{p.title}</h1>
          <p className="mt-2 flex items-start gap-1.5 text-muted">
            <MapPin size={18} className="mt-0.5 shrink-0" />
            {address ?? `${row.localityName}, Visakhapatnam${p.pinCode ? ` – ${p.pinCode}` : ""}`}
          </p>
          {!address && <p className="ml-6 mt-0.5 text-xs text-subtle">Exact address is shared by the owner on request.</p>}
          {p.status === "approved" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <LiveViewersNow propertyId={p.id} />
              {p.viewCount > 0 && <ActivityChip icon="views">{pluralize(p.viewCount, "view", "views")}</ActivityChip>}
              {visitsBooked > 0 && <ActivityChip icon="visits">{pluralize(visitsBooked, "visit booked", "visits booked")}</ActivityChip>}
            </div>
          )}

          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {row.hasBedrooms && p.bhk != null && <Fact icon={BedDouble} label="Configuration" value={`${p.bhk} BHK`} />}
            {p.bathrooms != null && <Fact icon={Bath} label="Bathrooms" value={String(p.bathrooms)} />}
            {area && <Fact icon={Ruler} label="Built-up area" value={area} />}
            {!area && plot && <Fact icon={Ruler} label="Plot area" value={plot} />}
            {p.furnishing && <Fact icon={Sofa} label="Furnishing" value={FURNISHING_LABEL[p.furnishing]} />}
            {p.floorNumber != null && <Fact icon={Layers} label="Floor" value={`${p.floorNumber === 0 ? "Ground" : p.floorNumber}${p.totalFloors ? ` / ${p.totalFloors}` : ""}`} />}
            {p.facing && <Fact icon={Compass} label="Facing" value={FACING_LABEL[p.facing]} />}
            {p.possessionStatus && <Fact icon={CalendarDays} label="Status" value={POSSESSION_LABEL[p.possessionStatus]} />}
            {p.totalFloors != null && p.floorNumber == null && <Fact icon={Building} label="Floors" value={String(p.totalFloors)} />}
          </div>

          <section className="mt-10">
            <h2 className="text-xl font-extrabold">About this property</h2>
            <div className="mt-3 space-y-3 leading-relaxed text-muted">
              {p.description.split(/\n{2,}/).map((para, i) => (
                <p key={i} className="whitespace-pre-line">
                  {para}
                </p>
              ))}
            </div>
          </section>

          <section className="mt-10">
            <h2 className="text-xl font-extrabold">Property details</h2>
            <dl className="mt-4 grid overflow-hidden rounded-2xl border border-line sm:grid-cols-2">
              {details
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-line bg-s1 px-4 py-3 text-sm sm:odd:border-r">
                    <dt className="text-subtle">{k}</dt>
                    <dd className="text-right font-semibold">{v}</dd>
                  </div>
                ))}
            </dl>
          </section>

          {row.amenities.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-extrabold">Amenities</h2>
              <ul className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {row.amenities.map((a) => (
                  <li key={a.slug} className="flex items-center gap-2 text-sm font-medium">
                    <span className="grid size-6 place-items-center rounded-full bg-mint/50 text-on">
                      <Check size={13} />
                    </span>
                    {a.name}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-10">
            <h2 className="text-xl font-extrabold">Verification</h2>
            {p.isVerified ? (
              <div className="mt-3 flex gap-3 rounded-2xl border border-mint bg-mint/20 p-4 text-sm">
                <ShieldCheck size={20} className="shrink-0 text-accent" />
                <div>
                  <p className="font-bold">Verified by Mana Vizag Properties{p.verifiedAt ? ` on ${formatDate(p.verifiedAt)}` : ""}</p>
                  {p.verificationNote && <p className="mt-1 text-muted">{p.verificationNote}</p>}
                  <p className="mt-1 text-xs text-subtle">Verification covers listing details we checked; it is not a legal title opinion.</p>
                </div>
              </div>
            ) : (
              <p className="mt-3 rounded-2xl border border-line bg-s1 p-4 text-sm text-muted">
                Not yet verified — details are as provided by the {LISTED_BY_LABEL[p.listedBy].toLowerCase()}. Please inspect the property and verify ownership documents
                yourself before making any payment.
              </p>
            )}
            {manager && documents.length > 0 && (
              <div className="mt-4 rounded-2xl border border-line p-4">
                <p className="text-sm font-bold">Private documents (visible only to you and administrators)</p>
                <ul className="mt-2 space-y-1.5">
                  {documents.map((d) => (
                    <li key={d.id}>
                      <a href={`/api/files/private/${d.storageKey}`} target="_blank" rel="noopener" className="inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline">
                        <FileText size={15} /> {d.fileName}
                        {d.docType && <span className="text-xs text-subtle">({d.docType})</span>}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="mt-10">
            <h2 className="text-xl font-extrabold">Location & nearby</h2>
            <p className="mb-4 mt-1 text-sm text-muted">
              {row.localityName}, Visakhapatnam · <Link href={`/properties-in-${row.localitySlug}`} className="font-semibold text-accent hover:underline">More properties in {row.localityName}</Link>
            </p>
            <PropertyLocation lat={p.lat} lng={p.lng} label={p.title} />
          </section>
        </div>

        <div>
          <ContactPanel
            property={{
              id: p.id,
              title: p.title,
              localityName: row.localityName,
              purpose: p.purpose,
              price: p.price,
              pricePerSqft: rate ? null : p.pricePerSqft,
              rate: rate ? { amount: rate.amount, unit: rate.unit, area: plot } : null,
              negotiable: p.priceNegotiable,
              listingCode: p.listingCode,
            }}
            contact={{ name: p.contactName || row.ownerName, listedBy: LISTED_BY_LABEL[p.listedBy], phone: p.showPhone && p.contactPhoneVerified ? p.contactPhone : null }}
            available={p.status === "approved"}
          />
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-extrabold">Similar properties</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((s) => (
              <PropertyCard key={s.id} p={s} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
