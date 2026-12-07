import { eq, inArray } from "drizzle-orm";
import { Scale, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CompareActions, CompareFromTray } from "@/components/property/compare-actions";
import { PropertyImage } from "@/components/property/property-image";
import { EmptyState, SampleNotice } from "@/components/ui/misc";
import { FACING_LABEL, FURNISHING_LABEL, MAX_COMPARE, PARKING_LABEL, POSSESSION_LABEL, PRICE_SUFFIX } from "@/lib/constants";
import { db, t } from "@/lib/db";
import { formatArea, formatINR, formatPlotArea, formatPrice, plotRate, propertyHref } from "@/lib/format";

export const metadata: Metadata = { title: "Compare properties", robots: { index: false } };

export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const ids = ((await searchParams).ids ?? "")
    .split(",")
    .filter((x) => /^[0-9a-f-]{36}$/i.test(x))
    .slice(0, MAX_COMPARE);

  const rows = ids.length
    ? await db
        .select({ p: t.properties, category: t.propertyCategories.name, hasBedrooms: t.propertyCategories.hasBedrooms, locality: t.localities.name })
        .from(t.properties)
        .innerJoin(t.propertyCategories, eq(t.properties.categoryId, t.propertyCategories.id))
        .innerJoin(t.localities, eq(t.properties.localityId, t.localities.id))
        .where(inArray(t.properties.id, ids))
    : [];
  const visible = rows.filter((r) => r.p.status === "approved");
  const ordered = ids.map((id) => visible.find((r) => r.p.id === id)).filter((r): r is (typeof visible)[number] => Boolean(r));

  const [images, amenityRows] = ordered.length
    ? await Promise.all([
        db.select({ pid: t.propertyImages.propertyId, url: t.propertyImages.url, kind: t.propertyImages.kind, sort: t.propertyImages.sortOrder }).from(t.propertyImages).where(inArray(t.propertyImages.propertyId, ids)),
        db
          .select({ pid: t.propertyAmenities.propertyId, name: t.amenities.name })
          .from(t.propertyAmenities)
          .innerJoin(t.amenities, eq(t.propertyAmenities.amenityId, t.amenities.id))
          .where(inArray(t.propertyAmenities.propertyId, ids)),
      ])
    : [[], []];
  const cover = (id: string) => images.filter((i) => i.pid === id && i.kind !== "floor_plan").sort((a, b) => a.sort - b.sort)[0]?.url ?? null;

  if (!ordered.length) {
    return (
      <div className="container-page py-12">
        {!ids.length && <CompareFromTray />}
        <EmptyState
          icon={<Scale size={26} />}
          title="Nothing to compare yet"
          action={
            <Link href="/search" className="btn btn-primary">
              Browse properties
            </Link>
          }
        >
          Use the compare button on property cards to add up to {MAX_COMPARE} properties, then compare them side by side.
        </EmptyState>
      </div>
    );
  }

  const rowsDef: [string, (r: (typeof ordered)[number]) => React.ReactNode][] = [
    ["Price", (r) => <b className="text-lg">{formatPrice(r.p.price)}{PRICE_SUFFIX[r.p.purpose]}</b>],
    [
      "Rate",
      (r) => {
        const rate = plotRate({ ...r.p, hasBedrooms: r.hasBedrooms });
        return rate ? rate.label : r.p.pricePerSqft ? `${formatINR(r.p.pricePerSqft)} / sq. ft` : "—";
      },
    ],
    ["Location", (r) => `${r.locality}, Visakhapatnam`],
    ["Property type", (r) => r.category],
    ["Purpose", (r) => (r.p.purpose === "sale" ? (r.p.saleType ? `Sale · ${r.p.saleType === "new" ? "New" : "Resale"}` : "Sale") : r.p.purpose === "rent" ? "Rent" : "Lease")],
    ["Built-up area", (r) => formatArea(r.p.builtUpArea) ?? "—"],
    ["Plot area", (r) => formatPlotArea(r.p.plotArea, r.p.plotAreaUnit) ?? "—"],
    ["Bedrooms", (r) => (r.p.bedrooms != null ? `${r.p.bedrooms}${r.p.bhk ? ` (${r.p.bhk} BHK)` : ""}` : "—")],
    ["Bathrooms", (r) => r.p.bathrooms ?? "—"],
    ["Furnishing", (r) => (r.p.furnishing ? FURNISHING_LABEL[r.p.furnishing] : "—")],
    ["Parking", (r) => (r.p.parking ? PARKING_LABEL[r.p.parking] : "—")],
    ["Property age", (r) => (r.p.ageYears != null ? (r.p.ageYears === 0 ? "New" : `${r.p.ageYears} yrs`) : r.p.possessionStatus === "under_construction" ? "Under construction" : "—")],
    ["Possession", (r) => (r.p.possessionStatus ? POSSESSION_LABEL[r.p.possessionStatus] : "—")],
    ["Facing", (r) => (r.p.facing ? FACING_LABEL[r.p.facing] : "—")],
    ["Floor", (r) => (r.p.floorNumber != null ? `${r.p.floorNumber}${r.p.totalFloors ? ` of ${r.p.totalFloors}` : ""}` : "—")],
    ["Security deposit", (r) => (r.p.securityDeposit != null ? formatINR(r.p.securityDeposit) : "—")],
    ["Maintenance", (r) => (r.p.maintenanceCharges != null ? `${formatINR(r.p.maintenanceCharges)}/mo` : "—")],
    ["Gated community", (r) => (r.p.gatedCommunity ? "Yes" : "No")],
    ["Verified", (r) => (r.p.isVerified ? "Yes" : "Not yet")],
    [
      "Amenities",
      (r) => {
        const list = amenityRows.filter((a) => a.pid === r.p.id).map((a) => a.name);
        return list.length ? <ul className="space-y-1">{list.map((a) => <li key={a}>✓ {a}</li>)}</ul> : "—";
      },
    ],
  ];

  return (
    <div className="container-page py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Comparison</p>
          <h1 className="text-3xl font-extrabold">Compare properties</h1>
          <p className="mt-1 text-muted">Side by side — up to {MAX_COMPARE} properties.</p>
        </div>
        <CompareActions ids={ordered.map((r) => r.p.id)} />
      </div>
      <div className="overflow-x-auto rounded-3xl border border-line bg-s1">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 w-40 bg-s1 p-4 text-left align-bottom text-xs font-bold uppercase tracking-wide text-subtle">Property</th>
              {ordered.map((r) => (
                <th key={r.p.id} className="min-w-[220px] border-l border-line p-4 text-left align-top font-normal">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-s2">
                    <PropertyImage src={cover(r.p.id)} alt={r.p.title} sizes="240px" />
                  </div>
                  <Link href={propertyHref(r.p)} className="mt-3 line-clamp-2 block font-bold hover:text-accent">
                    {r.p.title}
                  </Link>
                  {r.p.isSample && <SampleNotice className="mt-1.5" />}
                  <CompareActions ids={ordered.map((x) => x.p.id)} remove={r.p.id} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowsDef.map(([label, render]) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="sticky left-0 z-10 bg-s1 p-4 text-left text-xs font-bold uppercase tracking-wide text-subtle">
                  {label}
                </th>
                {ordered.map((r) => (
                  <td key={r.p.id} className="border-l border-line p-4 align-top">
                    {render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {ids.length > ordered.length && (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
          <X size={14} /> {ids.length - ordered.length} selected propert{ids.length - ordered.length === 1 ? "y is" : "ies are"} no longer available.
        </p>
      )}
    </div>
  );
}
