import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/format";

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return <LoaderCircle size={size} className={cn("animate-spin", className)} aria-hidden />;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
  required,
}: {
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
  required?: boolean;
}) {
  return (
    <div className={className}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {required && <span className="ml-0.5 text-danger" aria-hidden>*</span>}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("card flex flex-col items-center px-6 py-12 text-center", className)}>
      {icon && <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-s2 text-accent">{icon}</div>}
      <h3 className="text-lg font-bold">{title}</h3>
      {children && <div className="mt-1.5 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({ eyebrow, title, children, actions }: { eyebrow?: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {children && <div className="mt-1.5 text-muted">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatusPill({ tone, children }: { tone: "mint" | "coral" | "warn" | "neutral" | "dark" | "danger"; children: ReactNode }) {
  const tones = {
    mint: "bg-mint text-on",
    coral: "bg-coral text-on",
    warn: "bg-warning/90 text-on",
    neutral: "bg-s2 text-muted",
    dark: "bg-fg text-bg",
    danger: "bg-error text-on",
  } as const;
  return <span className={cn("inline-flex h-6 items-center rounded-full px-2.5 text-xs font-bold", tones[tone])}>{children}</span>;
}

export function Pagination({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (p: number) => string }) {
  if (pages <= 1) return null;
  const nums = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const list = [...nums].sort((a, b) => a - b);
  return (
    <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 && (
        <Link className="btn btn-outline btn-sm" href={hrefFor(page - 1)} scroll={false}>
          Previous
        </Link>
      )}
      {list.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5">
          {i > 0 && n - list[i - 1] > 1 && <span className="px-1 text-subtle">…</span>}
          <Link
            href={hrefFor(n)}
            scroll={false}
            aria-current={n === page ? "page" : undefined}
            className={cn("btn btn-sm min-w-9", n === page ? "btn-primary" : "btn-ghost")}
          >
            {n}
          </Link>
        </span>
      ))}
      {page < pages && (
        <Link className="btn btn-outline btn-sm" href={hrefFor(page + 1)} scroll={false}>
          Next
        </Link>
      )}
    </nav>
  );
}

export function Logo({ className, withText = true }: { className?: string; withText?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      {/* Brand mark (public/logo.svg). A plain <img> keeps the SVG's internal ids out of the page and lets the browser cache it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt={withText ? "" : "Mana Vizag Properties"} width={40} height={40} className="size-10 shrink-0" decoding="async" />
      {withText && (
        <span className="leading-none">
          <span className="block text-[15px] font-extrabold tracking-tight">Mana Vizag</span>
          <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-subtle">Properties</span>
        </span>
      )}
    </span>
  );
}

export function SampleNotice({ className }: { className?: string }) {
  return (
    <span className={cn("badge badge-sample", className)} title="Demonstration data created for testing — not a real offer">
      Sample listing
    </span>
  );
}
