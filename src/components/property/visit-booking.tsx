"use client";

import { CalendarCheck, ChevronLeft, Info } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { VISIT_BOOKING_DAYS_AHEAD, slotLabel } from "@/lib/constants";
import { api, ApiError, errorMessage } from "@/lib/client/api";
import { cn, displayPhone, normalizePhone } from "@/lib/format";
import { useSession, useToast } from "../providers";
import { Field, Spinner } from "../ui/misc";
import { Modal } from "../ui/modal";

export interface BookableProperty {
  id: string;
  title: string;
  localityName: string;
}

function istToday(): Date {
  const now = new Date(Date.now() + 5.5 * 3600_000);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function VisitBookingForm({ property, onDone }: { property: BookableProperty; onDone?: () => void }) {
  const user = useSession();
  const toast = useToast();
  const days = useMemo(() => {
    const start = istToday();
    return Array.from({ length: VISIT_BOOKING_DAYS_AHEAD }, (_, i) => new Date(start.getTime() + i * 86400_000));
  }, []);
  const [step, setStep] = useState<"slot" | "details" | "done">("slot");
  const [date, setDate] = useState<string>(iso(days[1]));
  const [slots, setSlots] = useState<{ slot: string; available: boolean }[] | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone?.replace("+91", "") ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ reference: string } | null>(null);
  const [reload, setReload] = useState(0);

  const normalized = normalizePhone(phone);

  useEffect(() => {
    let alive = true;
    setSlots(null);
    setSlot(null);
    api<{ slots: { slot: string; available: boolean }[] }>(`/api/properties/${property.id}/slots?date=${date}`)
      .then((r) => alive && setSlots(r.slots))
      .catch(() => alive && setSlots([]));
    return () => {
      alive = false;
    };
  }, [date, property.id, reload]);

  // Open to everyone: name + mobile number is all it takes (no sign-in, no OTP).
  const submit = async () => {
    setError(null);
    if (name.trim().length < 2) return setError("Please enter your name.");
    if (!normalized) return setError("Enter a valid 10-digit mobile number.");
    setSubmitting(true);
    try {
      const res = await api<{ reference: string }>("/api/visits", {
        body: { propertyId: property.id, visitDate: date, timeSlot: slot, visitorName: name.trim(), phone: normalized },
      });
      setResult(res);
      setStep("done");
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        toast("That time slot was just booked. Please choose another.", "error");
        setReload((n) => n + 1);
        setStep("slot");
      } else setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  if (step === "done" && result) {
    return (
      <div className="py-4 text-center">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-mint text-on">
          <CalendarCheck size={26} />
        </div>
        <h3 className="text-lg font-bold">Your visit is booked</h3>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
          {new Date(`${date}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}, {slotLabel(slot!)}. The owner or
          agent will call you on {displayPhone(normalized)} to confirm the visit.
        </p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-xl bg-s2 px-4 py-2 font-mono text-sm font-bold">Ref: {result.reference}</p>
        <div className="mt-5 flex justify-center gap-2">
          <Link href={user ? "/dashboard/visits" : `/track?ref=${result.reference}&phone=${normalized?.slice(3) ?? ""}`} className="btn btn-primary">
            Track status
          </Link>
          {onDone && (
            <button className="btn btn-outline" onClick={onDone}>
              Close
            </button>
          )}
        </div>
      </div>
    );
  }

  if (step === "slot") {
    return (
      <div>
        <p className="mb-2 text-sm font-semibold">Choose a date</p>
        <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-2" role="radiogroup" aria-label="Visit date">
          {days.map((d) => {
            const v = iso(d);
            const on = v === date;
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setDate(v)}
                className={cn(
                  "flex w-16 shrink-0 flex-col items-center rounded-2xl border py-2.5 transition",
                  on ? "border-mint bg-mint text-on" : "border-line bg-s1 hover:border-subtle",
                )}
              >
                <span className="text-[11px] font-bold uppercase tracking-wide opacity-75">{d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" })}</span>
                <span className="text-lg font-extrabold leading-tight">{d.getUTCDate()}</span>
                <span className="text-[11px] font-semibold opacity-75">{d.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}</span>
              </button>
            );
          })}
        </div>
        <p className="mb-2 mt-4 text-sm font-semibold">Choose a time</p>
        {!slots ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton h-11" />
            ))}
          </div>
        ) : slots.every((s) => !s.available) ? (
          <p className="rounded-xl bg-s2 p-4 text-sm text-muted">No slots left on this day. Please pick another date.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Time slot">
            {slots.map((s) => (
              <button
                key={s.slot}
                type="button"
                role="radio"
                aria-checked={slot === s.slot}
                disabled={!s.available}
                onClick={() => setSlot(s.slot)}
                className={cn(
                  "h-11 rounded-xl border text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through",
                  slot === s.slot ? "border-mint bg-mint text-on" : "border-line bg-s1 hover:border-subtle",
                )}
              >
                {slotLabel(s.slot)}
              </button>
            ))}
          </div>
        )}
        <button type="button" className="btn btn-primary mt-6 w-full" disabled={!slot} onClick={() => setStep("details")}>
          Continue
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-accent" onClick={() => setStep("slot")}>
        <ChevronLeft size={16} />
        {new Date(`${date}T00:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })} · {slotLabel(slot!)}
      </button>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name" htmlFor="vb-name" required>
            <input id="vb-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} />
          </Field>
          <Field label="Mobile number" htmlFor="vb-phone" required>
            <div className="flex">
              <span className="grid place-items-center rounded-l-xl border border-r-0 border-line bg-s2 px-3 text-sm font-semibold text-muted">+91</span>
              <input
                id="vb-phone"
                className="input rounded-l-none"
                inputMode="tel"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="98xxxxxxxx"
                maxLength={15}
              />
            </div>
          </Field>
        </div>
        {error && (
          <p className="text-sm font-medium text-danger" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn btn-cta w-full" disabled={submitting}>
          {submitting && <Spinner size={16} />} Book visit
        </button>
      </form>
      <p className="flex gap-2 text-xs text-subtle">
        <Info size={14} className="mt-0.5 shrink-0" />
        No sign-in needed. The owner or agent will call you to confirm the visit. Booking a visit holds the time slot only — it is not a reservation or purchase
        agreement for the property.
      </p>
    </div>
  );
}

export function VisitBookingModal({ property, open, onClose }: { property: BookableProperty | null; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open && Boolean(property)} onClose={onClose} title="Schedule a visit" description={property ? `${property.title} · ${property.localityName}` : undefined}>
      {property && <VisitBookingForm property={property} onDone={onClose} />}
    </Modal>
  );
}
