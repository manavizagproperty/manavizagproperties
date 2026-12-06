import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { CompareTray } from "@/components/layout/compare-tray";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { Providers, type ClientUser } from "@/components/providers";
import { getCurrentUser } from "@/lib/auth/session";
import { SITE } from "@/lib/constants";
import { getCompareIds, getFavouriteIds, getUnreadCount } from "@/lib/data/user";
import "./globals.css";

// Every page reads the session (header, wishlist, compare) and live listing data, so nothing is prerendered at build time.
export const dynamic = "force-dynamic";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "Mana Vizag Properties — Buy, Rent & Lease Property in Visakhapatnam",
    template: "%s | Mana Vizag Properties",
  },
  description:
    "Search flats, independent houses, villas, plots and commercial spaces for sale, rent and lease across Visakhapatnam (Vizag). Explore on an interactive map, compare and schedule visits.",
  applicationName: SITE.name,
  openGraph: {
    type: "website",
    siteName: SITE.name,
    locale: "en_IN",
    images: [{ url: "/images/hero.jpg", width: 2000, height: 1333, alt: "Modern home — Mana Vizag Properties" }],
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
  // Search engine ownership checks (Google Search Console / Bing Webmaster Tools), set in the host's env vars.
  verification: {
    ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
    ...(process.env.BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } } : {}),
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5FAF9" },
    { media: "(prefers-color-scheme: dark)", color: "#071211" },
  ],
};

// Light is the default; the saved choice is applied before paint to avoid a flash.
const themeScript = `try{if(localStorage.getItem('mvp-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const [favourites, compare, unread] = user
    ? await Promise.all([getFavouriteIds(user.id), getCompareIds(user.id), getUnreadCount(user.id)])
    : [[], [], 0];

  const clientUser: ClientUser | null = user
    ? {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        phoneVerified: user.phoneVerified,
        emailVerified: user.emailVerified,
        hasPassword: user.hasPassword,
        roles: user.roles,
      }
    : null;

  return (
    <html lang="en-IN" className={manrope.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[3000] focus:rounded-xl focus:bg-mint focus:px-4 focus:py-2 focus:font-bold focus:text-on"
        >
          Skip to content
        </a>
        <Providers user={clientUser} favourites={favourites} compare={compare}>
          <Header unread={unread} />
          <main id="main">{children}</main>
          <Footer />
          <CompareTray />
        </Providers>
      </body>
    </html>
  );
}
