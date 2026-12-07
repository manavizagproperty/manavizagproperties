"use client";

import {
  Building,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Eye,
  House,
  KeyRound,
  LandPlot,
  LocateFixed,
  Navigation,
  Save,
  Search,
  Store,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AREA_TO_SQFT, AREA_UNIT_LABEL, AREA_UNIT_SHORT, FACING_LABEL, FURNISHING_LABEL, LISTED_BY_LABEL, PARKING_LABEL, USAGE_LABEL } from "@/lib/constants";
import { api, ApiError, errorMessage } from "@/lib/client/api";
import { cn, formatINR, formatPrice, normalizePhone, propertyHref } from "@/lib/format";
import { FIELD_STEP, isLandCategory } from "@/lib/validation/listing";
import { OtpVerify } from "../auth/otp-verify";
import { LocationPicker } from "../map/dynamic";
import { useToast } from "../providers";
import { Field, Spinner } from "../ui/misc";
import { Modal } from "../ui/modal";
import { DocumentUploader, ImageUploader, VideoUploader, type DocItem, type MediaItem } from "./media-uploader";

type N = number | null;
export interface WizardData {
  purpose: "" | "sale" | "rent" | "lease";
  saleType: "" | "new" | "resale";
  categorySlug: string;
  title: string;
  description: string;
  bhk: N;
  bathrooms: N;
  balconies: N;
  builtUpArea: N;
  carpetArea: N;
  plotArea: N;
  plotAreaUnit: "sqft" | "sqyd" | "sqm" | "acre";
  floorNumber: N;
  totalFloors: N;
  furnishing: string;
  facing: string;
  parking: string;
  parkingCount: N;
  possessionStatus: string;
  possessionDate: string;
  ageYears: N;
  gatedCommunity: boolean;
  amenities: string[];
  price: N;
  priceNegotiable: boolean;
  securityDeposit: N;
  maintenanceCharges: N;
  availableFrom: string;
  leaseDurationMonths: N;
  advanceAmount: N;
  propertyUsage: string;
  localitySlug: string;
  addressLine: string;
  pinCode: string;
  lat: N;
  lng: N;
  showExactAddress: boolean;
  photos: MediaItem[];
  floorPlans: MediaItem[];
  videoUrl: string | null;
  virtualTourUrl: string;
  documents: DocItem[];
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  listedBy: "owner" | "agent" | "builder";
  showPhone: boolean;
}

export const EMPTY_WIZARD: WizardData = {
  purpose: "",
  saleType: "",
  categorySlug: "",
  title: "",
  description: "",
  bhk: null,
  bathrooms: null,
  balconies: null,
  builtUpArea: null,
  carpetArea: null,
  plotArea: null,
  plotAreaUnit: "sqyd",
  floorNumber: null,
  totalFloors: null,
  furnishing: "",
  facing: "",
  parking: "",
  parkingCount: null,
  possessionStatus: "",
  possessionDate: "",
  ageYears: null,
  gatedCommunity: false,
  amenities: [],
  price: null,
  priceNegotiable: false,
  securityDeposit: null,
  maintenanceCharges: null,
  availableFrom: "",
  leaseDurationMonths: null,
  advanceAmount: null,
  propertyUsage: "",
  localitySlug: "",
  addressLine: "",
  pinCode: "",
  lat: null,
  lng: null,
  showExactAddress: false,
  photos: [],
  floorPlans: [],
  videoUrl: null,
  virtualTourUrl: "",
  documents: [],
  contactName: "",
  contactPhone: "",
  contactEmail: "",
  listedBy: "owner",
  showPhone: false,
};

interface Cat {
  slug: string;
  name: string;
  group: string;
  hasBedrooms: boolean;
}
interface Loc {
  slug: string;
  name: string;
  lat: number;
  lng: number;
  pinCode: string | null;
}

const STEPS = ["Purpose", "Property type", "Details", "Pricing", "Location", "Photos & documents", "Owner details", "Preview & submit"];
const DRAFT_KEY = "mvp-listing-draft";

function NumField({ label, value, onChange, suffix, error, hint, id, required }: { label: string; value: N; onChange: (v: N) => void; suffix?: string; error?: string; hint?: string; id: string; required?: boolean }) {
  return (
    <Field label={label} htmlFor={id} error={error} hint={hint} required={required}>
      <div className="relative">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          className="input pr-16"
          value={value ?? ""}
          aria-invalid={Boolean(error)}
          onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-subtle">{suffix}</span>}
      </div>
    </Field>
  );
}

function Choice({ selected, onClick, icon, title, text }: { selected: boolean; onClick: () => void; icon?: React.ReactNode; title: string; text?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "relative flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition",
        selected ? "border-accent bg-mint/25" : "border-line bg-s1 hover:border-subtle",
      )}
    >
      {icon && <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", selected ? "bg-mint text-on" : "bg-s2 text-accent")}>{icon}</span>}
      <span>
        <span className="block font-bold">{title}</span>
        {text && <span className="mt-0.5 block text-sm text-muted">{text}</span>}
      </span>
      {selected && <CircleCheck size={20} className="absolute right-3 top-3 text-accent" />}
    </button>
  );
}

function Chips<T extends string | number>({ options, value, onChange, label }: { options: { v: T; l: string }[]; value: T | null | ""; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={String(o.v)} type="button" role="radio" aria-checked={value === o.v} aria-pressed={value === o.v} className="chip" onClick={() => onChange(o.v)}>
          {o.l}
        </button>
      ))}
    </div>
  );
}

