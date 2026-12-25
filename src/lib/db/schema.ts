import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

/* ───────────────────────────── Enums ───────────────────────────── */

export const userRoleEnum = pgEnum("user_role", ["buyer", "tenant", "owner", "agent", "admin"]);
export const userStatusEnum = pgEnum("user_status", ["active", "suspended", "blocked"]);

/** Listing purpose (Buy / Rent / Lease). "Buy" listings also carry a sale type (new / resale). */
export const listingPurposeEnum = pgEnum("listing_purpose", ["sale", "rent", "lease"]);
export const saleTypeEnum = pgEnum("sale_type", ["new", "resale"]);
export const listingStatusEnum = pgEnum("listing_status", [
  "draft",
  "pending",
  "approved",
  "rejected",
  "inactive",
  "sold",
  "rented",
  "leased",
]);
export const listedByEnum = pgEnum("listed_by", ["owner", "agent", "builder"]);
export const furnishingEnum = pgEnum("furnishing", ["furnished", "semi_furnished", "unfurnished"]);
export const possessionEnum = pgEnum("possession_status", ["ready", "under_construction"]);
export const facingEnum = pgEnum("facing", [
  "north",
  "south",
  "east",
  "west",
  "north_east",
  "north_west",
  "south_east",
  "south_west",
]);
export const parkingEnum = pgEnum("parking", ["none", "two_wheeler", "four_wheeler", "both"]);
export const areaUnitEnum = pgEnum("area_unit", ["sqft", "sqyd", "sqm", "acre"]);
export const propertyUsageEnum = pgEnum("property_usage", ["residential", "commercial", "industrial", "agricultural", "any"]);
export const categoryGroupEnum = pgEnum("category_group", ["residential", "commercial", "land", "other"]);
export const mediaKindEnum = pgEnum("media_kind", ["exterior", "interior", "floor_plan", "general"]);
export const enquiryStatusEnum = pgEnum("enquiry_status", ["new", "contacted", "in_progress", "closed"]);
export const contactPrefEnum = pgEnum("contact_preference", ["call", "whatsapp", "email"]);
export const visitStatusEnum = pgEnum("visit_status", ["pending", "confirmed", "rescheduled", "completed", "cancelled"]);
export const approvalActionEnum = pgEnum("approval_action", [
  "submitted",
  "approved",
  "rejected",
  "unpublished",
  "verified",
  "unverified",
  "featured",
  "unfeatured",
  "edited",
  "removed",
]);
export const reportReasonEnum = pgEnum("report_reason", ["fraud", "duplicate", "incorrect_info", "unavailable", "other"]);
export const reportStatusEnum = pgEnum("report_status", ["open", "reviewed", "dismissed"]);
export const otpChannelEnum = pgEnum("otp_channel", ["sms", "email"]);
export const deliveryChannelEnum = pgEnum("delivery_channel", ["email", "sms", "whatsapp"]);
export const deliveryStatusEnum = pgEnum("delivery_status", ["sent", "failed", "not_configured"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).defaultNow().notNull();

/* ───────────────────────────── Users & auth ───────────────────────────── */

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 255 }).unique(),
  phone: varchar("phone", { length: 20 }).unique(),
  passwordHash: text("password_hash"),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  phoneVerifiedAt: timestamp("phone_verified_at", { withTimezone: true }),
  googleId: varchar("google_id", { length: 64 }).unique(),
  avatarUrl: text("avatar_url"),
  status: userStatusEnum("status").default("active").notNull(),
  statusReason: text("status_reason"),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: userRoleEnum("role").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.role] })],
);

export const sessions = pgTable(
  "sessions",
  {
    /** sha256 of the session token — the raw token only lives in the user's cookie */
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    ip: varchar("ip", { length: 64 }),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    target: varchar("target", { length: 255 }).notNull(),
    channel: otpChannelEnum("channel").notNull(),
    purpose: varchar("purpose", { length: 32 }).notNull(),
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    attempts: integer("attempts").default(0).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    ip: varchar("ip", { length: 64 }),
    createdAt: createdAt(),
  },
  (t) => [index("otp_target_idx").on(t.target, t.purpose)],
);

