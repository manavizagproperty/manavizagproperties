// Client-safe constants and labels (no server imports here).

export const SITE = {
  name: "Mana Vizag Properties",
  shortName: "Mana Vizag",
  city: "Visakhapatnam",
  tagline: "Find your perfect property in Vizag",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
};

/** Approximate centre of the Visakhapatnam urban area and a box that covers the metro region. */
export const VIZAG_CENTER = { lat: 17.765, lng: 83.3 };
export const VIZAG_BOUNDS: [[number, number], [number, number]] = [
  [17.55, 83.0],
  [18.0, 83.55],
];

export type Purpose = "sale" | "rent" | "lease";
export const PURPOSES: Purpose[] = ["sale", "rent", "lease"];
export const PURPOSE_LABEL: Record<Purpose, string> = { sale: "Buy", rent: "Rent", lease: "Lease" };
export const PURPOSE_BADGE: Record<Purpose, string> = { sale: "For Sale", rent: "For Rent", lease: "For Lease" };
export const PRICE_SUFFIX: Record<Purpose, string> = { sale: "", rent: "/month", lease: "/month" };

export const SALE_TYPE_LABEL = { new: "New", resale: "Resale" } as const;

export const FURNISHING_LABEL = {
  furnished: "Furnished",
  semi_furnished: "Semi-Furnished",
  unfurnished: "Unfurnished",
} as const;

export const POSSESSION_LABEL = { ready: "Ready to Move", under_construction: "Under Construction" } as const;

export const FACING_LABEL = {
  north: "North",
  south: "South",
  east: "East",
  west: "West",
  north_east: "North-East",
  north_west: "North-West",
  south_east: "South-East",
  south_west: "South-West",
} as const;

export const PARKING_LABEL = {
  none: "No parking",
  two_wheeler: "Two-wheeler",
  four_wheeler: "Car",
  both: "Car & two-wheeler",
} as const;

export const AREA_UNIT_LABEL = { sqft: "Sq. Ft.", sqyd: "Sq. Yards", sqm: "Sq. Meters", acre: "Acres" } as const;
/** Short form for rates, e.g. ₹43,000 / sq. yd */
export const AREA_UNIT_SHORT = { sqft: "sq. ft", sqyd: "sq. yd", sqm: "sq. m", acre: "acre" } as const;
export const AREA_TO_SQFT = { sqft: 1, sqyd: 9, sqm: 10.7639, acre: 43560 } as const;

export const USAGE_LABEL = {
  residential: "Residential",
  commercial: "Commercial",
  industrial: "Industrial",
  agricultural: "Agricultural",
  any: "Any use",
} as const;

export const LISTED_BY_LABEL = { owner: "Owner", agent: "Agent / Broker", builder: "Builder" } as const;

export const LISTING_STATUS_LABEL = {
  draft: "Draft",
  pending: "Pending approval",
  approved: "Live",
  rejected: "Rejected",
  inactive: "Deactivated",
  sold: "Sold",
  rented: "Rented",
  leased: "Leased",
} as const;

export const VISIT_STATUS_LABEL = {
  pending: "Awaiting confirmation",
  confirmed: "Confirmed",
  rescheduled: "Rescheduled",
  completed: "Completed",
  cancelled: "Cancelled",
} as const;

export const ENQUIRY_STATUS_LABEL = {
  new: "New",
  contacted: "Contacted",
  in_progress: "In progress",
  closed: "Closed",
} as const;

export const CONTACT_PREF_LABEL = { call: "Phone call", whatsapp: "WhatsApp", email: "Email" } as const;

export const REPORT_REASON_LABEL = {
  fraud: "Suspicious / possible fraud",
  duplicate: "Duplicate listing",
  incorrect_info: "Incorrect information",
  unavailable: "No longer available",
  other: "Something else",
} as const;

export const ROLE_LABEL = {
  buyer: "Buyer",
  tenant: "Tenant",
  owner: "Property Owner",
  agent: "Agent / Broker",
  admin: "Administrator",
} as const;

/** Visit slots offered on every listing (24h "HH:MM-HH:MM"). */
export const TIME_SLOTS = [
  "09:00-10:00",
  "10:00-11:00",
  "11:00-12:00",
  "12:00-13:00",
  "15:00-16:00",
  "16:00-17:00",
  "17:00-18:00",
] as const;

export function slotLabel(slot: string): string {
  const [a, b] = slot.split("-");
  const fmt = (hm: string) => {
    const [h, m] = hm.split(":").map(Number);
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
  };
  return a && b ? `${fmt(a)} – ${fmt(b)}` : slot;
}

export const VISIT_BOOKING_DAYS_AHEAD = 30;

export interface BudgetOption {
  label: string;
  min?: number;
  max?: number;
}

export const BUDGETS: Record<Purpose, BudgetOption[]> = {
  sale: [
    { label: "Under ₹30 Lakh", max: 3_000_000 },
    { label: "₹30 – 50 Lakh", min: 3_000_000, max: 5_000_000 },
    { label: "₹50 – 75 Lakh", min: 5_000_000, max: 7_500_000 },
    { label: "₹75 Lakh – 1 Cr", min: 7_500_000, max: 10_000_000 },
    { label: "₹1 – 1.5 Cr", min: 10_000_000, max: 15_000_000 },
    { label: "₹1.5 – 2.5 Cr", min: 15_000_000, max: 25_000_000 },
    { label: "Above ₹2.5 Cr", min: 25_000_000 },
  ],
  rent: [
    { label: "Under ₹10,000", max: 10_000 },
    { label: "₹10,000 – 20,000", min: 10_000, max: 20_000 },
    { label: "₹20,000 – 35,000", min: 20_000, max: 35_000 },
    { label: "₹35,000 – 60,000", min: 35_000, max: 60_000 },
    { label: "Above ₹60,000", min: 60_000 },
  ],
  lease: [
    { label: "Under ₹25,000 /month", max: 25_000 },
    { label: "₹25,000 – 50,000 /month", min: 25_000, max: 50_000 },
    { label: "₹50,000 – 1 Lakh /month", min: 50_000, max: 100_000 },
    { label: "Above ₹1 Lakh /month", min: 100_000 },
  ],
};

export const SORT_OPTIONS = [
  { value: "recent", label: "Recently added" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "views", label: "Most viewed" },
  { value: "area_desc", label: "Largest area" },
] as const;
export type SortValue = (typeof SORT_OPTIONS)[number]["value"];

export const MAX_COMPARE = 4;
export const PAGE_SIZE = 12;

export const UPLOAD_LIMITS = {
  image: { maxBytes: 10 * 1024 * 1024, types: ["image/jpeg", "image/png", "image/webp"] },
  video: { maxBytes: 80 * 1024 * 1024, types: ["video/mp4", "video/webm", "video/quicktime"] },
  document: { maxBytes: 15 * 1024 * 1024, types: ["application/pdf", "image/jpeg", "image/png"] },
} as const;
