import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description: "Answers about searching, listing, enquiries, visit scheduling and verification on Mana Vizag Properties.",
  alternates: { canonical: "/faqs" },
};

const FAQS: { section: string; items: [string, string][] }[] = [
  {
    section: "Finding a property",
    items: [
      ["Is it free to search and contact owners?", "Yes. Searching, saving properties, comparing and sending enquiries are free."],
      ["How does the map search work?", "Every listing is pinned at the location its owner provided. Search a locality or address, move the map with “Search as I move the map”, or tap “Near me”. The buttons on the map filter by type — residential, plots, commercial or farm land."],
      ["What does “Verified” mean?", "Our team has checked the listing details against information supplied by the owner. It is not a legal title opinion — always verify documents yourself before paying."],
      ["Why do some listings say “Sample listing”?", "Those are demonstration listings used while the platform is being tested. They are not real offers and use stock photos."],
    ],
  },
  {
    section: "Enquiries & visits",
    items: [
      ["How do I schedule a visit?", "Open a property and choose “Schedule a Visit”. Pick a date and time slot, enter your name and mobile number and tap “Book visit” — no sign-in or code needed. The owner or agent calls you to confirm, and you can check the status any time on the Track page with your booking reference."],
      ["Is a visit request a booking or token payment?", "No. Enquiries and visit requests are not purchase or rental agreements, and we don't take token payments."],
      ["How do I track my request without an account?", "Use the reference number you received on the Track page together with your mobile number."],
    ],
  },
  {
    section: "Listing a property",
    items: [
      ["Who can list a property?", "Owners, authorised agents/brokers and builders. You'll verify your mobile number, and every listing is reviewed before it goes live."],
      ["How long does approval take?", "Most listings are reviewed within one working day. If changes are needed, you'll see the reviewer's note in My Listings."],
      ["Is my phone number public?", "Only if you choose “Show my mobile number on the listing”. Otherwise people reach you through enquiries and visit requests."],
      ["Who can see the documents I upload?", "Only you and our verification team. Documents are never shown on the public listing."],
      ["How do I mark a property as sold or rented?", "In My Listings, use “Mark as sold / rented / leased”. It's removed from search immediately."],
    ],
  },
];

export default function FaqsPage() {
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.flatMap((s) => s.items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } }))),
  };
  return (
    <div className="container-page max-w-3xl py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <p className="eyebrow mb-3">Help</p>
      <h1 className="text-4xl font-extrabold">Frequently asked questions</h1>
      {FAQS.map((s) => (
        <section key={s.section} className="mt-10">
          <h2 className="mb-3 text-lg font-bold">{s.section}</h2>
          <div className="space-y-2">
            {s.items.map(([q, a]) => (
              <details key={q} className="group card overflow-hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown size={18} className="shrink-0 text-subtle transition group-open:rotate-180" />
                </summary>
                <p className="px-4 pb-4 leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
      <p className="mt-10 text-muted">
        Still have a question?{" "}
        <Link href="/contact" className="font-semibold text-accent underline">
          Contact us
        </Link>
        .
      </p>
    </div>
  );
}
