"use client";

import { BadgeCheck, CalendarPlus, Flag, MessageCircle, Phone, Send, Share2 } from "lucide-react";
import { useState } from "react";
import { PRICE_SUFFIX, REPORT_REASON_LABEL, type Purpose } from "@/lib/constants";
import { api, errorMessage } from "@/lib/client/api";
import { displayPhone, formatINR, formatPrice, whatsappLink } from "@/lib/format";
import { useToast } from "../providers";
import { Field, Spinner } from "../ui/misc";
import { Modal } from "../ui/modal";
import { EnquiryModal } from "./enquiry-form";
import { CompareButton, FavouriteButton } from "./shortlist-buttons";
import { VisitBookingModal } from "./visit-booking";

export interface ContactPanelProps {
  property: {
    id: string;
    title: string;
    localityName: string;
    purpose: Purpose;
    price: number;
    pricePerSqft: number | null;
    /** Plots and land: the quoted rate per unit of plot area */
    rate?: { amount: number; unit: string; area: string | null } | null;
    negotiable: boolean;
    listingCode: string;
  };
  contact: { name: string; listedBy: string; phone: string | null };
  available: boolean;
}

function ReportModal({ open, onClose, propertyId }: { open: boolean; onClose: () => void; propertyId: string }) {
  const toast = useToast();
  const [reason, setReason] = useState<keyof typeof REPORT_REASON_LABEL>("incorrect_info");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await api(`/api/properties/${propertyId}/report`, { body: { reason, details, contactEmail: email } });
      toast("Thanks — our team will review this listing.", "success");
      onClose();
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Report this listing"
      description="Tell us if something looks wrong. Reports are reviewed by our team."
      size="sm"
      footer={
        <button className="btn btn-primary w-full" onClick={submit} disabled={busy}>
          {busy && <Spinner size={16} />} Submit report
        </button>
      }
    >
      <div className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="field-label">Reason</legend>
          {(Object.keys(REPORT_REASON_LABEL) as (keyof typeof REPORT_REASON_LABEL)[]).map((k) => (
            <label key={k} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-sm has-[:checked]:border-mint has-[:checked]:bg-mint/20">
              <input type="radio" name="reason" value={k} checked={reason === k} onChange={() => setReason(k)} className="accent-[#0E6B5C]" />
              {REPORT_REASON_LABEL[k]}
            </label>
          ))}
        </fieldset>
        <Field label="Details (optional)" htmlFor="rp-details">
          <textarea id="rp-details" className="input" rows={3} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={2000} />
        </Field>
        <Field label="Your email (optional)" htmlFor="rp-email" hint="Only if you'd like us to follow up.">
          <input id="rp-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

export function ContactPanel({ property, contact, available }: ContactPanelProps) {
  const toast = useToast();
  const [enquiry, setEnquiry] = useState<null | "call" | "whatsapp" | "email">(null);
  const [visit, setVisit] = useState(false);
  const [report, setReport] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: property.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Link copied to clipboard.", "success");
      }
    } catch {}
  };

  const waText = `Hi, I saw your listing "${property.title}" (${property.listingCode}) on Mana Vizag Properties.`;

  return (
    <>
      <aside className="card p-5 lg:sticky lg:top-24" aria-label="Contact and enquiry">
        {property.rate ? (
          <>
            <p className="text-3xl font-extrabold tabular-nums">
              {formatINR(property.rate.amount)}
              <span className="text-base font-semibold text-muted"> / {property.rate.unit}</span>
            </p>
            <p className="mt-0.5 text-sm text-muted">
              Total {formatINR(property.price)}
              {property.rate.area ? ` for ${property.rate.area}` : ""}
              {property.negotiable ? " · Negotiable" : ""}
            </p>
          </>
        ) : (
          <>
            <p className="text-3xl font-extrabold tabular-nums">
              {formatPrice(property.price)}
              <span className="text-base font-semibold text-muted">{PRICE_SUFFIX[property.purpose]}</span>
            </p>
            <p className="mt-0.5 text-sm text-muted">
              {formatINR(property.price)}
              {property.pricePerSqft ? ` · ${formatINR(property.pricePerSqft)}/sq.ft` : ""}
              {property.negotiable ? " · Negotiable" : ""}
            </p>
          </>
        )}

        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-s2 p-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mint text-sm font-extrabold text-on">
            {contact.name
              .split(/\s+/)
              .slice(0, 2)
              .map((s) => s[0])
              .join("")}
          </span>
          <div className="min-w-0">
            <p className="truncate font-bold">{contact.name}</p>
            <p className="text-xs font-semibold text-subtle">{contact.listedBy}</p>
          </div>
        </div>

        {available ? (
          <div className="mt-4 grid gap-2.5">
            <button className="btn btn-cta" onClick={() => setVisit(true)}>
              <CalendarPlus size={18} /> Schedule a Visit
            </button>
            <button className="btn btn-primary" onClick={() => setEnquiry("call")}>
              <Send size={17} /> Contact Owner / Agent
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              {contact.phone ? (
                revealed ? (
                  <a className="btn btn-outline" href={`tel:${contact.phone}`}>
                    <Phone size={17} /> {displayPhone(contact.phone)}
                  </a>
                ) : (
                  <button className="btn btn-outline" onClick={() => setRevealed(true)}>
                    <Phone size={17} /> Call Now
                  </button>
                )
              ) : (
                <button className="btn btn-outline" onClick={() => setEnquiry("call")} title="The owner prefers to call you back">
                  <Phone size={17} /> Request call
                </button>
              )}
              {contact.phone ? (
                <a className="btn btn-outline" href={whatsappLink(contact.phone, waText)} target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={17} /> WhatsApp
                </a>
              ) : (
                <button className="btn btn-outline" onClick={() => setEnquiry("whatsapp")}>
                  <MessageCircle size={17} /> WhatsApp
                </button>
              )}
            </div>
            {!contact.phone && <p className="text-xs text-subtle">The owner hasn&apos;t made their number public. Send an enquiry and they&apos;ll contact you.</p>}
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-s2 p-3 text-sm font-semibold text-muted">This property is no longer available.</p>
        )}

        <div className="mt-4 flex gap-2 border-t border-line pt-4">
          <FavouriteButton id={property.id} title={property.title} withLabel className="flex-1" />
          <CompareButton id={property.id} title={property.title} />
          <button className="btn btn-outline btn-icon" onClick={share} aria-label="Share this property" title="Share">
            <Share2 size={17} />
          </button>
        </div>
        <button className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-subtle hover:text-danger" onClick={() => setReport(true)}>
          <Flag size={13} /> Report this listing
        </button>
        <p className="mt-3 flex gap-1.5 text-[11px] leading-relaxed text-subtle">
          <BadgeCheck size={13} className="mt-px shrink-0" />
          Enquiries and visit requests are not purchase or rental agreements. Verify documents before paying any amount.
        </p>
      </aside>

      {/* Mobile bottom bar */}
      {available && (
        <div className="fixed inset-x-0 bottom-0 z-[1000] flex gap-2 border-t border-line bg-bg/95 p-3 backdrop-blur lg:hidden">
          <button className="btn btn-primary flex-1" onClick={() => setEnquiry("call")}>
            <Send size={17} /> Enquire
          </button>
          <button className="btn btn-cta flex-1" onClick={() => setVisit(true)}>
            <CalendarPlus size={17} /> Schedule Visit
          </button>
        </div>
      )}

      <EnquiryModal property={property} open={enquiry !== null} preference={enquiry ?? "call"} onClose={() => setEnquiry(null)} />
      <VisitBookingModal property={{ id: property.id, title: property.title, localityName: property.localityName }} open={visit} onClose={() => setVisit(false)} />
      <ReportModal open={report} onClose={() => setReport(false)} propertyId={property.id} />
    </>
  );
}