export function ListingWizard({
  mode,
  propertyId: initialId,
  initial,
  status,
  categories,
  localities,
  amenities,
  user,
  adminEditing,
}: {
  mode: "create" | "edit";
  propertyId?: string;
  initial?: WizardData;
  status?: string;
  categories: Cat[];
  localities: Loc[];
  amenities: { slug: string; name: string }[];
  user: { name: string; phone: string | null; phoneVerified: boolean; email: string | null };
  adminEditing?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [d, setD] = useState<WizardData>(
    initial ?? { ...EMPTY_WIZARD, contactName: user.name, contactPhone: user.phone?.replace("+91", "") ?? "", contactEmail: user.email ?? "" },
  );
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [token, setToken] = useState<string | null>(null);
  const [propertyId, setPropertyId] = useState(initialId);
  const [busy, setBusy] = useState<null | "draft" | "submit">(null);
  const [restored, setRestored] = useState(false);
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState(mode === "edit");
  const [done, setDone] = useState<null | { listingCode: string; slug: string; status: string }>(null);
  const [geoQuery, setGeoQuery] = useState("");
  const [geoResults, setGeoResults] = useState<{ label: string; lat: number; lng: number }[] | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const originalPhone = useRef(initial?.contactPhone ?? null);

  // Restore / autosave a local draft for new listings
  useEffect(() => {
    if (mode !== "create") return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { data: WizardData; step: number };
        setD({ ...EMPTY_WIZARD, ...saved.data });
        setStep(Math.min(saved.step ?? 0, STEPS.length - 1));
        setRestored(true);
      }
    } catch {}
  }, [mode]);
  useEffect(() => {
    if (mode !== "create" || done) return;
    const id = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ data: d, step }));
      } catch {}
    }, 400);
    return () => clearTimeout(id);
  }, [d, step, mode, done]);

  const set = (patch: Partial<WizardData>) => {
    setD((prev) => ({ ...prev, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      Object.keys(patch).forEach((k) => delete next[k]);
      return next;
    });
  };

  const cat = categories.find((c) => c.slug === d.categorySlug);
  const group = cat?.group ?? "residential";
  const isLand = group === "land" || d.categorySlug.endsWith("plot");
  const hasBedrooms = Boolean(cat?.hasBedrooms);
  const isUnit = ["apartment", "office-space", "shop"].includes(d.categorySlug);
  const loc = localities.find((l) => l.slug === d.localitySlug);
  const phone = normalizePhone(d.contactPhone);
  const phoneVerified =
    Boolean(adminEditing) ||
    Boolean(token) ||
    Boolean(phone && user.phoneVerified && user.phone === phone) ||
    Boolean(mode === "edit" && phone && originalPhone.current && normalizePhone(originalPhone.current) === phone);

  const areaSqft = d.builtUpArea ?? (d.plotArea ? Math.round(d.plotArea * AREA_TO_SQFT[d.plotAreaUnit]) : null);
  const perSqft = d.purpose === "sale" && d.price && areaSqft ? Math.round(d.price / areaSqft) : null;
  // Plots and land are quoted per unit of plot area (e.g. per sq. yard), the way sellers price them.
  const landRate = isLand && d.purpose === "sale" && d.price && d.plotArea ? Math.round(d.price / d.plotArea) : null;

  const validate = (s: number): Record<string, string> => {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (!d.purpose) e.purpose = "Choose whether you want to sell, rent or lease.";
    }
    if (s === 1 && !d.categorySlug) e.categorySlug = "Choose a property type.";
    if (s === 1 && d.purpose === "sale" && d.categorySlug && !isLand && !d.saleType) e.saleType = "Go back one step and choose new or resale.";
    if (s === 2) {
      if (d.title.trim().length < 10) e.title = "Write a title of at least 10 characters.";
      if (d.description.trim().length < 40) e.description = "Describe the property in at least 40 characters.";
      if (hasBedrooms && d.bhk == null) e.bhk = "Select the BHK configuration.";
      if (!isLand && !d.builtUpArea && !d.plotArea) e.builtUpArea = "Enter the built-up area.";
      if (isLand && !d.plotArea) e.plotArea = "Enter the plot / land area.";
      if (d.carpetArea && d.builtUpArea && d.carpetArea > d.builtUpArea) e.carpetArea = "Carpet area can't exceed built-up area.";
      if (d.floorNumber != null && d.totalFloors != null && d.floorNumber > d.totalFloors) e.floorNumber = "Floor can't be above the total floors.";
    }
    if (s === 3) {
      if (!d.price || d.price <= 0) e.price = d.purpose === "sale" ? "Enter the expected selling price." : "Enter the monthly amount.";
      if (d.purpose === "lease" && !d.leaseDurationMonths) e.leaseDurationMonths = "Enter the lease duration.";
    }
    if (s === 4) {
      if (!d.localitySlug) e.localitySlug = "Choose the locality.";
      if (d.pinCode && !/^\d{6}$/.test(d.pinCode)) e.pinCode = "PIN code must be 6 digits.";
      if (d.lat == null || d.lng == null) e.lat = "Place the property on the map (click the map or use “Use locality centre”).";
    }
    if (s === 5 && !d.photos.length) e.images = "Add at least one photo of the property.";
    if (s === 6) {
      if (d.contactName.trim().length < 2) e.contactName = "Enter the contact name.";
      if (!phone) e.contactPhone = "Enter a valid 10-digit mobile number.";
      else if (!phoneVerified) e.contactVerificationToken = "Verify this mobile number with the OTP.";
      if (d.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contactEmail)) e.contactEmail = "Enter a valid email.";
    }
    return e;
  };

  const goto = (s: number) => {
    setStep(s);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const next = () => {
    const e = validate(step);
    setErrors(e);
    if (Object.keys(e).length) {
      toast(Object.values(e)[0], "error");
      return;
    }
    goto(Math.min(step + 1, STEPS.length - 1));
  };

  const payload = () => ({
    purpose: d.purpose || "sale",
    saleType: d.purpose === "sale" && !isLand ? d.saleType || null : null,
    categorySlug: d.categorySlug,
    listedBy: d.listedBy,
    title: d.title.trim(),
    description: d.description.trim(),
    bhk: hasBedrooms ? d.bhk : null,
    bedrooms: hasBedrooms ? d.bhk : null,
    bathrooms: d.bathrooms,
    balconies: hasBedrooms ? d.balconies : null,
    builtUpArea: isLand ? null : d.builtUpArea,
    carpetArea: isLand ? null : d.carpetArea,
    plotArea: d.plotArea,
    plotAreaUnit: d.plotArea ? d.plotAreaUnit : null,
    floorNumber: isLand ? null : d.floorNumber,
    totalFloors: isLand ? null : d.totalFloors,
    furnishing: isLand ? null : d.furnishing || null,
    facing: d.facing || null,
    parking: d.parking || null,
    parkingCount: d.parkingCount,
    ageYears: d.ageYears,
    possessionStatus: d.possessionStatus || null,
    possessionDate: d.possessionDate || null,
    gatedCommunity: d.gatedCommunity,
    amenities: d.amenities,
    price: d.price ?? 0,
    priceNegotiable: d.priceNegotiable,
    securityDeposit: d.securityDeposit,
    maintenanceCharges: d.maintenanceCharges,
    availableFrom: d.availableFrom || null,
    leaseDurationMonths: d.leaseDurationMonths,
    advanceAmount: d.advanceAmount,
    propertyUsage: d.propertyUsage || null,
    localitySlug: d.localitySlug || localities[0]?.slug,
    addressLine: d.addressLine || null,
    pinCode: d.pinCode || null,
    lat: d.lat,
    lng: d.lng,
    showExactAddress: d.showExactAddress,
    images: [...d.photos, ...d.floorPlans.map((f) => ({ ...f, kind: "floor_plan" as const }))],
    videoUrl: d.videoUrl,
    virtualTourUrl: d.virtualTourUrl || null,
    documents: d.documents,
    contactName: d.contactName.trim(),
    contactPhone: phone ?? "",
    contactEmail: d.contactEmail || null,
    showPhone: d.showPhone,
    contactVerificationToken: token,
  });

  const save = async (action: "draft" | "submit") => {
    if (action === "draft" && (!d.purpose || !d.categorySlug || !d.localitySlug)) {
      toast("Choose the purpose, property type and locality before saving a draft.", "error");
      if (!d.purpose) goto(0);
      else if (!d.categorySlug) goto(1);
      else goto(4);
      return;
    }
    if (action === "submit") {
      for (let s = 0; s < 7; s++) {
        const e = validate(s);
        if (Object.keys(e).length) {
          setErrors(e);
          goto(s);
          toast(Object.values(e)[0], "error");
          return;
        }
      }
      if (!confirm) {
        toast("Please confirm the declaration before submitting.", "error");
        return;
      }
    }
    setBusy(action);
    try {
      const res = propertyId
        ? await api<{ id: string; listingCode: string; slug: string; status: string }>(`/api/properties/${propertyId}`, {
            method: "PATCH",
            body: { data: payload(), action: action === "draft" ? "save" : "submit" },
          })
        : await api<{ id: string; listingCode: string; slug: string; status: string }>("/api/properties", { body: { data: payload(), action } });
      setPropertyId(res.id);
      if (mode === "create") localStorage.removeItem(DRAFT_KEY);
      if (action === "draft") {
        toast(mode === "edit" ? "Changes saved." : "Draft saved to your account. You can finish it any time from My Listings.", "success");
        router.refresh();
      } else {
        setDone({ listingCode: res.listingCode, slug: res.slug, status: res.status });
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (e) {
      if (e instanceof ApiError && typeof e.data.field === "string") {
        const field = e.data.field;
        setErrors({ [field === "images" ? "images" : field]: e.message });
        if (FIELD_STEP[field] != null) goto(FIELD_STEP[field]);
      }
      toast(errorMessage(e), "error");
    } finally {
      setBusy(null);
    }
  };

  const searchAddress = async () => {
    if (geoQuery.trim().length < 3) return;
    try {
      const r = await api<{ results: { label: string; lat: number; lng: number }[] }>(`/api/geocode?q=${encodeURIComponent(geoQuery)}`);
      setGeoResults(r.results);
      if (!r.results.length) toast("No matching address found. Drop the pin on the map instead.", "info");
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  };

  const useMyLocation = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => set({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }),
      () => toast("Couldn't get your location.", "error"),
      { enableHighAccuracy: true, timeout: 12000 },
    );

  const mapCenter = useMemo(
    () => (d.lat != null && d.lng != null ? { lat: d.lat, lng: d.lng, zoom: 16 } : loc ? { lat: loc.lat, lng: loc.lng, zoom: 15 } : { lat: 17.73, lng: 83.31, zoom: 12 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loc?.slug],
  );

  /* ── Success ─────────────────────────────────────────────── */
  if (done) {
    const live = done.status === "approved";
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-mint text-on">
          <Check size={30} />
        </div>
        <h2 className="mt-5 text-2xl font-extrabold">{live ? "Changes saved — your listing is live" : "Submitted for review"}</h2>
        <p className="mt-2 text-muted">
          {live
            ? "Price and availability updates are visible immediately."
            : "Our team reviews every listing before it appears in search. We'll notify you as soon as it's approved — usually within one working day."}
        </p>
        <p className="mt-4 inline-block rounded-xl bg-s2 px-4 py-2 font-mono font-bold">Listing ID: {done.listingCode}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href={propertyHref(done)} className="btn btn-primary">
            <Eye size={17} /> View listing
          </Link>
          <Link href="/dashboard/listings" className="btn btn-outline">
            Go to My Listings
          </Link>
        </div>
      </div>
    );
  }

  const groupIcon = (g: string) =>
    g === "commercial" ? <Store size={20} /> : g === "land" ? <LandPlot size={20} /> : g === "other" ? <Building size={20} /> : <House size={20} />;

  return (
    <div ref={topRef} className="scroll-mt-24">
      {restored && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-s2 px-4 py-3 text-sm">
          <Save size={16} className="text-accent" /> We restored the listing you were working on.
          <button
            className="ml-auto font-semibold text-accent hover:underline"
            onClick={() => {
              localStorage.removeItem(DRAFT_KEY);
              setD({ ...EMPTY_WIZARD, contactName: user.name, contactPhone: user.phone?.replace("+91", "") ?? "", contactEmail: user.email ?? "" });
              setStep(0);
              setRestored(false);
            }}
          >
            Start over
          </button>
        </div>
      )}
      {mode === "edit" && status === "approved" && (
        <p className="mb-4 rounded-2xl border border-line bg-s1 px-4 py-3 text-sm text-muted">
          This listing is live. Price and availability changes go live immediately; changes to the title, description, photos, location or specifications are
          reviewed again before they appear.
        </p>
      )}

      {/* Progress */}
      <nav aria-label="Listing steps" className="mb-6">
        <ol className="scrollbar-none flex gap-1.5 overflow-x-auto pb-1">
          {STEPS.map((s, i) => (
            <li key={s} className="shrink-0">
              <button
                type="button"
                onClick={() => (i < step || mode === "edit" ? goto(i) : undefined)}
                aria-current={i === step ? "step" : undefined}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition",
                  i === step ? "border-fg bg-fg text-bg" : i < step ? "border-mint bg-mint/40 text-fg" : "border-line text-subtle",
                  (i < step || mode === "edit") && "cursor-pointer",
                )}
              >
                <span className={cn("grid size-5 place-items-center rounded-full text-[10px]", i === step ? "bg-bg/20" : i < step ? "bg-mint" : "bg-s2")}>
                  {i < step ? <Check size={11} /> : i + 1}
                </span>
                {s}
              </button>
            </li>
          ))}
        </ol>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-s3">
          <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </nav>

      <div className="card p-5 sm:p-8">
        <h2 className="text-xl font-extrabold sm:text-2xl">
          <span className="mr-2 text-subtle">{step + 1}.</span>
          {STEPS[step]}
        </h2>
        <div className="mt-6 animate-fade-up" key={step}>
          {/* Step 1 — Purpose */}
          {step === 0 && (
            <div className="space-y-6">
              <div className="grid gap-3 sm:grid-cols-3">
                <Choice selected={d.purpose === "sale"} onClick={() => set({ purpose: "sale" })} icon={<Tag size={20} />} title="Sell" text="Find a buyer for your property" />
                <Choice selected={d.purpose === "rent"} onClick={() => set({ purpose: "rent", saleType: "" })} icon={<KeyRound size={20} />} title="Rent" text="Find tenants — monthly rent" />
                <Choice selected={d.purpose === "lease"} onClick={() => set({ purpose: "lease", saleType: "" })} icon={<CalendarClock size={20} />} title="Lease" text="Long-term lease with advance" />
              </div>
              {errors.purpose && <p className="text-sm font-medium text-danger">{errors.purpose}</p>}
              {d.purpose === "sale" && (
                <div>
                  <p className="field-label">Is this a new or resale property? <span className="font-normal text-subtle">(skip this for plots and land)</span></p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Choice selected={d.saleType === "new"} onClick={() => set({ saleType: "new" })} title="New property" text="First sale — from a builder or a new construction" />
                    <Choice selected={d.saleType === "resale"} onClick={() => set({ saleType: "resale" })} title="Resale property" text="Previously owned or occupied" />
                  </div>
                  {errors.saleType && <p className="mt-2 text-sm font-medium text-danger">{errors.saleType}</p>}
                </div>
              )}
            </div>
          )}

          {/* Step 2 — Type */}
          {step === 1 && (
            <div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((c) => (
                  <Choice key={c.slug} selected={d.categorySlug === c.slug} onClick={() => set({ categorySlug: c.slug, ...(isLandCategory(c) ? { saleType: "" } : {}) })} icon={groupIcon(c.group)} title={c.name} text={c.group[0].toUpperCase() + c.group.slice(1)} />
                ))}
              </div>
              {errors.categorySlug && <p className="mt-3 text-sm font-medium text-danger">{errors.categorySlug}</p>}
            </div>
          )}

          {/* Step 3 — Details */}
          {step === 2 && (
            <div className="space-y-6">
              <Field label="Property title" htmlFor="w-title" error={errors.title} hint={`${d.title.length}/150 · e.g. “3 BHK East-Facing Apartment near Beach Road”`} required>
                <div className="flex gap-2">
                  <input id="w-title" className="input" maxLength={150} value={d.title} aria-invalid={Boolean(errors.title)} onChange={(e) => set({ title: e.target.value })} />
                  <button
                    type="button"
                    className="btn btn-outline shrink-0"
                    onClick={() =>
                      set({
                        title: `${hasBedrooms && d.bhk ? `${d.bhk} BHK ` : ""}${cat?.name.split(" /")[0] ?? "Property"}${d.purpose === "sale" ? " for Sale" : d.purpose === "rent" ? " for Rent" : " for Lease"}${loc ? ` in ${loc.name}` : ""}`,
                      })
                    }
                  >
                    Suggest
                  </button>
                </div>
              </Field>
              <Field label="Description" htmlFor="w-desc" error={errors.description} hint={`${d.description.length}/5000 · Highlight layout, condition, nearby schools, transport and what makes it special.`} required>
                <textarea id="w-desc" className="input" rows={6} maxLength={5000} value={d.description} aria-invalid={Boolean(errors.description)} onChange={(e) => set({ description: e.target.value })} />
              </Field>

              {hasBedrooms && (
                <div className="grid gap-5 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <p className="field-label">
                      BHK configuration<span className="text-danger">*</span>
                    </p>
                    <Chips label="BHK" value={d.bhk} onChange={(bhk) => set({ bhk })} options={[1, 2, 3, 4, 5, 6].map((n) => ({ v: n, l: n === 6 ? "6+ BHK" : `${n} BHK` }))} />
                    {errors.bhk && <p className="mt-1.5 text-xs font-medium text-danger">{errors.bhk}</p>}
                  </div>
                  <NumField id="w-bath" label="Bathrooms" value={d.bathrooms} onChange={(bathrooms) => set({ bathrooms })} />
                  <NumField id="w-balc" label="Balconies" value={d.balconies} onChange={(balconies) => set({ balconies })} />
                </div>
              )}
              {!hasBedrooms && !isLand && <NumField id="w-wash" label="Washrooms" value={d.bathrooms} onChange={(bathrooms) => set({ bathrooms })} />}

              <div className="grid gap-5 sm:grid-cols-3">
                {!isLand && <NumField id="w-bua" label="Built-up area" suffix="sq.ft" value={d.builtUpArea} onChange={(builtUpArea) => set({ builtUpArea })} error={errors.builtUpArea} required />}
                {!isLand && <NumField id="w-ca" label="Carpet area" suffix="sq.ft" value={d.carpetArea} onChange={(carpetArea) => set({ carpetArea })} error={errors.carpetArea} />}
                {(isLand || ["independent-house", "villa", "warehouse", "industrial", "commercial-building"].includes(d.categorySlug)) && (
                  <div className={cn(isLand && "sm:col-span-2")}>
                    <Field label={isLand ? "Plot / land area" : "Plot area"} htmlFor="w-plot" error={errors.plotArea} required={isLand}>
                      <div className="flex">
                        <input
                          id="w-plot"
                          type="number"
                          min={0}
                          className="input rounded-r-none"
                          value={d.plotArea ?? ""}
                          aria-invalid={Boolean(errors.plotArea)}
                          onChange={(e) => set({ plotArea: e.target.value === "" ? null : Number(e.target.value) })}
                        />
                        <select aria-label="Plot area unit" className="input w-36 rounded-l-none border-l-0" value={d.plotAreaUnit} onChange={(e) => set({ plotAreaUnit: e.target.value as WizardData["plotAreaUnit"] })}>
                          {Object.entries(AREA_UNIT_LABEL).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    </Field>
                  </div>
                )}
              </div>

              {!isLand && (
                <div className="grid gap-5 sm:grid-cols-3">
                  {isUnit && <NumField id="w-floor" label="Floor (0 = ground)" value={d.floorNumber} onChange={(floorNumber) => set({ floorNumber })} error={errors.floorNumber} />}
                  <NumField id="w-tf" label={isUnit ? "Total floors in building" : "Total floors"} value={d.totalFloors} onChange={(totalFloors) => set({ totalFloors })} />
                </div>
              )}

              {!isLand && (
                <div>
                  <p className="field-label">Furnishing</p>
                  <Chips label="Furnishing" value={d.furnishing} onChange={(furnishing) => set({ furnishing })} options={Object.entries(FURNISHING_LABEL).map(([v, l]) => ({ v, l }))} />
                </div>
              )}

              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="Facing" htmlFor="w-facing">
                  <select id="w-facing" className="input" value={d.facing} onChange={(e) => set({ facing: e.target.value })}>
                    <option value="">Not specified</option>
                    {Object.entries(FACING_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </Field>
                {!isLand && (
                  <>
                    <Field label="Parking" htmlFor="w-parking">
                      <select id="w-parking" className="input" value={d.parking} onChange={(e) => set({ parking: e.target.value })}>
                        <option value="">Not specified</option>
                        {Object.entries(PARKING_LABEL).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </Field>
                    {d.parking && d.parking !== "none" && <NumField id="w-pc" label="Parking spaces" value={d.parkingCount} onChange={(parkingCount) => set({ parkingCount })} />}
                  </>
                )}
              </div>

              {!isLand && (
                <div className="grid gap-5 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <p className="field-label">Possession status</p>
                    <Chips
                      label="Possession status"
                      value={d.possessionStatus}
                      onChange={(possessionStatus) => set({ possessionStatus })}
                      options={[
                        { v: "ready", l: "Ready to move" },
                        { v: "under_construction", l: "Under construction" },
                      ]}
                    />
                  </div>
                  {d.possessionStatus === "under_construction" ? (
                    <Field label="Expected possession" htmlFor="w-pd">
                      <input id="w-pd" type="date" className="input" value={d.possessionDate} onChange={(e) => set({ possessionDate: e.target.value })} />
                    </Field>
                  ) : (
                    <NumField id="w-age" label="Age of property" suffix="years" value={d.ageYears} onChange={(ageYears) => set({ ageYears })} />
                  )}
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
                <input type="checkbox" className="size-4 accent-[#0E6B5C]" checked={d.gatedCommunity} onChange={(e) => set({ gatedCommunity: e.target.checked })} />
                {isLand ? "Gated layout" : "Gated community"}
              </label>

              <div>
                <p className="field-label">Amenities</p>
                <div className="flex flex-wrap gap-2">
                  {amenities.map((a) => {
                    const on = d.amenities.includes(a.slug);
                    return (
                      <button
                        key={a.slug}
                        type="button"
                        className="chip h-8 text-xs"
                        aria-pressed={on}
                        onClick={() => set({ amenities: on ? d.amenities.filter((x) => x !== a.slug) : [...d.amenities, a.slug] })}
                      >
                        {on && <Check size={13} />} {a.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Step 4 — Pricing */}
          {step === 3 && (
            <div className="space-y-6">
              {d.purpose === "sale" && (
                <>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <NumField id="w-price" label="Expected selling price (₹)" value={d.price} onChange={(price) => set({ price })} error={errors.price} hint={d.price ? `${formatPrice(d.price)} · ${formatINR(d.price)}` : undefined} required />
                    {isLand ? (
                      <Field label={`Price per ${AREA_UNIT_SHORT[d.plotAreaUnit]}`} htmlFor="w-pps" hint="Calculated from the price and plot area">
                        <input id="w-pps" className="input bg-s2" readOnly value={landRate ? `${formatINR(landRate)} / ${AREA_UNIT_SHORT[d.plotAreaUnit]}` : "—"} />
                      </Field>
                    ) : (
                      <Field label="Price per sq. ft." htmlFor="w-pps" hint="Calculated from the price and area">
                        <input id="w-pps" className="input bg-s2" readOnly value={perSqft ? `${formatINR(perSqft)} / sq.ft` : "—"} />
                      </Field>
                    )}
                  </div>
                  <div>
                    <p className="field-label">Price type</p>
                    <Chips
                      label="Price type"
                      value={d.priceNegotiable ? "neg" : "fixed"}
                      onChange={(v) => set({ priceNegotiable: v === "neg" })}
                      options={[
                        { v: "neg", l: "Negotiable" },
                        { v: "fixed", l: "Fixed" },
                      ]}
                    />
                  </div>
                </>
              )}
              {d.purpose === "rent" && (
                <div className="grid gap-5 sm:grid-cols-2">
                  <NumField id="w-rent" label="Monthly rent (₹)" value={d.price} onChange={(price) => set({ price })} error={errors.price} hint={d.price ? formatINR(d.price) : undefined} required />
                  <NumField id="w-dep" label="Security deposit (₹)" value={d.securityDeposit} onChange={(securityDeposit) => set({ securityDeposit })} />
                  <NumField id="w-mnt" label="Maintenance (₹ / month)" value={d.maintenanceCharges} onChange={(maintenanceCharges) => set({ maintenanceCharges })} />
                  <Field label="Available from" htmlFor="w-avail">
                    <input id="w-avail" type="date" className="input" value={d.availableFrom} onChange={(e) => set({ availableFrom: e.target.value })} />
                  </Field>
                </div>
              )}
              {d.purpose === "lease" && (
                <div className="grid gap-5 sm:grid-cols-2">
                  <NumField id="w-lease" label="Lease amount (₹ / month)" value={d.price} onChange={(price) => set({ price })} error={errors.price} hint={d.price ? formatINR(d.price) : undefined} required />
                  <NumField id="w-dur" label="Lease duration" suffix="months" value={d.leaseDurationMonths} onChange={(leaseDurationMonths) => set({ leaseDurationMonths })} error={errors.leaseDurationMonths} required />
                  <NumField id="w-adv" label="Advance amount (₹)" value={d.advanceAmount} onChange={(advanceAmount) => set({ advanceAmount })} />
                  <NumField id="w-lm" label="Maintenance (₹ / month)" value={d.maintenanceCharges} onChange={(maintenanceCharges) => set({ maintenanceCharges })} />
                  <Field label="Permitted usage" htmlFor="w-usage">
                    <select id="w-usage" className="input" value={d.propertyUsage} onChange={(e) => set({ propertyUsage: e.target.value })}>
                      <option value="">Not specified</option>
                      {Object.entries(USAGE_LABEL).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Available from" htmlFor="w-lavail">
                    <input id="w-lavail" type="date" className="input" value={d.availableFrom} onChange={(e) => set({ availableFrom: e.target.value })} />
                  </Field>
                </div>
              )}
            </div>
          )}

          {/* Step 5 — Location */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="State" htmlFor="w-state">
                  <input id="w-state" className="input bg-s2" value="Andhra Pradesh" readOnly />
                </Field>
                <Field label="City" htmlFor="w-city">
                  <input id="w-city" className="input bg-s2" value="Visakhapatnam" readOnly />
                </Field>
                <Field label="Locality" htmlFor="w-loc" error={errors.localitySlug} required>
                  <select
                    id="w-loc"
                    className="input"
                    value={d.localitySlug}
                    aria-invalid={Boolean(errors.localitySlug)}
                    onChange={(e) => {
                      const l = localities.find((x) => x.slug === e.target.value);
                      set({ localitySlug: e.target.value, pinCode: d.pinCode || l?.pinCode || "" });
                    }}
                  >
                    <option value="">Choose locality</option>
                    {[...localities]
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((l) => (
                        <option key={l.slug} value={l.slug}>
                          {l.name}
                        </option>
                      ))}
                  </select>
                </Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
                <Field label="Street / address" htmlFor="w-addr" hint="House/flat number, building and street">
                  <input id="w-addr" className="input" maxLength={255} value={d.addressLine} onChange={(e) => set({ addressLine: e.target.value })} />
                </Field>
                <Field label="PIN code" htmlFor="w-pin" error={errors.pinCode}>
                  <input id="w-pin" className="input" inputMode="numeric" maxLength={6} value={d.pinCode} onChange={(e) => set({ pinCode: e.target.value.replace(/\D/g, "") })} />
                </Field>
              </div>

              <div>
                <p className="field-label">
                  Map location<span className="text-danger">*</span>
                </p>
                <p className="mb-3 text-sm text-muted">Click the map to drop the pin, then drag it to the exact spot. Buyers see this pin on the search map.</p>
                <div className="mb-3 flex flex-wrap gap-2">
                  <div className="flex min-w-[16rem] flex-1">
                    <input
                      className="input rounded-r-none"
                      placeholder="Search an address or landmark"
                      value={geoQuery}
                      onChange={(e) => setGeoQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void searchAddress();
                        }
                      }}
                      aria-label="Search address"
                    />
                    <button type="button" className="btn btn-dark rounded-l-none" onClick={searchAddress} aria-label="Search">
                      <Search size={16} />
                    </button>
                  </div>
                  <button type="button" className="btn btn-outline" onClick={() => loc && set({ lat: loc.lat, lng: loc.lng })} disabled={!loc}>
                    <Navigation size={15} /> Use locality centre
                  </button>
                  <button type="button" className="btn btn-outline" onClick={useMyLocation}>
                    <LocateFixed size={15} /> I&apos;m at the property
                  </button>
                </div>
                {geoResults && geoResults.length > 0 && (
                  <ul className="mb-3 overflow-hidden rounded-xl border border-line">
                    {geoResults.map((r) => (
                      <li key={`${r.lat},${r.lng}`}>
                        <button
                          type="button"
                          className="w-full px-3 py-2 text-left text-sm hover:bg-s2"
                          onClick={() => {
                            set({ lat: +r.lat.toFixed(6), lng: +r.lng.toFixed(6) });
                            setGeoResults(null);
                          }}
                        >
                          {r.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className={cn("h-[360px] overflow-hidden rounded-2xl border", errors.lat ? "border-danger" : "border-line")}>
                  <LocationPicker value={d.lat != null && d.lng != null ? { lat: d.lat, lng: d.lng } : null} center={mapCenter} onChange={(v) => set({ lat: v.lat, lng: v.lng })} />
                </div>
                {errors.lat ? (
                  <p className="mt-1.5 text-xs font-medium text-danger">{errors.lat}</p>
                ) : d.lat != null ? (
                  <p className="mt-1.5 text-xs text-subtle">
                    Pin at {d.lat.toFixed(5)}, {d.lng?.toFixed(5)}
                  </p>
                ) : null}
              </div>
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 accent-[#0E6B5C]" checked={d.showExactAddress} onChange={(e) => set({ showExactAddress: e.target.checked })} />
                <span>
                  <b>Show the street address publicly</b>
                  <span className="block text-subtle">If unchecked, the listing shows only the locality; you share the address with genuine enquirers.</span>
                </span>
              </label>
            </div>
          )}

          {/* Step 6 — Media */}
          {step === 5 && (
            <div className="space-y-8">
              <section>
                <h3 className="font-bold">
                  Property photos<span className="text-danger">*</span>
                </h3>
                <p className="mb-3 text-sm text-muted">The first photo is the cover. Add exterior and interior shots — well-lit, landscape photos work best.</p>
                <ImageUploader items={d.photos} onChange={(photos) => set({ photos })} />
                {errors.images && <p className="mt-2 text-sm font-medium text-danger">{errors.images}</p>}
              </section>
              <section>
                <h3 className="font-bold">Floor plans</h3>
                <p className="mb-3 text-sm text-muted">Optional, but listings with floor plans get more serious enquiries.</p>
                <ImageUploader items={d.floorPlans} onChange={(floorPlans) => set({ floorPlans })} floorPlans />
              </section>
              <section className="grid gap-6 lg:grid-cols-2">
                <div>
                  <h3 className="mb-3 font-bold">Video</h3>
                  <VideoUploader value={d.videoUrl} onChange={(videoUrl) => set({ videoUrl })} />
                </div>
                <div>
                  <h3 className="mb-3 font-bold">Virtual tour link</h3>
                  <input className="input" type="url" placeholder="https://…" value={d.virtualTourUrl} onChange={(e) => set({ virtualTourUrl: e.target.value })} />
                  <p className="mt-1.5 text-xs text-subtle">Matterport, Google Street View or any 360° tour link.</p>
                </div>
              </section>
              <section>
                <h3 className="mb-3 font-bold">Property documents</h3>
                <DocumentUploader items={d.documents} onChange={(documents) => set({ documents })} />
              </section>
            </div>
          )}

          {/* Step 7 — Owner */}
          {step === 6 && (
            <div className="space-y-5">
              <div>
                <p className="field-label">You are the</p>
                <Chips label="Listed by" value={d.listedBy} onChange={(listedBy) => set({ listedBy })} options={Object.entries(LISTED_BY_LABEL).map(([v, l]) => ({ v: v as WizardData["listedBy"], l }))} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Contact name" htmlFor="w-cn" error={errors.contactName} required>
                  <input id="w-cn" className="input" value={d.contactName} onChange={(e) => set({ contactName: e.target.value })} autoComplete="name" />
                </Field>
                <Field label="Email" htmlFor="w-ce" error={errors.contactEmail}>
                  <input id="w-ce" type="email" className="input" value={d.contactEmail} onChange={(e) => set({ contactEmail: e.target.value })} autoComplete="email" />
                </Field>
                <Field label="Mobile number" htmlFor="w-cp" error={errors.contactPhone} required>
                  <div className="flex">
                    <span className="grid place-items-center rounded-l-xl border border-r-0 border-line bg-s2 px-3 text-sm font-semibold text-muted">+91</span>
                    <input
                      id="w-cp"
                      className="input rounded-l-none"
                      inputMode="tel"
                      value={d.contactPhone}
                      onChange={(e) => {
                        set({ contactPhone: e.target.value });
                        setToken(null);
                      }}
                      autoComplete="tel-national"
                    />
                  </div>
                </Field>
                <div>
                  <p className="field-label">OTP verification</p>
                  <OtpVerify
                    target={phone ?? ""}
                    purpose="verify_contact"
                    disabled={!phone}
                    verified={phoneVerified}
                    label={phone ? `Send OTP to +91 ${phone.slice(3)}` : "Enter a mobile number first"}
                    onVerified={(r) => setToken(r.verificationToken ?? null)}
                  />
                  {errors.contactVerificationToken && <p className="mt-1.5 text-xs font-medium text-danger">{errors.contactVerificationToken}</p>}
                </div>
              </div>
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" className="mt-0.5 size-4 accent-[#0E6B5C]" checked={d.showPhone} onChange={(e) => set({ showPhone: e.target.checked })} />
                <span>
                  <b>Show my mobile number on the listing (Call & WhatsApp buttons)</b>
                  <span className="block text-subtle">If unchecked, people contact you through enquiries and visit requests, and your number stays private.</span>
                </span>
              </label>
            </div>
          )}

          {/* Step 8 — Preview */}
          {step === 7 && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  ["Purpose", d.purpose ? `${d.purpose === "sale" ? "Sell" : d.purpose === "rent" ? "Rent" : "Lease"}${d.saleType ? ` · ${d.saleType === "new" ? "New" : "Resale"}` : ""}` : "—", 0],
                  ["Property type", cat?.name ?? "—", 1],
                  ["Title", d.title || "—", 2],
                  ["Configuration", [hasBedrooms && d.bhk ? `${d.bhk} BHK` : null, d.builtUpArea ? `${d.builtUpArea} sq.ft` : null, d.plotArea ? `${d.plotArea} ${AREA_UNIT_LABEL[d.plotAreaUnit]}` : null].filter(Boolean).join(" · ") || "—", 2],
                  ["Price", d.price ? `${formatINR(d.price)}${d.purpose === "sale" ? "" : " / month"}` : "—", 3],
                  ["Location", loc ? `${d.addressLine ? `${d.addressLine}, ` : ""}${loc.name}${d.lat ? " · pin placed" : ""}` : "—", 4],
                  ["Media", `${d.photos.length} photos · ${d.floorPlans.length} floor plans${d.videoUrl ? " · video" : ""} · ${d.documents.length} documents`, 5],
                  ["Contact", `${d.contactName} · ${phone ?? "—"}${phoneVerified ? " (verified)" : " (not verified)"}`, 6],
                ].map(([k, v, s]) => (
                  <div key={k as string} className="flex items-start justify-between gap-3 rounded-2xl border border-line p-4">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-subtle">{k}</p>
                      <p className="mt-0.5 break-words font-semibold">{v}</p>
                    </div>
                    <button type="button" className="text-xs font-bold text-accent hover:underline" onClick={() => goto(s as number)}>
                      Edit
                    </button>
                  </div>
                ))}
              </div>
              {mode === "create" && (
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-s2 p-4 text-sm">
                  <input type="checkbox" className="mt-0.5 size-4 accent-[#0E6B5C]" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />
                  <span>
                    I confirm that the details are accurate, that I am the owner or am authorised to list this property, and I agree to the{" "}
                    <Link href="/terms-and-conditions" className="font-semibold text-accent underline" target="_blank">
                      Terms
                    </Link>
                    . I understand listings are reviewed before publication.
                  </span>
                </label>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer actions */}
      <div className="sticky bottom-0 z-20 -mx-4 mt-5 flex flex-wrap items-center gap-2 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <button type="button" className="btn btn-ghost" onClick={() => goto(Math.max(0, step - 1))} disabled={step === 0}>
          <ChevronLeft size={18} /> Back
        </button>
        <button type="button" className="btn btn-outline ml-auto" onClick={() => save("draft")} disabled={busy !== null}>
          {busy === "draft" ? <Spinner size={16} /> : <Save size={16} />} {mode === "edit" && status !== "draft" ? "Save changes" : "Save as Draft"}
        </button>
        {step < STEPS.length - 1 ? (
          <button type="button" className="btn btn-primary" onClick={next}>
            Next <ChevronRight size={18} />
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-outline" onClick={() => setPreview(true)}>
              <Eye size={16} /> Preview Listing
            </button>
            <button type="button" className="btn btn-cta" onClick={() => save("submit")} disabled={busy !== null}>
              {busy === "submit" && <Spinner size={16} />} {mode === "edit" && status === "approved" ? "Save & publish changes" : "Submit Property"}
            </button>
          </>
        )}
      </div>

      <Modal open={preview} onClose={() => setPreview(false)} title="Listing preview" description="How your listing will look to buyers and tenants" size="lg">
        <div className="space-y-4">
          {d.photos[0] && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={d.photos[0].url} alt="" className="aspect-[16/9] w-full rounded-2xl object-cover" />
          )}
          <div className="flex flex-wrap gap-1.5">
            <span className={cn("badge", d.purpose === "rent" ? "badge-rent" : d.purpose === "lease" ? "badge-lease" : d.saleType === "new" ? "badge-new" : "badge-resale")}>
              {d.purpose === "rent" ? "Rental" : d.purpose === "lease" ? "Lease" : d.saleType === "new" ? "New" : "Resale"}
            </span>
            {cat && <span className="badge badge-neutral">{cat.name}</span>}
          </div>
          <p className="text-2xl font-extrabold">
            {d.price ? formatPrice(d.price) : "Price not set"}
            {d.purpose !== "sale" && d.price ? <span className="text-sm font-semibold text-muted">/month</span> : null}
          </p>
          <h3 className="text-xl font-bold">{d.title || "Untitled listing"}</h3>
          <p className="text-sm text-muted">{d.showExactAddress && d.addressLine ? `${d.addressLine}, ` : ""}{loc?.name ?? "Locality not set"}, Visakhapatnam</p>
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted">{d.description || "No description yet."}</p>
          {d.amenities.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {d.amenities.map((a) => (
                <span key={a} className="badge badge-neutral normal-case">
                  {amenities.find((x) => x.slug === a)?.name}
                </span>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
