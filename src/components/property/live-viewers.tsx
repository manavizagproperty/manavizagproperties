"use client";

import { CalendarCheck, Eye } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn, pluralize } from "@/lib/format";

/* Real "viewing now" counts. Each open property page sends a heartbeat; nothing is estimated or padded,
   and the badges only appear when someone actually has the listing open. */

const HEARTBEAT_MS = 30_000;
const POLL_MS = 40_000;

/** A random ID this browser keeps for itself, so one visitor with two tabs counts once. Nothing personal. */
function viewerId(): string {
  try {
    let id = localStorage.getItem("mvp-viewer");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("mvp-viewer", id);
    }
    return id;
  } catch {
    return (globalThis as { __mvpViewer?: string }).__mvpViewer ??= crypto.randomUUID();
  }
}

const people = (n: number) => (n === 1 ? "1 person is" : `${n} people are`);

/** Property page: keeps this visitor counted and shows how many others have the page open right now. */
export function LiveViewersNow({ propertyId, className }: { propertyId: string; className?: string }) {
  const [others, setOthers] = useState(0);
  useEffect(() => {
    const viewer = viewerId();
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const beat = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch(`/api/properties/${propertyId}/presence`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ viewer }) });
        const d = (await r.json()) as { others?: number };
        if (alive) setOthers(Math.max(0, d.others ?? 0));
      } catch {}
    };
    const loop = () => {
      void beat();
      timer = setTimeout(loop, HEARTBEAT_MS);
    };
    const leave = () => {
      try {
        navigator.sendBeacon(`/api/properties/${propertyId}/presence`, new Blob([JSON.stringify({ viewer, leave: true })], { type: "application/json" }));
      } catch {}
    };
    const onVisibility = () => (document.visibilityState === "visible" ? void beat() : leave());
    loop();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", leave);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [propertyId]);

  if (others < 1) return null;
  return (
    <p
      className={cn("inline-flex items-center gap-2 rounded-full border border-coral/40 bg-coral/10 px-3 py-1.5 text-sm font-semibold text-fg animate-fade-up", className)}
      role="status"
      aria-live="polite"
    >
      <span className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-coral opacity-75" />
        <span className="relative inline-flex size-2.5 rounded-full bg-coral" />
      </span>
      {people(others)} viewing this property right now
    </p>
  );
}

/* ── Card badges: one shared, batched poll for every card on the page ── */
const counts = new Map<string, number>();
const refs = new Map<string, number>();
const listeners = new Set<() => void>();
let pollTimer: ReturnType<typeof setTimeout> | undefined;
let soon: ReturnType<typeof setTimeout> | undefined;

async function poll() {
  clearTimeout(pollTimer);
  const ids = [...refs.keys()];
  if (ids.length && document.visibilityState === "visible") {
    try {
      const r = await fetch(`/api/presence?ids=${ids.slice(0, 60).join(",")}&viewer=${viewerId()}`);
      const d = (await r.json()) as { counts?: Record<string, number> };
      for (const id of ids) counts.set(id, d.counts?.[id] ?? 0);
      listeners.forEach((l) => l());
    } catch {}
  }
  if (refs.size) pollTimer = setTimeout(poll, POLL_MS);
}
function register(id: string) {
  refs.set(id, (refs.get(id) ?? 0) + 1);
  clearTimeout(soon);
  soon = setTimeout(poll, 400); // gather all cards on the page into one request
}
function unregister(id: string) {
  const n = (refs.get(id) ?? 1) - 1;
  if (n > 0) refs.set(id, n);
  else refs.delete(id);
}
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

export function useLiveViewers(id: string): number {
  useEffect(() => {
    register(id);
    return () => unregister(id);
  }, [id]);
  return useSyncExternalStore(subscribe, () => counts.get(id) ?? 0, () => 0);
}

/** Small "● 3 viewing now" pill for property cards and map previews — hidden when nobody else is looking. */
export function LiveViewersBadge({ id, className, variant = "overlay" }: { id: string; className?: string; variant?: "overlay" | "inline" }) {
  const n = useLiveViewers(id);
  if (n < 1) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-bold",
        variant === "overlay" ? "bg-black/60 text-white backdrop-blur-sm" : "bg-coral/15 text-fg",
        className,
      )} title={`${n} ${n === 1 ? "person has" : "people have"} this property open right now`}>
      <span className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-coral opacity-80" />
        <span className="relative inline-flex size-2 rounded-full bg-coral" />
      </span>
      <Eye size={12} aria-hidden /> {n} viewing now
    </span>
  );
}

/* ── Interest strip: live viewers + total views + visits booked (all real numbers) ── */
/** A small activity chip — used on the property page (server-rendered numbers) and in the map preview. */
export function ActivityChip({ icon, children, size = "md" }: { icon: "views" | "visits"; children: React.ReactNode; size?: "sm" | "md" }) {
  const Icon = icon === "views" ? Eye : CalendarCheck;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line bg-s1 font-semibold text-muted",
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-3 py-1.5 text-sm",
      )}
    >
      <Icon size={size === "sm" ? 12 : 15} className="text-accent" aria-hidden />
      {children}
    </span>
  );
}

/** Map preview card: who is looking right now, how many times it has been viewed, how many visits are booked. */
export function PreviewActivity({ id }: { id: string }) {
  const live = useLiveViewers(id);
  const [stats, setStats] = useState<{ views: number; visits: number } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/properties/${id}/activity`)
      .then((r) => r.json())
      .then((d: { views?: number; visits?: number }) => alive && setStats({ views: d.views ?? 0, visits: d.visits ?? 0 }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);
  if (live < 1 && !stats?.views && !stats?.visits) return null;
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      {live > 0 && <LiveViewersBadge id={id} variant="inline" />}
      {!!stats?.views && <ActivityChip icon="views" size="sm">{pluralize(stats.views, "view", "views")}</ActivityChip>}
      {!!stats?.visits && <ActivityChip icon="visits" size="sm">{pluralize(stats.visits, "visit booked", "visits booked")}</ActivityChip>}
    </div>
  );
}
