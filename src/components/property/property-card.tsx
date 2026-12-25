import { Bath, BadgeCheck, BedDouble, Camera, MapPin, Ruler } from "lucide-react";
import Link from "next/link";
import { PRICE_SUFFIX } from "@/lib/constants";
import type { PropertyCard as Card } from "@/lib/data/properties";
import { cn, formatArea, formatINR, formatPlotArea, formatPrice, plotRate, propertyHref } from "@/lib/format";
import { SampleNotice } from "../ui/misc";
import { LiveViewersBadge } from "./live-viewers";
import { PropertyImage } from "./property-image";
import { CompareButton, FavouriteButton } from "./shortlist-buttons";

export function purposeBadge(p: { purpose: "sale" | "rent" | "lease"; saleType: "new" | "resale" | null }) {
  if (p.purpose === "rent") return { label: "Rental", className: "badge-rent" };
  if (p.purpose === "lease") return { label: "Lease", className: "badge-lease" };
  if (p.saleType === "new") return { label: "New", className: "badge-new" };
  if (p.saleType === "resale") return { label: "Resale", className: "badge-resale" };
  return { label: "For Sale", className: "badge-sale" }; // plots & land
}

export function areaLabel(p: { builtUpArea: number | null; plotArea: number | null; plotAreaUnit: "sqft" | "sqyd" | "sqm" | "acre" | null }) {
  return formatArea(p.builtUpArea) ?? formatPlotArea(p.plotArea, p.plotAreaUnit);
}

export function PropertyCard({
  p,
  priority,
  onHover,
  highlighted,
  className,
}: {
  p: Card;
  priority?: boolean;
  onHover?: (id: string | null) => void;
  highlighted?: boolean;
  className?: string;
}) {
  const href = propertyHref(p);
  const badge = purposeBadge(p);
  const area = areaLabel(p);
  const rate = plotRate(p);
  const excerpt = p.excerpt.split("\n")[0];
  return (
    <article
      className={cn(
        "group card relative flex flex-col overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]",
        highlighted && "ring-2 ring-mint",
        className,
      )}
      onMouseEnter={onHover ? () => onHover(p.id) : undefined}
      onMouseLeave={onHover ? () => onHover(null) : undefined}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-s2">
        <Link href={href} tabIndex={-1} aria-hidden className="absolute inset-0">
          <PropertyImage
            src={p.coverUrl}
            alt={p.title}
            sizes="(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw"
            priority={priority}
            className="transition duration-500 group-hover:scale-[1.04]"
          />
        </Link>
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <div className="flex flex-wrap gap-1.5">
            <span className={cn("badge", badge.className)}>{badge.label}</span>
            {p.isSample && <SampleNotice />}
          </div>
          <div className="pointer-events-auto">
            <FavouriteButton id={p.id} title={p.title} />
          </div>
        </div>
        <LiveViewersBadge id={p.id} className="pointer-events-none absolute bottom-3 left-3" />
        {p.imageCount > 1 && (
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[11px] font-semibold text-white">
            <Camera size={12} /> {p.imageCount}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          {rate ? (
            <p className="text-[1.35rem] font-extrabold leading-tight tabular-nums">
              {formatINR(rate.amount)}
              <span className="text-sm font-semibold text-muted"> / {rate.unit}</span>
              <span className="block text-xs font-semibold text-subtle">{formatPrice(p.price)} total</span>
            </p>
          ) : (
            <p className="text-[1.35rem] font-extrabold leading-tight tabular-nums">
              {formatPrice(p.price)}
              {PRICE_SUFFIX[p.purpose] && <span className="text-sm font-semibold text-muted">{PRICE_SUFFIX[p.purpose]}</span>}
            </p>
          )}
          {p.isVerified && (
            <span className="badge badge-verified mt-1" title="Verified by Mana Vizag Properties">
              <BadgeCheck size={13} /> Verified
            </span>
          )}
        </div>
        <h3 className="mt-1 line-clamp-1 font-bold">
          <Link href={href} className="hover:text-accent">
            {p.title}
          </Link>
        </h3>
        <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
          <MapPin size={14} className="shrink-0" />
          <span className="truncate">{p.address ? `${p.address}, ${p.localityName}` : `${p.localityName}, Visakhapatnam`}</span>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[13px] font-semibold text-fg/80">
          <span className="rounded-md bg-s2 px-2 py-0.5 text-xs text-muted">{p.categoryName}</span>
          {p.hasBedrooms && p.bhk != null && (
            <span className="inline-flex items-center gap-1">
              <BedDouble size={15} className="text-subtle" /> {p.bhk} BHK
            </span>
          )}
          {p.bathrooms != null && p.bathrooms > 0 && (
            <span className="inline-flex items-center gap-1">
              <Bath size={15} className="text-subtle" /> {p.bathrooms}
            </span>
          )}
          {area && (
            <span className="inline-flex items-center gap-1">
              <Ruler size={15} className="text-subtle" /> {area}
            </span>
          )}
        </div>
        <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-subtle">{excerpt}</p>
        <div className="mt-auto flex items-center gap-2 pt-4">
          <Link href={href} className="btn btn-primary btn-sm flex-1">
            View Details
          </Link>
          <CompareButton id={p.id} title={p.title} />
        </div>
      </div>
    </article>
  );
}

export function PropertyCardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden>
      <div className="skeleton aspect-[4/3] rounded-none" />
      <div className="space-y-2.5 p-4">
        <div className="skeleton h-6 w-1/3" />
        <div className="skeleton h-4 w-3/4" />
        <div className="skeleton h-4 w-1/2" />
        <div className="skeleton h-9 w-full" />
      </div>
    </div>
  );
}
