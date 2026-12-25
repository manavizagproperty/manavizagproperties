"use client";

import { Building2, House, LandPlot, LayoutGrid, Wheat, type LucideIcon } from "lucide-react";
import type { CategoryOption } from "@/lib/data/properties";
import { cn } from "@/lib/format";
import type { CategoryGroup, SearchFilters } from "@/lib/search/params";

type Apply = (patch: Partial<SearchFilters>) => void;

const sameSet = (a: string[], b: string[]) => a.length === b.length && b.every((x) => a.includes(x));

/** One-tap property-type buttons on the map: All · Residential · Plots · Commercial · Farm land. */
export function MapTypeFilter({ filters, apply, categories }: { filters: SearchFilters; apply: Apply; categories: CategoryOption[] }) {
  const plotSlugs = categories.filter((c) => c.slug.endsWith("plot")).map((c) => c.slug);
  const farmSlugs = categories.filter((c) => c.slug === "agricultural-land").map((c) => c.slug);
  const byGroup = (g: CategoryGroup) => ({ patch: { type: [], group: g }, on: filters.group === g && !filters.type.length });
  const byTypes = (slugs: string[]) => ({ patch: { type: slugs, group: undefined }, on: !filters.group && slugs.length > 0 && sameSet(filters.type, slugs) });

  const options: { key: string; label: string; hint: string; Icon: LucideIcon; patch: Partial<SearchFilters>; on: boolean; show: boolean }[] = [
    { key: "all", label: "All", hint: "Every property type", Icon: LayoutGrid, patch: { type: [], group: undefined }, on: !filters.group && !filters.type.length, show: true },
    { key: "residential", label: "Residential", hint: "Flats, houses and villas", Icon: House, ...byGroup("residential"), show: categories.some((c) => c.group === "residential") },
    { key: "plots", label: "Plots", hint: "Residential and commercial plots", Icon: LandPlot, ...byTypes(plotSlugs), show: plotSlugs.length > 0 },
    { key: "commercial", label: "Commercial", hint: "Shops, offices, buildings, warehouses and commercial plots", Icon: Building2, ...byGroup("commercial"), show: categories.some((c) => c.group === "commercial") },
    { key: "farm", label: "Farm land", hint: "Agricultural land", Icon: Wheat, ...byTypes(farmSlugs), show: farmSlugs.length > 0 },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Property type"
      className="scrollbar-none pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-line bg-s1/95 p-1 shadow-sm backdrop-blur"
    >
      {options
        .filter((o) => o.show)
        .map((o) => (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={o.on}
            title={o.hint}
            onClick={() => !o.on && apply(o.patch)}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition",
              o.on ? "bg-mint text-on" : "text-muted hover:bg-s2 hover:text-fg",
            )}
          >
            <o.Icon size={15} aria-hidden />
            {o.label}
          </button>
        ))}
    </div>
  );
}