export const notificationPreferences = pgTable("notification_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  inAppEnabled: boolean("in_app_enabled").default(true).notNull(),
  emailEnabled: boolean("email_enabled").default(true).notNull(),
  smsEnabled: boolean("sms_enabled").default(true).notNull(),
  whatsappEnabled: boolean("whatsapp_enabled").default(false).notNull(),
  updatedAt: updatedAt(),
});

/* ───────────────────────────── Reference data ───────────────────────────── */

export const localities = pgTable("localities", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  city: varchar("city", { length: 80 }).default("Visakhapatnam").notNull(),
  zone: varchar("zone", { length: 80 }),
  pinCode: varchar("pin_code", { length: 10 }),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  /** Optional GeoJSON (Polygon / MultiPolygon) boundary, drawn on the map when present */
  boundary: jsonb("boundary").$type<Record<string, unknown> | null>(),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  isPopular: boolean("is_popular").default(false).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: createdAt(),
});

/** Property types. A table (not an enum) so admins can add categories without code changes. */
export const propertyCategories = pgTable("property_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  pluralName: varchar("plural_name", { length: 120 }).notNull(),
  group: categoryGroupEnum("group").notNull(),
  hasBedrooms: boolean("has_bedrooms").default(true).notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  isActive: boolean("is_active").default(true).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: createdAt(),
});

export const amenities = pgTable("amenities", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
});

/* ───────────────────────────── Properties ───────────────────────────── */

export const properties = pgTable(
  "properties",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingCode: varchar("listing_code", { length: 12 }).notNull().unique(),
    slug: varchar("slug", { length: 200 }).notNull(),
    title: varchar("title", { length: 150 }).notNull(),
    description: text("description").notNull(),
    purpose: listingPurposeEnum("purpose").notNull(),
    saleType: saleTypeEnum("sale_type"),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => propertyCategories.id),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    listedBy: listedByEnum("listed_by").default("owner").notNull(),
    status: listingStatusEnum("status").default("draft").notNull(),
    rejectionReason: text("rejection_reason"),
    isFeatured: boolean("is_featured").default(false).notNull(),
    isVerified: boolean("is_verified").default(false).notNull(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verificationNote: text("verification_note"),
    /** Demonstration data created by the seed script — always labelled in the UI */
    isSample: boolean("is_sample").default(false).notNull(),

    /** Sale: total price. Rent: monthly rent. Lease: monthly lease amount. Always INR. */
    price: bigint("price", { mode: "number" }).notNull(),
    pricePerSqft: integer("price_per_sqft"),
    priceNegotiable: boolean("price_negotiable").default(false).notNull(),
    securityDeposit: bigint("security_deposit", { mode: "number" }),
    maintenanceCharges: integer("maintenance_charges"),
    leaseDurationMonths: integer("lease_duration_months"),
    advanceAmount: bigint("advance_amount", { mode: "number" }),
    availableFrom: date("available_from", { mode: "string" }),
    propertyUsage: propertyUsageEnum("property_usage"),

    bhk: integer("bhk"),
    bedrooms: integer("bedrooms"),
    bathrooms: integer("bathrooms"),
    balconies: integer("balconies"),
    builtUpArea: integer("built_up_area"),
    carpetArea: integer("carpet_area"),
    plotArea: doublePrecision("plot_area"),
    plotAreaUnit: areaUnitEnum("plot_area_unit"),
    /** plot_area normalised to sq. ft. for filtering and sorting */
    plotAreaSqft: integer("plot_area_sqft"),
    floorNumber: integer("floor_number"),
    totalFloors: integer("total_floors"),
    furnishing: furnishingEnum("furnishing"),
    possessionStatus: possessionEnum("possession_status"),
    possessionDate: date("possession_date", { mode: "string" }),
    ageYears: integer("age_years"),
    facing: facingEnum("facing"),
    parking: parkingEnum("parking"),
    parkingCount: integer("parking_count"),
    gatedCommunity: boolean("gated_community").default(false).notNull(),

    addressLine: varchar("address_line", { length: 255 }),
    localityId: uuid("locality_id")
      .notNull()
      .references(() => localities.id),
    city: varchar("city", { length: 80 }).default("Visakhapatnam").notNull(),
    state: varchar("state", { length: 80 }).default("Andhra Pradesh").notNull(),
    pinCode: varchar("pin_code", { length: 10 }),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    showExactAddress: boolean("show_exact_address").default(false).notNull(),

    contactName: varchar("contact_name", { length: 120 }).notNull(),
    contactPhone: varchar("contact_phone", { length: 20 }).notNull(),
    contactEmail: varchar("contact_email", { length: 255 }),
    contactPhoneVerified: boolean("contact_phone_verified").default(false).notNull(),
    /** Owner permits showing phone / WhatsApp directly on the listing */
    showPhone: boolean("show_phone").default(false).notNull(),

    videoUrl: text("video_url"),
    virtualTourUrl: text("virtual_tour_url"),
    viewCount: integer("view_count").default(0).notNull(),

    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedById: uuid("approved_by_id").references(() => users.id, { onDelete: "set null" }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("properties_status_idx").on(t.status),
    index("properties_purpose_idx").on(t.purpose, t.status),
    index("properties_locality_idx").on(t.localityId),
    index("properties_category_idx").on(t.categoryId),
    index("properties_owner_idx").on(t.ownerId),
    index("properties_geo_idx").on(t.lat, t.lng),
    index("properties_price_idx").on(t.price),
  ],
);

