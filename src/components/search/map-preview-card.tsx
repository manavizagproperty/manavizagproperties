"use client";

import { BedDouble, CalendarPlus, MapPin, Ruler, X } from "lucide-react";
import Link from "next/link";
import { PRICE_SUFFIX } from "@/lib/constants";
import type { MapMarker } from "@/lib/data/properties";
import { cn, formatINR, formatPrice, plotRate, propertyHref } from "@/lib/format";
import { areaLabel, purposeBadge } from "../property/property-card";
import { PreviewActivity } from "../property/live-viewers";
import { PropertyImage } from "../property/property-image";
import { FavouriteButton } from "../property/shortlist-buttons";
import { SampleNotice } from "../ui/misc";

/** Floating card for the selected map marker — sits at the bottom of the map so the map stays usable. */
export function MapPreviewCard({ m, onClose, onSchedule }: { m: MapMarker; onClose: () => void; onSchedule: () => void }) {
  const badge = purposeBadge(m);
  const area = areaLabel(m);
  const rate = plotRate(m);
  const href = propertyHref(m);
  return (
    <div className="pointer-events-auto w-full max-w-[26rem] animate-fade-up overflow-hidden rounded-2xl border border-line bg-s1 shadow-[var(--shadow-lift)]" role="dialog" aria-label={m.title}>
      <div className="flex">
        <Link href={href} className="relative w-32 shrink-0 bg-s2 sm:w-36" aria-label={`View ${m.title}`}>
          <PropertyImage src={m.coverUrl} alt={m.title} sizes="144px" />
        </Link>
        <div className="min-w-0 flex-1 p-3 pr-2">
          <div className="flex items-start gap-2">
            <div className="flex flex-1 flex-wrap gap-1">
              <span className={cn("badge", badge.className)}>{badge.label}</span>
              {m.isSample && <SampleNotice />}
            </div>
            <button className="btn btn-ghost btn-icon -mr-1 -mt-1 size-8 shrink-0" onClick={onClose} aria-label="Close preview">
              <X size={16} />
            </button>
          </div>
          {rate ? (
            <p className="mt-1 text-lg font-extrabold tabular-nums leading-tight">
              {formatINR(rate.amount)}
              <span className="text-xs font-semibold text-muted"> / {rate.unit} · {formatPrice(m.price)} total</span>
            </p>
          ) : (
            <p className="mt-1 text-lg font-extrabold tabular-nums leading-tight">
              {formatPrice(m.price)}
              <span className="text-xs font-semibold text-muted">{PRICE_SUFFIX[m.purpose]}</span>
            </p>
          )}
          <Link href={href} className="line-clamp-1 text-sm font-bold hover:text-accent">
            {m.title}
          </Link>
          <PreviewActivity id={m.id} />
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
            <MapPin size={12} /> {m.localityName} · {m.categoryName}
          </p>
          <div className="mt-1 flex gap-3 text-xs font-semibold text-fg/80">
            {m.hasBedrooms && m.bhk != null && (
              <span className="inline-flex items-center gap-1">
                <BedDouble size={13} /> {m.bhk} BHK
              </span>
            )}
            {area && (
              <span className="inline-flex items-center gap-1">
                <Ruler size={13} /> {area}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="flex gap-2 border-t border-line p-2.5">
        <Link href={href} className="btn btn-primary btn-sm flex-1">
          View Details
        </Link>
        <button className="btn btn-outline btn-sm flex-1" onClick={onSchedule}>
          <CalendarPlus size={15} /> Schedule Visit
        </button>
        <FavouriteButton id={m.id} title={m.title} className="size-9 border border-line shadow-none" />
      </div>
    </div>
  );
}
