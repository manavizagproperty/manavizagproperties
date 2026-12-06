import { and, eq, sql } from "drizzle-orm";
import {
  ArrowRight,
  CalendarCheck,
  Compass,
  Layers,
  Map as MapIcon,
  MessageCircle,
  Upload,
  ClipboardList,
  ImagePlus,
  Inbox,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { HeroSearch } from "@/components/home/hero-search";
import { RecentProperties } from "@/components/home/recent-properties";
import { LocalityMap } from "@/components/map/dynamic";
import { PropertyCard } from "@/components/property/property-card";
import { SITE } from "@/lib/constants";
import { db, t } from "@/lib/db";
import { getFeaturedProperties, getFilterOptions, getRecentProperties } from "@/lib/data/properties";
import { formatNumber } from "@/lib/format";

export const metadata = { alternates: { canonical: "/" } };

function SectionHeader({ eyebrow, title, children, action }: { eyebrow: string; title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className="eyebrow mb-3">{eyebrow}</p>
        <h2 className="text-3xl font-extrabold sm:text-[2.5rem] sm:leading-[1.1]">{title}</h2>
        {children && <p className="mt-3 text-muted">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export default async function HomePage() {
  const [{ categories, localities }, featured, recent, purposeCounts] = await Promise.all([
    getFilterOptions(),
    getFeaturedProperties(6),
    getRecentProperties("recent", 8),
    db
      .select({ purpose: t.properties.purpose, n: sql<number>`count(*)::int` })
      .from(t.properties)
      .where(and(eq(t.properties.status, "approved")))
      .groupBy(t.properties.purpose),
  ]);

  const total = purposeCounts.reduce((s, r) => s + r.n, 0);
  const leaseCount = purposeCounts.find((r) => r.purpose === "lease")?.n ?? 0;
  const catCount = (slug: string) => categories.find((c) => c.slug === slug)?.count ?? 0;
  const commercialCount = categories.filter((c) => c.group === "commercial").reduce((s, c) => s + c.count, 0);
  const activeLocalities = localities.filter((l) => l.count > 0).length;

  const categoryCards = [
    { label: "Apartments & Flats", href: "/apartments-in-vizag", img: "/images/categories/apartments.jpg", count: catCount("apartment") },
    { label: "Independent Houses", href: "/independent-houses-in-vizag", img: "/images/categories/independent-house.jpg", count: catCount("independent-house") },
    { label: "Villas", href: "/villas-in-vizag", img: "/images/categories/villa.jpg", count: catCount("villa") },
    { label: "Residential Plots", href: "/residential-plots-in-vizag", img: "/images/categories/plots.jpg", count: catCount("residential-plot") },
    { label: "Commercial Spaces", href: "/commercial-properties-in-vizag", img: "/images/categories/commercial.jpg", count: commercialCount },
    { label: "Office Spaces", href: "/office-spaces-in-vizag", img: "/images/categories/office.jpg", count: catCount("office-space") },
    { label: "Shops", href: "/shops-in-vizag", img: "/images/categories/shop.jpg", count: catCount("shop") },
    { label: "Lease Properties", href: "/lease-properties-in-vizag", img: "/images/categories/lease.jpg", count: leaseCount },
  ];

  const popularLocalities = localities.filter((l) => l.isPopular);

  const quickLinks = [
    ["3 BHK in Madhurawada", "/search?purpose=sale&loc=madhurawada&bhk=3"],
    ["Flats for rent in MVP Colony", "/flats-for-rent-in-mvp-colony"],
    ["Plots in Anandapuram", "/plots-for-sale-in-anandapuram"],
    ["Offices in Dwaraka Nagar", "/office-spaces-in-dwaraka-nagar"],
    ["Villas in Rushikonda", "/villas-in-rushikonda"],
  ];

  const org = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE.name,
    url: SITE.url,
    logo: `${SITE.url}/logo-512.png`,
    areaServed: { "@type": "City", name: "Visakhapatnam" },
    ...(process.env.NEXT_PUBLIC_CONTACT_EMAIL || process.env.NEXT_PUBLIC_CONTACT_PHONE
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer support",
            ...(process.env.NEXT_PUBLIC_CONTACT_EMAIL ? { email: process.env.NEXT_PUBLIC_CONTACT_EMAIL } : {}),
            ...(process.env.NEXT_PUBLIC_CONTACT_PHONE ? { telephone: process.env.NEXT_PUBLIC_CONTACT_PHONE } : {}),
          },
        }
      : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org).replace(/</g, "\\u003c") }} />

      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="container-page pt-3 sm:pt-5">
        <div className="relative isolate overflow-visible rounded-[2rem]">
          <div className="absolute inset-0 -z-10 overflow-hidden rounded-[2rem] bg-on">
            <Image src="/images/hero.jpg" alt="" fill priority sizes="(min-width: 1280px) 1280px, 100vw" className="object-cover object-[70%_center]" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#06201B]/92 via-[#06201B]/65 to-[#06201B]/5" />
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#06201B]/70 to-transparent" />
          </div>
          <div className="px-4 pb-5 pt-12 sm:px-10 sm:pb-8 sm:pt-20 lg:px-14 lg:pt-24">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-mint backdrop-blur">
              <Compass size={14} /> Visakhapatnam · Andhra Pradesh
            </p>
            <h1 className="mt-5 max-w-3xl text-[2.6rem] font-extrabold leading-[1.02] text-white sm:text-6xl lg:text-7xl">
              Find Your Perfect Property in{" "}
              <span className="bg-[linear-gradient(100deg,#A8E0D6_10%,#CFE7D7_45%,#F5FAF9_100%)] bg-clip-text text-transparent">Vizag.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
              Explore properties for sale, rent and lease across Visakhapatnam. Discover the right location, compare properties and schedule your visit
              with ease.
            </p>
            <div className="mt-8 sm:mt-10">
              <HeroSearch
                localities={localities.map((l) => ({ slug: l.slug, name: l.name, count: l.count, zone: l.zone }))}
                categories={categories.map((c) => ({ slug: c.slug, name: c.name, pluralName: c.pluralName, group: c.group, hasBedrooms: c.hasBedrooms }))}
              />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
              <span className="mr-1 font-semibold text-white/70">Popular:</span>
              {quickLinks.map(([label, href]) => (
                <Link key={href} href={href} className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 font-semibold text-white backdrop-blur transition hover:bg-white/20">
                  {label}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 px-2 text-sm text-muted">
          <div className="flex gap-1.5">
            <dt className="sr-only">Live listings</dt>
            <dd>
              <b className="text-fg">{formatNumber(total)}</b> live listings
            </dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="sr-only">Localities</dt>
            <dd>
              across <b className="text-fg">{activeLocalities}</b> Vizag localities
            </dd>
          </div>
          <div>Every listing is reviewed before it goes live</div>
        </dl>
      </section>

      {/* ── Categories ───────────────────────────────────────── */}
      <section className="container-page mt-20 sm:mt-28">
        <SectionHeader eyebrow="Browse by type" title="Explore properties by category" />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {categoryCards.map((c) => (
            <Link key={c.href} href={c.href} className="group relative block aspect-[4/5] overflow-hidden rounded-3xl bg-s2 sm:aspect-[5/6]">
              <Image src={c.img} alt="" fill sizes="(min-width: 1024px) 300px, 50vw" className="object-cover transition duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#06201B]/90 via-[#06201B]/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-5">
                <p className="text-[11px] font-semibold text-white/75 sm:text-xs">{c.count === 1 ? "1 listing" : `${formatNumber(c.count)} listings`}</p>
                <h3 className="mt-0.5 text-[15px] font-extrabold leading-tight text-white sm:text-xl">{c.label}</h3>
                <span className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-mint sm:mt-2 sm:text-sm">
                  <span className="hidden sm:inline">Explore Properties</span>
                  <span className="sm:hidden">Explore</span>
                  <ArrowRight size={15} className="transition group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Featured ─────────────────────────────────────────── */}
      {featured.length > 0 && (
        <section className="container-page mt-20 sm:mt-28">
          <SectionHeader
            eyebrow="Handpicked"
            title="Featured properties"
            action={
              <Link href="/search" className="btn btn-outline shrink-0">
                View all properties <ArrowRight size={16} />
              </Link>
            }
          >
            Selected listings from across Vizag, chosen by our team for completeness and photo quality.
          </SectionHeader>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => (
              <PropertyCard key={p.id} p={p} />
            ))}
          </div>
        </section>
      )}

      {/* ── Localities ───────────────────────────────────────── */}
      <section className="mt-20 bg-s2/60 py-16 sm:mt-28 sm:py-24">
        <div className="container-page">
          <SectionHeader
            eyebrow="Neighbourhoods"
            title="Explore Vizag by location"
            action={
              <Link href="/map" className="btn btn-dark shrink-0">
                <MapIcon size={16} /> Open the full map
              </Link>
            }
          >
            From the IT corridor in Madhurawada to the beachside calm of Rushikonda — pick a locality to see its listings on the map.
          </SectionHeader>
          <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
            <div className="h-[340px] overflow-hidden rounded-3xl border border-line bg-s1 sm:h-[460px] lg:h-full lg:min-h-[520px]">
              <LocalityMap localities={localities.map((l) => ({ slug: l.slug, name: l.name, lat: l.lat, lng: l.lng, count: l.count }))} />
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
              {popularLocalities.map((l) => (
                <Link
                  key={l.slug}
                  href={`/properties-in-${l.slug}`}
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-line bg-s1 px-4 py-3.5 transition hover:border-mint hover:bg-mint/25"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{l.name}</span>
                    <span className="text-xs text-subtle">
                      {l.count} {l.count === 1 ? "property" : "properties"}
                    </span>
                  </span>
                  <ArrowRight size={16} className="shrink-0 text-subtle transition group-hover:translate-x-0.5 group-hover:text-fg" />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Recently added ───────────────────────────────────── */}
      <section className="container-page mt-20 sm:mt-28">
        <SectionHeader
          eyebrow="Fresh on the market"
          title="Recently added properties"
          action={
            <Link href="/search" className="btn btn-outline shrink-0">
              Browse all <ArrowRight size={16} />
            </Link>
          }
        />
        <RecentProperties initial={recent} />
      </section>

      {/* ── List your property ───────────────────────────────── */}
      <section className="container-page mt-20 sm:mt-28">
        <div className="relative overflow-hidden rounded-[2rem] bg-[#06201B] px-6 py-12 text-white sm:px-12 sm:py-16">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-mint/15 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 left-1/3 size-80 rounded-full bg-coral/15 blur-3xl" />
          <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <p className="eyebrow !text-mint">For owners, agents & builders</p>
              <h2 className="mt-4 text-3xl font-extrabold sm:text-[2.6rem] sm:leading-[1.1]">Have a Property to Sell, Rent or Lease?</h2>
              <p className="mt-4 max-w-lg text-white/75">
                Reach potential buyers and tenants across Vizag. List your property on Mana Vizag Properties and connect with people looking for their next
                property.
              </p>
              <Link href="/list-property" className="btn btn-cta btn-lg mt-8">
                List Your Property <ArrowRight size={18} />
              </Link>
            </div>
            <ol className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {[
                [ClipboardList, "Submit your property details", "Purpose, type, pricing and location in a guided form."],
                [ImagePlus, "Upload images & information", "Photos, floor plans, video and documents — reorder in a click."],
                [Inbox, "Receive enquiries & schedule visits", "Respond to buyers and tenants and manage visit requests."],
              ].map(([Icon, title, text], i) => {
                const I = Icon as typeof ClipboardList;
                return (
                  <li key={i} className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 place-items-center rounded-xl bg-mint text-on">
                        <I size={19} />
                      </span>
                      <span className="text-sm font-bold text-white/50">Step {i + 1}</span>
                    </div>
                    <h3 className="mt-4 font-bold">{title as string}</h3>
                    <p className="mt-1 text-sm text-white/65">{text as string}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* ── Why choose ───────────────────────────────────────── */}
      <section className="container-page mt-20 sm:mt-28">
        <SectionHeader eyebrow="Why Mana Vizag Properties" title="Built around how people actually find homes in Vizag" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            [Compass, "Local property discovery", "Listings organised by Vizag's own neighbourhoods, from Bheemili to Gajuwaka."],
            [Layers, "Multiple property categories", "Flats, houses, villas, plots, offices, shops, warehouses and land — for sale, rent or lease."],
            [MapIcon, "Interactive location-based search", "See every listing at its real location, search around a point, or near you."],
            [MessageCircle, "Direct property enquiries", "Contact owners and agents directly — no hunting for phone numbers."],
            [Upload, "Easy property listing", "A guided form takes about 5–10 minutes, with review before going live."],
            [CalendarCheck, "Convenient visit scheduling", "Pick a date and time slot; the owner confirms or suggests another."],
          ].map(([Icon, title, text]) => {
            const I = Icon as typeof Compass;
            return (
              <div key={title as string} className="card p-6 transition hover:shadow-[var(--shadow-soft)]">
                <span className="grid size-12 place-items-center rounded-2xl bg-mint/40 text-accent dark:bg-s3">
                  <I size={22} />
                </span>
                <h3 className="mt-5 text-lg font-bold">{title as string}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{text as string}</p>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