export const propertyImages = pgTable(
  "property_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    storageKey: text("storage_key"),
    kind: mediaKindEnum("kind").default("general").notNull(),
    caption: varchar("caption", { length: 160 }),
    /** 0 = cover image */
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("property_images_property_idx").on(t.propertyId, t.sortOrder)],
);

/** Private property documents — never publicly served; owner and admins only. */
export const propertyDocuments = pgTable("property_documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  propertyId: uuid("property_id")
    .notNull()
    .references(() => properties.id, { onDelete: "cascade" }),
  storageKey: text("storage_key").notNull(),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  mimeType: varchar("mime_type", { length: 120 }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  docType: varchar("doc_type", { length: 80 }),
  createdAt: createdAt(),
});

export const propertyAmenities = pgTable(
  "property_amenities",
  {
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    amenityId: uuid("amenity_id")
      .notNull()
      .references(() => amenities.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.propertyId, t.amenityId] })],
);

/** Every uploaded file, so listings can only reference files their author uploaded. */
export const uploads = pgTable("uploads", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  storageKey: text("storage_key").notNull().unique(),
  visibility: varchar("visibility", { length: 10 }).notNull(),
  mimeType: varchar("mime_type", { length: 120 }).notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  originalName: varchar("original_name", { length: 255 }),
  createdAt: createdAt(),
});

/* ───────────────────────────── Buyer activity ───────────────────────────── */

export const favourites = pgTable(
  "favourites",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.propertyId] })],
);

export const comparisons = pgTable(
  "comparisons",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.propertyId] })],
);

export const recentlyViewed = pgTable(
  "recently_viewed",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    viewedAt: timestamp("viewed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.propertyId] })],
);

/**
 * "Viewing now": one row per browser per property, refreshed by a heartbeat while the page is open.
 * viewer_id is a random ID the browser makes for itself — nothing personal is stored.
 */
export const propertyViewers = pgTable(
  "property_viewers",
  {
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    viewerId: varchar("viewer_id", { length: 40 }).notNull(),
    lastSeen: timestamp("last_seen", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.propertyId, t.viewerId] }), index("property_viewers_seen_idx").on(t.propertyId, t.lastSeen)],
);

/** Nearby places from OpenStreetMap, stored per ~100 m grid cell so pages don't wait on slow public servers. */
export const nearbyCache = pgTable("nearby_cache", {
  key: varchar("key", { length: 32 }).primaryKey(),
  places: jsonb("places").$type<unknown[]>().notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).defaultNow().notNull(),
});

