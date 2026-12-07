import "server-only";
import { randomInt } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { addRoles, type SessionUser } from "@/lib/auth/session";
import { AREA_TO_SQFT } from "@/lib/constants";
import { db, t } from "@/lib/db";
import type { ListingStatus, Property } from "@/lib/db/schema";
import { normalizePhone, slugify } from "@/lib/format";
import { notifyAdmins, notifyUser } from "@/lib/notify";
import { isLandCategory, submitErrors, type ListingInput } from "@/lib/validation/listing";
import { HttpError, badRequest, pgErrorCode } from "./api";
import { isPhoneVerified } from "./contact";

const YT = /^https:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com|player\.vimeo\.com)\//i;

interface Resolved {
  values: Omit<typeof t.properties.$inferInsert, "listingCode" | "ownerId" | "status">;
  amenityIds: string[];
  images: ListingInput["images"];
  documents: ListingInput["documents"];
}

/** Validate references (category, locality, uploads, amenities) and build column values. */
async function resolve(d: ListingInput, actor: SessionUser, existing: Property | null, submitting: boolean): Promise<Resolved> {
  const [cat] = await db.select().from(t.propertyCategories).where(eq(t.propertyCategories.slug, d.categorySlug)).limit(1);
  if (!cat || !cat.isActive) throw badRequest("Choose a valid property type.", { field: "categorySlug" });
  const [loc] = await db.select().from(t.localities).where(eq(t.localities.slug, d.localitySlug)).limit(1);
  if (!loc) throw badRequest("Choose a valid locality.", { field: "localitySlug" });

  const phone = d.contactPhone ? normalizePhone(d.contactPhone) : null;
  if (d.contactPhone && !phone) throw badRequest("Enter a valid 10-digit Indian mobile number.", { field: "contactPhone" });

  if (submitting) {
    const errors = submitErrors(d, cat.hasBedrooms, isLandCategory(cat));
    const first = Object.entries(errors)[0];
    if (first) throw badRequest(first[1], { field: first[0], errors });
    // Contact number must be verified (unchanged numbers on existing listings stay verified)
    const unchanged = existing && existing.contactPhone === phone && existing.contactPhoneVerified;
    if (!unchanged && !isPhoneVerified(actor, phone!, d.contactVerificationToken))
      throw badRequest("Please verify the contact mobile number with the OTP.", { field: "contactVerificationToken" });
  }

  // Every media/document key must come from this user's own uploads (or already belong to this listing).
  const keys = [...d.images.map((i) => i.key), ...d.documents.map((x) => x.key)];
  if (d.videoUrl && !YT.test(d.videoUrl)) keys.push(d.videoUrl.replace(/^.*\/api\/files\/public\//, "").replace(/^.*\/object\/public\/[^/]+\//, ""));
  if (keys.length && !actor.roles.includes("admin")) {
    const owned = await db.select({ key: t.uploads.storageKey }).from(t.uploads).where(and(inArray(t.uploads.storageKey, keys), eq(t.uploads.userId, actor.id)));
    const ownedSet = new Set(owned.map((o) => o.key));
    let existingKeys = new Set<string>();
    if (existing) {
      const [imgs, docs] = await Promise.all([
        db.select({ key: t.propertyImages.storageKey, url: t.propertyImages.url }).from(t.propertyImages).where(eq(t.propertyImages.propertyId, existing.id)),
        db.select({ key: t.propertyDocuments.storageKey }).from(t.propertyDocuments).where(eq(t.propertyDocuments.propertyId, existing.id)),
      ]);
      existingKeys = new Set([...imgs.map((i) => i.key ?? i.url), ...docs.map((x) => x.key)]);
      if (existing.videoUrl) existingKeys.add(existing.videoUrl.replace(/^.*\/api\/files\/public\//, ""));
    }
    const foreign = keys.filter((k) => !ownedSet.has(k) && !existingKeys.has(k));
    if (foreign.length) throw new HttpError(403, "One or more files could not be attached to this listing.");
  }

  const amenityIds = d.amenities.length
    ? (await db.select({ id: t.amenities.id }).from(t.amenities).where(inArray(t.amenities.slug, d.amenities))).map((a) => a.id)
    : [];

  const plotAreaSqft = d.plotArea && d.plotAreaUnit ? Math.round(d.plotArea * AREA_TO_SQFT[d.plotAreaUnit]) : null;
  const areaForRate = d.builtUpArea ?? plotAreaSqft;
  const title = d.title || `${cat.name} in ${loc.name}`;
  const slugBase = title.toLowerCase().includes(loc.name.toLowerCase()) ? title : `${title} in ${loc.name}`;
  const isSale = d.purpose === "sale";
  const isRent = d.purpose === "rent";
  const isLease = d.purpose === "lease";

  return {
    values: {
      slug: slugify(slugBase) || "property",
      title,
      description: d.description,
      purpose: d.purpose,
      saleType: isSale && !isLandCategory(cat) ? (d.saleType ?? null) : null,
      categoryId: cat.id,
      listedBy: d.listedBy,
      price: d.price,
      // Plots and land are quoted per unit of plot area (shown from price ÷ plot area), so no per-sq.ft rate is stored for them.
      pricePerSqft: isSale && !isLandCategory(cat) && areaForRate && d.price ? Math.round(d.price / areaForRate) : null,
      priceNegotiable: d.priceNegotiable,
      securityDeposit: isRent ? (d.securityDeposit ?? null) : null,
      maintenanceCharges: isRent || isLease ? (d.maintenanceCharges ?? null) : null,
      availableFrom: isRent || isLease ? (d.availableFrom ?? null) : null,
      leaseDurationMonths: isLease ? (d.leaseDurationMonths ?? null) : null,
      advanceAmount: isLease ? (d.advanceAmount ?? null) : null,
      propertyUsage: isLease ? (d.propertyUsage ?? null) : null,
      bhk: cat.hasBedrooms ? (d.bhk ?? null) : null,
      bedrooms: cat.hasBedrooms ? (d.bedrooms ?? d.bhk ?? null) : null,
      bathrooms: d.bathrooms ?? null,
      balconies: cat.hasBedrooms ? (d.balconies ?? null) : null,
      builtUpArea: d.builtUpArea ?? null,
      carpetArea: d.carpetArea ?? null,
      plotArea: d.plotArea ?? null,
      plotAreaUnit: d.plotArea ? (d.plotAreaUnit ?? null) : null,
      plotAreaSqft,
      floorNumber: d.floorNumber ?? null,
      totalFloors: d.totalFloors ?? null,
      furnishing: d.furnishing ?? null,
      possessionStatus: d.possessionStatus ?? null,
      possessionDate: d.possessionStatus === "under_construction" ? (d.possessionDate ?? null) : null,
      ageYears: d.possessionStatus === "under_construction" ? null : (d.ageYears ?? null),
      facing: d.facing ?? null,
      parking: d.parking ?? null,
      parkingCount: d.parking && d.parking !== "none" ? (d.parkingCount ?? null) : null,
      gatedCommunity: d.gatedCommunity,
      addressLine: d.addressLine || null,
      localityId: loc.id,
      pinCode: d.pinCode || loc.pinCode,
      lat: d.lat ?? loc.lat,
      lng: d.lng ?? loc.lng,
      showExactAddress: d.showExactAddress,
      contactName: d.contactName || actor.name,
      contactPhone: phone ?? actor.phone ?? "",
      contactEmail: d.contactEmail || null,
      contactPhoneVerified: phone ? isPhoneVerified(actor, phone, d.contactVerificationToken) || Boolean(existing?.contactPhoneVerified && existing.contactPhone === phone) : false,
      showPhone: d.showPhone,
      videoUrl: d.videoUrl || null,
      virtualTourUrl: d.virtualTourUrl || null,
      updatedAt: new Date(),
    },
    amenityIds,
    images: d.images,
    documents: d.documents,
  };
}

async function writeRelations(propertyId: string, r: Resolved) {
  await db.delete(t.propertyImages).where(eq(t.propertyImages.propertyId, propertyId));
  if (r.images.length)
    await db.insert(t.propertyImages).values(
      r.images.map((img, i) => ({
        propertyId,
        url: img.url,
        storageKey: img.key.startsWith("/images/") ? null : img.key,
        kind: img.kind,
        caption: img.caption ?? null,
        sortOrder: i,
      })),
    );
  await db.delete(t.propertyAmenities).where(eq(t.propertyAmenities.propertyId, propertyId));
  if (r.amenityIds.length) await db.insert(t.propertyAmenities).values(r.amenityIds.map((amenityId) => ({ propertyId, amenityId })));

  const existingDocs = await db.select().from(t.propertyDocuments).where(eq(t.propertyDocuments.propertyId, propertyId));
  const keep = new Set(r.documents.map((d) => d.key));
  const toDelete = existingDocs.filter((d) => !keep.has(d.storageKey)).map((d) => d.id);
  if (toDelete.length) await db.delete(t.propertyDocuments).where(inArray(t.propertyDocuments.id, toDelete));
  const have = new Set(existingDocs.map((d) => d.storageKey));
  const newDocs = r.documents.filter((d) => !have.has(d.key));
  if (newDocs.length) {
    const meta = await db.select().from(t.uploads).where(inArray(t.uploads.storageKey, newDocs.map((d) => d.key)));
    const byKey = new Map(meta.map((m) => [m.storageKey, m]));
    await db.insert(t.propertyDocuments).values(
      newDocs.map((d) => ({
        propertyId,
        storageKey: d.key,
        fileName: d.fileName,
        docType: d.docType ?? null,
        mimeType: byKey.get(d.key)?.mimeType ?? "application/octet-stream",
        sizeBytes: byKey.get(d.key)?.sizeBytes ?? 0,
      })),
    );
  }
}

async function uniqueListingCode(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = `MV${randomInt(200000, 1000000)}`;
    const [hit] = await db.select({ id: t.properties.id }).from(t.properties).where(eq(t.properties.listingCode, code)).limit(1);
    if (!hit) return code;
  }
  throw new Error("Could not allocate a listing code");
}

async function afterSubmit(propertyId: string, title: string, ownerId: string, actorId: string) {
  await db.insert(t.listingApprovals).values({ propertyId, actorId, action: "submitted" });
  await notifyUser(ownerId, {
    type: "listing_submitted",
    title: "Listing submitted for review",
    body: `"${title}" was submitted and will appear in search once approved by our team.`,
    link: "/dashboard/listings",
    channels: ["email"],
  });
  await notifyAdmins({ type: "listing_submitted", title: "New listing awaiting approval", body: `"${title}" needs review.`, link: "/admin/properties?status=pending" });
}

export async function createListing(actor: SessionUser, d: ListingInput, action: "draft" | "submit") {
  const r = await resolve(d, actor, null, action === "submit");
  const status: ListingStatus = action === "submit" ? "pending" : "draft";
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const [p] = await db
        .insert(t.properties)
        .values({ ...r.values, listingCode: await uniqueListingCode(), ownerId: actor.id, status, submittedAt: status === "pending" ? new Date() : null })
        .returning({ id: t.properties.id, listingCode: t.properties.listingCode, slug: t.properties.slug, title: t.properties.title });
      await writeRelations(p.id, r);
      await addRoles(actor.id, [d.listedBy === "agent" ? "agent" : "owner"]);
      if (status === "pending") await afterSubmit(p.id, p.title, actor.id, actor.id);
      return { ...p, status };
    } catch (e) {
      if (pgErrorCode(e) !== "23505") throw e;
    }
  }
  throw new Error("Could not create listing");
}

/** Fields whose change sends an approved listing back for review. Price/availability edits stay live. */
function materialFingerprint(v: Record<string, unknown>, images: string[]): string {
  const keys = [
    "title", "description", "purpose", "saleType", "categoryId", "bhk", "bedrooms", "bathrooms", "builtUpArea", "carpetArea",
    "plotArea", "plotAreaUnit", "floorNumber", "totalFloors", "localityId", "addressLine", "lat", "lng", "furnishing",
    "possessionStatus", "ageYears", "facing", "gatedCommunity", "videoUrl", "virtualTourUrl", "contactPhone",
  ];
  return JSON.stringify([keys.map((k) => v[k] ?? null), images]);
}

export async function updateListing(actor: SessionUser, existing: Property, d: ListingInput, action: "save" | "submit") {
  const isAdminActor = actor.roles.includes("admin") && existing.ownerId !== actor.id;
  const submitting = action === "submit" || ["approved", "pending"].includes(existing.status);
  const r = await resolve(d, actor, existing, submitting && !isAdminActor);

  const oldImages = (await db.select({ url: t.propertyImages.url }).from(t.propertyImages).where(eq(t.propertyImages.propertyId, existing.id))).map((i) => i.url);
  const materialChanged =
    materialFingerprint(existing as unknown as Record<string, unknown>, oldImages) !==
    materialFingerprint({ ...existing, ...r.values } as unknown as Record<string, unknown>, r.images.map((i) => i.url));

  let status: ListingStatus = existing.status;
  if (!isAdminActor) {
    if (action === "submit" && ["draft", "rejected", "inactive"].includes(existing.status)) status = "pending";
    if (existing.status === "approved" && materialChanged) status = "pending";
  }
  const reReview = status === "pending" && existing.status !== "pending";

  await db
    .update(t.properties)
    .set({ ...r.values, status, rejectionReason: status === "pending" ? null : existing.rejectionReason, submittedAt: reReview ? new Date() : existing.submittedAt })
    .where(eq(t.properties.id, existing.id));
  await writeRelations(existing.id, r);
  if (isAdminActor) await db.insert(t.listingApprovals).values({ propertyId: existing.id, actorId: actor.id, action: "edited" });
  if (reReview) await afterSubmit(existing.id, r.values.title as string, existing.ownerId, actor.id);
  return { id: existing.id, listingCode: existing.listingCode, slug: r.values.slug as string, status, reReview };
}

export function canManage(actor: SessionUser, p: Pick<Property, "ownerId">): boolean {
  return p.ownerId === actor.id || actor.roles.includes("admin");
}
