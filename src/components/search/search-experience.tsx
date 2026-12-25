"use client";

import {
  House,
  List,
  LocateFixed,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Search,
  SlidersHorizontal,
  X,
  Columns2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { BUDGETS, PURPOSE_LABEL, SORT_OPTIONS, type Purpose, type SortValue } from "@/lib/constants";
import type { CategoryOption, LocalityOption, MapMarker, SearchResult } from "@/lib/data/properties";
import { cn, formatNumber } from "@/lib/format";
import {
  activeFilterChips,
  clearedFilters,
  countAdvancedFilters,
  searchUrl,
  toQueryString,
  type SearchFilters,
  type ViewMode,
} from "@/lib/search/params";
import { PropertyMap } from "../map/dynamic";
import type { BBox } from "../map/property-map";
import { PropertyCard, PropertyCardSkeleton } from "../property/property-card";
import { VisitBookingModal } from "../property/visit-booking";
import { useToast } from "../providers";
import { EmptyState, Pagination, Spinner } from "../ui/misc";
import { FilterPanel } from "./filter-panel";
import { LocalityPicker } from "./locality-picker";
import { MapPreviewCard } from "./map-preview-card";
import { MapTypeFilter } from "./map-quick-filters";

export interface SearchExperienceProps {
  filters: SearchFilters;
  result: SearchResult;
  markers: MapMarker[];
  categories: CategoryOption[];
  localities: LocalityOption[];
  amenities: { slug: string; name: string }[];
  boundaries: { slug: string; name: string; boundary: Record<string, unknown> }[];
  heading: string;
  intro?: string | null;
  /** "map" = full-height map layout used by /map */
  layout?: "page" | "map";
  basePath?: string;
  openFilters?: boolean;
}

export function SearchExperience(props: SearchExperienceProps) {
  const { filters, result, markers, categories, localities, amenities, boundaries, heading, intro, layout = "page", basePath = "/search" } = props;
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const [filtersOpen, setFiltersOpen] = useState(Boolean(props.openFilters));
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [visitFor, setVisitFor] = useState<MapMarker | null>(null);
  const [searchOnMove, setSearchOnMove] = useState(layout === "map");
  const [pendingBbox, setPendingBbox] = useState<BBox | null>(null);
  const [userLoc, setUserLoc] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [fullMap, setFullMap] = useState(false);
  const moveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const view: ViewMode = layout === "map" ? "map" : (filters.view ?? "split");

  const navigate = useCallback(
    (next: SearchFilters) => {
      const url = searchUrl(next, basePath);
      startTransition(() => router.push(url, { scroll: false }));
    },
    [basePath, router],
  );
  const apply = useCallback((patch: Partial<SearchFilters>) => navigate({ ...filters, page: 1, ...patch }), [filters, navigate]);

  // Clear UI state that no longer applies after a new search
  useEffect(() => {
    setPendingBbox(null);
    if (selected && !markers.some((m) => m.id === selected)) setSelected(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers]);

  useEffect(() => {
    if (!fullMap) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFullMap(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [fullMap]);

  const lookup = useMemo(
    () => ({
      localities: new Map(localities.map((l) => [l.slug, l.name])),
      categories: new Map(categories.map((c) => [c.slug, c.name])),
      amenities: new Map(amenities.map((a) => [a.slug, a.name])),
    }),
    [localities, categories, amenities],
  );
  // Localities and the search point are already shown as chips inside the locality picker.
  const chips = activeFilterChips(filters, lookup).filter((c) => !c.key.startsWith("loc:"));
  const advancedCount = countAdvancedFilters(filters);

  // Re-fit the map only when the search itself changes — not when the user pans (bbox).
  const fitKey = filters.bbox ? "bbox" : toQueryString({ ...filters, page: 1, sort: "recent", view: undefined });
  const focus = useMemo(() => {
    const first = localities.find((l) => l.slug === filters.loc[0]);
    return first ? { lat: first.lat, lng: first.lng, zoom: 14 } : null;
  }, [localities, filters.loc]);
  const radius = filters.lat != null && filters.lng != null ? { lat: filters.lat, lng: filters.lng, km: filters.radius ?? 3 } : null;
  const selectedMarker = markers.find((m) => m.id === selected) ?? null;

  const onMove = (bbox: BBox, byUser: boolean) => {
    if (!byUser) return;
    if (moveTimer.current) clearTimeout(moveTimer.current);
    if (searchOnMove) {
      moveTimer.current = setTimeout(() => apply({ bbox, loc: [], lat: undefined, lng: undefined, radius: undefined, place: undefined }), 450);
    } else setPendingBbox(bbox);
  };

  const nearMe = () => {
    if (!("geolocation" in navigator)) return toast("Location is not available in this browser.", "error");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLoc(p);
        apply({ lat: p.lat, lng: p.lng, radius: filters.radius ?? 3, place: "your location", loc: [], bbox: undefined });
      },
      (err) => {
        setLocating(false);
        toast(err.code === err.PERMISSION_DENIED ? "Location permission was denied." : "Couldn't get your location.", "error");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  const purposeForBudget: Purpose = filters.purpose ?? "sale";
  const budgetValue = (() => {
    if (filters.minPrice == null && filters.maxPrice == null) return "";
    const i = BUDGETS[purposeForBudget].findIndex((b) => b.min === filters.minPrice && b.max === filters.maxPrice);
    return i >= 0 ? String(i) : "custom";
  })();
  const groups: Record<string, string> = { residential: "Residential", commercial: "Commercial", land: "Land", other: "Other" };

  /* ── Toolbar ─────────────────────────────────────────────────────────── */
  const toolbar = (
    <div className={cn("flex flex-col gap-2.5", layout === "page" && "lg:flex-row lg:items-center")}>
      <LocalityPicker
        className="min-w-0 flex-1"
        localities={localities}
        selected={filters.loc}
        onChange={(loc) => apply({ loc, bbox: undefined, lat: loc.length ? undefined : filters.lat, lng: loc.length ? undefined : filters.lng, radius: loc.length ? undefined : filters.radius, place: loc.length ? undefined : filters.place })}
        place={filters.place && filters.lat != null ? filters.place : null}
        onPlace={(p) => apply({ lat: p.lat, lng: p.lng, radius: filters.radius ?? 2, place: p.label.split(",")[0], loc: [], bbox: undefined })}
        onClearPlace={() => apply({ lat: undefined, lng: undefined, radius: undefined, place: undefined })}
      />
      <div className="scrollbar-none -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5">
        <div className="flex shrink-0 rounded-xl border border-line bg-s1 p-1" role="radiogroup" aria-label="Listing purpose">
          {([undefined, "sale", "rent", "lease"] as (Purpose | undefined)[]).map((p) => (
            <button
              key={p ?? "all"}
              role="radio"
              aria-checked={filters.purpose === p}
              onClick={() => apply({ purpose: p, sale: p === "sale" ? filters.sale : undefined, minPrice: undefined, maxPrice: undefined })}
              className={cn(
                "h-8 rounded-lg px-3 text-sm font-semibold transition",
                filters.purpose === p ? "bg-mint text-on" : "text-muted hover:text-fg",
              )}
            >
              {p ? PURPOSE_LABEL[p] : "All"}
            </button>
          ))}
        </div>
        <select
          aria-label="Property type"
          className="input h-10 w-auto shrink-0 py-0 text-sm font-semibold"
          value={filters.type.length > 1 ? "__multi" : (filters.type[0] ?? "")}
          onChange={(e) => apply({ type: e.target.value ? [e.target.value] : [] })}
        >
          <option value="">All property types</option>
          {filters.type.length > 1 && <option value="__multi">{filters.type.length} types selected</option>}
          {Object.entries(groups).map(([g, label]) => (
            <optgroup key={g} label={label}>
              {categories
                .filter((c) => c.group === g)
                .map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.pluralName}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <select
          aria-label="Budget"
          className="input h-10 w-auto shrink-0 py-0 text-sm font-semibold"
          value={budgetValue}
          onChange={(e) => {
            const b = BUDGETS[purposeForBudget][Number(e.target.value)];
            apply(e.target.value === "" || !b ? { minPrice: undefined, maxPrice: undefined } : { minPrice: b.min, maxPrice: b.max });
          }}
        >
          <option value="">Any budget</option>
          {budgetValue === "custom" && <option value="custom">Custom budget</option>}
          {BUDGETS[purposeForBudget].map((b, i) => (
            <option key={b.label} value={i}>
              {b.label}
            </option>
          ))}
        </select>
        <select
          aria-label="BHK"
          className="input h-10 w-auto shrink-0 py-0 text-sm font-semibold"
          value={filters.bhk.length === 1 ? String(filters.bhk[0]) : filters.bhk.length ? "multi" : ""}
          onChange={(e) => apply({ bhk: e.target.value ? [Number(e.target.value)] : [] })}
        >
          <option value="">Any BHK</option>
          {filters.bhk.length > 1 && <option value="multi">{filters.bhk.join(", ")} BHK</option>}
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n === 5 ? "5+ BHK" : `${n} BHK`}
            </option>
          ))}
        </select>
        <button className="btn btn-dark h-10 shrink-0 px-3.5 text-sm" onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal size={16} /> Filters
          {advancedCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-mint text-[11px] font-bold text-on">{advancedCount}</span>}
        </button>
      </div>
    </div>
  );

  const chipRow = chips.length > 0 && (
    <div className="scrollbar-none -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 py-0.5" aria-label="Active filters">
      {chips.map((c) => (
        <button
          key={c.key}
          onClick={() => apply(c.patch)}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-line bg-s1 pl-3 pr-2 text-xs font-semibold transition hover:border-danger hover:text-danger"
          aria-label={`Remove filter: ${c.label}`}
        >
          {c.label} <X size={13} />
        </button>
      ))}
      <button className="h-8 shrink-0 px-2 text-xs font-bold text-accent hover:underline" onClick={() => navigate(clearedFilters(filters))}>
        Clear all
      </button>
    </div>
  );

  const resultHeader = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className={cn("font-extrabold", layout === "map" ? "text-lg" : "text-2xl sm:text-[1.75rem]")}>{heading}</h1>
        <p className="mt-0.5 text-sm text-muted" aria-live="polite">
          {isPending ? "Updating results…" : `${formatNumber(result.total)} ${result.total === 1 ? "property" : "properties"} found`}
          {markers.length < result.total && !isPending && ` · ${markers.length} shown on map`}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor="sort">
          Sort by
        </label>
        <select id="sort" className="input h-9 w-auto py-0 text-sm" value={filters.sort} onChange={(e) => apply({ sort: e.target.value as SortValue })}>
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {layout === "page" && (
          <div className="hidden rounded-xl border border-line bg-s1 p-1 sm:flex" role="radiogroup" aria-label="View">
            {(
              [
                ["split", "Map + list", Columns2],
                ["list", "List only", List],
                ["map", "Map only", MapIcon],
              ] as const
            ).map(([v, label, Icon]) => (
              <button
                key={v}
                role="radio"
                aria-checked={view === v}
                title={label}
                aria-label={label}
                onClick={() => (v === "map" ? router.push(searchUrl({ ...filters, view: undefined, page: 1 }, "/map")) : apply({ view: v, page: filters.page }))}
                className={cn("grid size-7 place-items-center rounded-lg", view === v ? "bg-mint text-on" : "text-muted hover:text-fg")}
              >
                <Icon size={16} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  /* ── Map block ───────────────────────────────────────────────────────── */
  const mapBlock = (
    <div
      className={cn(
        "relative overflow-hidden bg-s2",
        fullMap ? "fixed inset-x-0 bottom-0 top-16 z-[1040]" : layout === "map" ? "h-full" : "h-[300px] rounded-3xl border border-line sm:h-[420px] lg:h-[460px]",
      )}
    >
      <PropertyMap
        markers={markers}
        fitKey={fitKey}
        focus={focus}
        boundaries={boundaries}
        radius={radius}
        userLocation={userLoc}
        activeId={hovered}
        selectedId={selected}
        onSelect={setSelected}
        onMove={onMove}
      />

      {/* Top controls (left of the zoom buttons): search options, then one-tap property types */}
      <div className="pointer-events-none absolute left-3 right-14 top-3 z-[500] flex flex-col items-start gap-2">
        <div className="flex flex-wrap items-start gap-2">
          <label className="pointer-events-auto inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-line bg-s1/95 px-3 text-xs font-semibold shadow-sm backdrop-blur">
            <input type="checkbox" className="accent-[#0E6B5C]" checked={searchOnMove} onChange={(e) => setSearchOnMove(e.target.checked)} />
            <span className="hidden sm:inline">Search as I move the map</span>
            <span className="sm:hidden">Search on move</span>
          </label>
          <button
            className="pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-s1/95 px-3 text-xs font-semibold shadow-sm backdrop-blur hover:bg-s1"
            onClick={nearMe}
            disabled={locating}
          >
            {locating ? <Spinner size={14} /> : <LocateFixed size={14} />} Near me
          </button>
        </div>
        <MapTypeFilter filters={filters} apply={apply} categories={categories} />
      </div>

      {radius && (
        <div className="absolute bottom-3 left-3 z-[500] flex items-center gap-1 rounded-full border border-line bg-s1/95 p-1 shadow-sm backdrop-blur" role="radiogroup" aria-label="Search radius">
          {[1, 2, 3, 5, 10].map((km) => (
            <button
              key={km}
              role="radio"
              aria-checked={radius.km === km}
              onClick={() => apply({ radius: km })}
              className={cn("h-7 rounded-full px-2.5 text-xs font-bold", radius.km === km ? "bg-coral text-on" : "text-muted hover:text-fg")}
            >
              {km} km
            </button>
          ))}
        </div>
      )}

      {pendingBbox && !searchOnMove && (
        <div className="absolute left-1/2 top-[104px] z-[500] -translate-x-1/2">
          <button
            className="btn btn-dark btn-sm rounded-full shadow-[var(--shadow-lift)]"
            onClick={() => apply({ bbox: pendingBbox, loc: [], lat: undefined, lng: undefined, radius: undefined, place: undefined })}
          >
            <Search size={15} /> Search this area
          </button>
        </div>
      )}

      {isPending && (
        <div className="absolute left-1/2 top-[104px] z-[500] inline-flex -translate-x-1/2 items-center gap-2 rounded-full bg-s1 px-3 py-1.5 text-xs font-semibold shadow">
          <Spinner size={14} /> Updating
        </div>
      )}

      {!radius && (
        <div className="absolute bottom-3 left-3 z-[400] hidden items-center gap-3 rounded-full border border-line bg-s1/95 px-3 py-1.5 text-[11px] font-semibold shadow-sm backdrop-blur sm:flex" aria-hidden>
          <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-mint" /> Buy</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-coral" /> Rent</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-[#16302D] ring-1 ring-white/50" /> Lease</span>
        </div>
      )}

      {markers.length === 0 && !isPending && (
        <div className="pointer-events-none absolute inset-0 z-[400] grid place-items-center">
          <p className="rounded-full bg-s1/95 px-4 py-2 text-sm font-semibold shadow">No matching properties in this area</p>
        </div>
      )}

      {selectedMarker && (
        <div className={cn("pointer-events-none absolute inset-x-3 z-[600] flex justify-center sm:justify-start", radius ? "bottom-14" : "bottom-3 sm:bottom-12")}>
          <MapPreviewCard m={selectedMarker} onClose={() => setSelected(null)} onSchedule={() => setVisitFor(selectedMarker)} />
        </div>
      )}

      {layout === "page" && (
        <button
          className="absolute bottom-3 right-3 z-[500] grid size-10 place-items-center rounded-xl border border-line bg-s1 shadow-sm sm:hidden"
          onClick={() => setFullMap((v) => !v)}
          aria-label={fullMap ? "Exit full-screen map" : "Full-screen map"}
        >
          {fullMap ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
      )}
      {fullMap && (
        <button className="btn btn-dark absolute bottom-16 left-1/2 z-[600] -translate-x-1/2 rounded-full shadow-lg" onClick={() => setFullMap(false)}>
          <List size={16} /> Show list ({formatNumber(result.total)})
        </button>
      )}
    </div>
  );

  /* ── Results ─────────────────────────────────────────────────────────── */
  const results =
    result.items.length === 0 ? (
      <EmptyState
        icon={<House size={26} />}
        title="No properties match these filters"
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <button className="btn btn-primary" onClick={() => navigate(clearedFilters(filters))}>
              Clear all filters
            </button>
            {(filters.bbox || filters.lat != null) && (
              <button className="btn btn-outline" onClick={() => apply({ bbox: undefined, lat: undefined, lng: undefined, radius: undefined, place: undefined })}>
                Search all of Vizag
              </button>
            )}
          </div>
        }
      >
        Try removing a filter, widening your budget or choosing a nearby locality. New listings are added after review, so check back soon.
      </EmptyState>
    ) : (
      <div
        className={cn(
          "grid gap-5 transition-opacity",
          isPending && "pointer-events-none opacity-50",
          layout === "map" ? "sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3",
        )}
      >
        {result.items.map((p, i) => (
          <PropertyCard key={p.id} p={p} priority={i < 3} onHover={view !== "list" ? setHovered : undefined} highlighted={selected === p.id} />
        ))}
      </div>
    );

  const pagination = (
    <Pagination page={result.page} pages={result.pages} hrefFor={(page) => searchUrl({ ...filters, page }, basePath)} />
  );

  const modals = (
    <>
      <FilterPanel open={filtersOpen} onClose={() => setFiltersOpen(false)} filters={filters} onApply={navigate} categories={categories} amenities={amenities} />
      <VisitBookingModal
        property={visitFor ? { id: visitFor.id, title: visitFor.title, localityName: visitFor.localityName } : null}
        open={Boolean(visitFor)}
        onClose={() => setVisitFor(null)}
      />
    </>
  );

  if (layout === "map") {
    return (
      <div className="relative flex h-[calc(100dvh-4rem)] min-h-[520px]">
        <aside className={cn("flex w-full flex-col border-r border-line bg-bg lg:w-[480px] xl:w-[560px]", fullMap && "hidden")}>
          <div className="space-y-2.5 border-b border-line p-4">
            {toolbar}
            {chipRow}
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {resultHeader}
            <div className="mt-4">{isPending && !result.items.length ? <PropertyCardSkeleton /> : results}</div>
            {pagination}
          </div>
        </aside>
        <div className={cn("relative flex-1", fullMap ? "block" : "hidden lg:block")}>{mapBlock}</div>
        {!fullMap && (
          <button className="btn btn-dark fixed bottom-5 left-1/2 z-[1000] -translate-x-1/2 rounded-full shadow-lg lg:hidden" onClick={() => setFullMap(true)}>
            <MapIcon size={16} /> Show map
          </button>
        )}
        {modals}
      </div>
    );
  }

  return (
    <div className="container-page pb-6 pt-5">
      <div className="sticky top-16 z-[900] -mx-4 space-y-2.5 border-b border-line/60 bg-bg/90 px-4 pb-3 pt-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {toolbar}
        {chipRow}
      </div>
      <div className="mt-5">{resultHeader}</div>
      {intro && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">{intro}</p>}
      {view !== "list" && <div className="mt-5">{mapBlock}</div>}
      <div className="mt-6">{results}</div>
      {pagination}
      {modals}
    </div>
  );
}