export const enquiries = pgTable(
  "enquiries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: varchar("reference", { length: 16 }).notNull().unique(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    name: varchar("name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    email: varchar("email", { length: 255 }),
    message: text("message"),
    contactPreference: contactPrefEnum("contact_preference").default("call").notNull(),
    status: enquiryStatusEnum("status").default("new").notNull(),
    assignedToId: uuid("assigned_to_id").references(() => users.id, { onDelete: "set null" }),
    ownerNote: text("owner_note"),
    phoneVerified: boolean("phone_verified").default(false).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("enquiries_owner_idx").on(t.ownerId), index("enquiries_user_idx").on(t.userId)],
);

export const visitBookings = pgTable(
  "visit_bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: varchar("reference", { length: 16 }).notNull().unique(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    visitorName: varchar("visitor_name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    email: varchar("email", { length: 255 }),
    visitDate: date("visit_date", { mode: "string" }).notNull(),
    timeSlot: varchar("time_slot", { length: 20 }).notNull(),
    visitorsCount: integer("visitors_count").default(1).notNull(),
    message: text("message"),
    status: visitStatusEnum("status").default("pending").notNull(),
    phoneVerified: boolean("phone_verified").default(false).notNull(),
    ownerNote: text("owner_note"),
    cancelReason: text("cancel_reason"),
    cancelledBy: varchar("cancelled_by", { length: 16 }),
    previousDate: date("previous_date", { mode: "string" }),
    previousSlot: varchar("previous_slot", { length: 20 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("visits_owner_idx").on(t.ownerId),
    index("visits_user_idx").on(t.userId),
    // Prevents double booking of the same property + date + slot while a booking is active.
    uniqueIndex("visit_active_slot_unique")
      .on(t.propertyId, t.visitDate, t.timeSlot)
      .where(sql`status in ('pending', 'confirmed', 'rescheduled')`),
  ],
);

/* ───────────────────────────── Notifications ───────────────────────────── */

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 40 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    body: text("body"),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);

/** Outbound email / SMS / WhatsApp attempts — including "not configured" — for admin visibility. */
export const notificationDeliveries = pgTable("notification_deliveries", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  channel: deliveryChannelEnum("channel").notNull(),
  recipient: varchar("recipient", { length: 255 }).notNull(),
  subject: varchar("subject", { length: 200 }),
  status: deliveryStatusEnum("status").notNull(),
  provider: varchar("provider", { length: 40 }),
  error: text("error"),
  createdAt: createdAt(),
});

/* ───────────────────────────── Moderation & analytics ───────────────────────────── */

export const listingApprovals = pgTable(
  "listing_approvals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: approvalActionEnum("action").notNull(),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("approvals_property_idx").on(t.propertyId)],
);

export const listingReports = pgTable("listing_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  propertyId: uuid("property_id")
    .notNull()
    .references(() => properties.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  reason: reportReasonEnum("reason").notNull(),
  details: text("details"),
  contactEmail: varchar("contact_email", { length: 255 }),
  status: reportStatusEnum("status").default("open").notNull(),
  reviewedById: uuid("reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const searchLogs = pgTable(
  "search_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    localityId: uuid("locality_id").references(() => localities.id, { onDelete: "set null" }),
    query: varchar("query", { length: 200 }),
    purpose: listingPurposeEnum("purpose"),
    createdAt: createdAt(),
  },
  (t) => [index("search_logs_locality_idx").on(t.localityId)],
);

export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 20 }),
  subject: varchar("subject", { length: 200 }),
  message: text("message").notNull(),
  status: varchar("status", { length: 16 }).default("new").notNull(),
  createdAt: createdAt(),
});

export type User = typeof users.$inferSelect;
export type Property = typeof properties.$inferSelect;
export type NewProperty = typeof properties.$inferInsert;
export type Locality = typeof localities.$inferSelect;
export type PropertyCategory = typeof propertyCategories.$inferSelect;
export type Amenity = typeof amenities.$inferSelect;
export type Enquiry = typeof enquiries.$inferSelect;
export type VisitBooking = typeof visitBookings.$inferSelect;
export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type ListingPurpose = (typeof listingPurposeEnum.enumValues)[number];
export type ListingStatus = (typeof listingStatusEnum.enumValues)[number];
export type VisitStatus = (typeof visitStatusEnum.enumValues)[number];
export type EnquiryStatus = (typeof enquiryStatusEnum.enumValues)[number];
