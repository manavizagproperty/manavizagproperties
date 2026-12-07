import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PropertyImage } from "@/components/property/property-image";
import { VisitBookingForm } from "@/components/property/visit-booking";
import { PRICE_SUFFIX } from "@/lib/constants";
import { codeFromSlug, getPropertyRowByCode } from "@/lib/data/properties";
import { formatINR, formatPrice, plotRate, propertyHref } from "@/lib/format";

export const metadata: Metadata = { title: "Schedule a visit", robots: { index: false } };

/** Full-page visit booking (also available as a modal on the property page and map preview). */
export default async function ScheduleVisitPage({ params }: { params: Promise<{ slug: string }> }) {
  const code = codeFromSlug((await params).slug);
  const row = code ? await getPropertyRowByCode(code) : null;
  if (!row || row.p.status !== "approved") notFound();
  const cover = row.images.find((i) => i.kind !== "floor_plan")?.url;
  const rate = plotRate({ ...row.p, hasBedrooms: row.hasBedrooms });
  return (
    <div className="container-page grid max-w-5xl gap-8 py-10 lg:grid-cols-[1fr_1.3fr]">
      <div>
        <Link href={propertyHref(row.p)} className="text-sm font-semibold text-accent hover:underline">
          ← Back to property
        </Link>
        <div className="card mt-4 overflow-hidden">
          <div className="relative aspect-[4/3] bg-s2">
            <PropertyImage src={cover} alt={row.p.title} sizes="400px" />
          </div>
          <div className="p-4">
            {rate ? (
              <p className="text-xl font-extrabold">
                {formatINR(rate.amount)}
                <span className="text-sm text-muted"> / {rate.unit} · {formatPrice(row.p.price)} total</span>
              </p>
            ) : (
              <p className="text-xl font-extrabold">
                {formatPrice(row.p.price)}
                <span className="text-sm text-muted">{PRICE_SUFFIX[row.p.purpose]}</span>
              </p>
            )}
            <p className="font-bold">{row.p.title}</p>
            <p className="text-sm text-muted">{row.localityName}, Visakhapatnam</p>
          </div>
        </div>
      </div>
      <div className="card p-5 sm:p-7">
        <h1 className="mb-5 text-2xl font-extrabold">Schedule a visit</h1>
        <VisitBookingForm property={{ id: row.p.id, title: row.p.title, localityName: row.localityName }} />
      </div>
    </div>
  );
}
