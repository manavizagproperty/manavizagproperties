# Mana Vizag Properties

A full-stack real estate marketplace for **Visakhapatnam (Vizag)**: search, map-based discovery, enquiries, visit scheduling, owner listings with admin approval, and dashboards for buyers, owners/agents and administrators.

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Manrope
- **Backend:** Next.js route handlers, Drizzle ORM, PostgreSQL
- **Database:** any PostgreSQL 14+ (Supabase, Neon, RDS…) via `DATABASE_URL`; with no `DATABASE_URL`, an **embedded PostgreSQL (PGlite)** stored in `./.data/pglite`, so local development needs no install
- **Maps:** Leaflet + OpenStreetMap tiles (configurable), marker clustering, Nominatim-compatible geocoding, Overpass (OSM) for nearby places
- **Auth:** email/mobile + password, OTP login, OTP verification, Google OAuth (optional), role-based access, httpOnly DB sessions
- **Notifications:** in-app (always on), plus email (Resend), SMS (Twilio / MSG91) and WhatsApp (Meta Cloud API) when configured

---

## Quick start (local)

Requirements: **Node.js 20.9+** (developed on Node 24).

```bash
npm install
npm run dev          # migrates + seeds the embedded database on first run, then starts Next.js
```

Open http://localhost:2056.

To open it from a phone or another computer on the same Wi-Fi, start it with `npm run dev -- --hostname 0.0.0.0` and use the **Network** address it prints (e.g. `http://192.168.1.104:3000`).

> The embedded database can be used by **one process at a time**. A lock file (`.data/pglite.lock`) enforces this: if a dev server is already running, a second `npm run dev` or any `db:*` script stops with "already in use by another process" instead of damaging the data. Stop the running server (Ctrl+C) first.

### Sample accounts (created by the seed)

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@manavizag.local` | `Admin@12345` (set `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` to change) |
| Property owner (+ buyer) | `owner@sample.manavizag.local` | `Owner@12345` |
| Agent | `agent@sample.manavizag.local` | `Agent@12345` |
| Builder | `builder@sample.manavizag.local` | `Builder@12345` |
| Buyer / tenant | `buyer@sample.manavizag.local` | `Buyer@12345` |

### Sample data

The seed creates 20 Vizag localities, 12 property categories, 26 amenities and **45 sample listings** (41 live, 2 pending approval, 1 sold, 1 draft). Every sample listing is:

- flagged `is_sample` and shown with a **"Sample listing"** badge and banner everywhere
- illustrated with stock photos (in `public/images/sample`), not photos of real Vizag properties
- **not verified**, and starts with **zero views** (no fabricated badges or statistics)
- placed within ~600 m of its locality centre (approximate coordinates — adjust in Admin → Localities)
- given a non-routable `.local` email and a placeholder phone number, so no real person is ever contacted
- excluded from structured data and marked `noindex`

Remove all sample listings and sample accounts before going live:

```bash
npm run db:remove-samples
```

### OTP codes in development

When no SMS/email provider is configured **and** the app is not running in production, OTP requests return the code to the browser. It appears in a clearly labelled "Development mode — provider not configured" notice with a **Fill in** button, and is also printed in the server console. In production with no provider configured, OTP requests fail with a clear "not configured" message. Set `OTP_DEV_MODE=false` to disable the development behaviour locally.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | `db:setup` then `next dev` |
| `npm run build` / `npm start` | Production build / server |
| `npm run typecheck` | TypeScript check |
| `npm run db:setup` | Apply migrations; seed if the database is empty (idempotent) |
| `npm run db:migrate` | Apply migrations only (use this in production) |
| `npm run db:seed` | Seed an empty database |
| `npm run db:reset` | **Wipe everything** and reseed |
| `npm run db:remove-samples` | Delete sample listings and sample accounts |
| `npm run db:generate` | Generate a new SQL migration after editing `src/lib/db/schema.ts` |

> **Stop the dev server before running `db:reset`, `db:seed` or `db:remove-samples`** against the embedded database (the lock file will refuse otherwise).

---

## Environment variables

Copy `.env.example` to `.env.local`. Everything is optional locally. Each service below is only used when configured, and the app says so in the UI (and in **Admin → Notification log**) instead of pretending it worked.

| Area | Variables | Without it |
|---|---|---|
| Site URL | `NEXT_PUBLIC_SITE_URL` | Netlify's own site URL on Netlify, otherwise `http://localhost:2056` (used for canonical URLs, sitemap, OAuth, emails) |
| Database | `DATABASE_URL` (or `NETLIFY_DATABASE_URL`), `DATABASE_SSL`, `PGLITE_DATA_DIR` | Embedded PGlite in `.data/pglite` locally; deployed builds stop with a clear error (blocked on Netlify/Vercel, and in production unless `ALLOW_PGLITE_IN_PRODUCTION=true`) |
| Auth secret | `AUTH_SECRET` (≥ 16 chars) | Insecure dev secret locally; **required in production** |
| Google login | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google button hidden. Redirect URI: `{SITE_URL}/api/auth/google/callback` |
| Email | `RESEND_API_KEY`, `EMAIL_FROM` | Emails logged as "not configured" |
| SMS | `SMS_PROVIDER=twilio` + `TWILIO_*`, or `SMS_PROVIDER=msg91` + `MSG91_*` (DLT templates) | SMS logged as "not configured"; OTP codes shown on screen locally (and on demo deployments with `OTP_DEMO_MODE=true`) |
| WhatsApp | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME` (approved template with one `{{1}}` body variable) | Not sent |
| File storage | `STORAGE_DRIVER=supabase`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLIC_BUCKET`, `SUPABASE_PRIVATE_BUCKET` | Files saved under `./storage` and served by `/api/files` (private documents are access-controlled) |
| Map tiles | `NEXT_PUBLIC_MAP_TILE_URL`, `NEXT_PUBLIC_MAP_ATTRIBUTION` | OpenStreetMap standard tiles (fine for development; use a commercial tile provider for production traffic) |
| Geocoding | `GEOCODER_BASE_URL`, `GEOCODER_API_KEY`, `GEOCODER_USER_AGENT` | Public Nominatim (1 request/second, cached). Set an identifying User-Agent per Nominatim's policy |
| Nearby places | `OVERPASS_URL` | Public Overpass API (cached 7 days) |
| Business details | `NEXT_PUBLIC_CONTACT_*`, `NEXT_PUBLIC_SOCIAL_*` | Contact details and social icons are hidden until set |

**Secrets never reach the browser:** only `NEXT_PUBLIC_*` variables are exposed, and those contain no secrets.

---

## Deploying on Netlify (with Supabase)

**Supabase is recommended** because one account gives you both the PostgreSQL database and the file storage that property photos and documents need. (Neon or Netlify DB also work for the database, but then you'd still need Supabase Storage for uploads.)

The repo includes a `netlify.toml`. Every deploy first runs `npm run db:setup`, which:
- creates the Supabase storage buckets if they're missing
- applies the database migrations
- seeds an empty database

It then runs the Next.js build. If a required setting is missing, the build stops with a message naming it, instead of publishing a broken site.

### 1. Create the Supabase project
1. At supabase.com, create a **New project**. Choose region **South Asia (Mumbai)** and set a **database password**. Letters and numbers only is easiest; characters like `@ : / ? #` would need URL-encoding in the connection string.
2. **Database connection string:** click **Connect** (top bar) → **Transaction pooler** (port **6543**, made for serverless hosts like Netlify), copy the URI and replace `[YOUR-PASSWORD]` with your database password. Don't use the "Direct connection" string: on the free plan it's IPv6-only and Netlify can't reach it.
3. **Storage keys:** go to **Project Settings → API Keys**. Copy the **Project URL** and the **secret** key (`sb_secret_…`, or the legacy `service_role` key). Keep it private: it bypasses all access rules.

### 2. Add environment variables in Netlify
In Netlify → **Site configuration → Environment variables**:

| Variable | Value |
|---|---|
| `DATABASE_URL` | the Transaction pooler URI from step 1.2 |
| `AUTH_SECRET` | a random string of 32+ characters, e.g. from `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `SEED_ADMIN_EMAIL` | the email you'll log in to the admin dashboard with |
| `SEED_ADMIN_PASSWORD` | a strong password, 10+ characters (the README example password is refused) |
| `STORAGE_DRIVER` | `supabase` |
| `SUPABASE_URL` | the Project URL from step 1.3 |
| `SUPABASE_SERVICE_ROLE_KEY` | the secret key from step 1.3 |
| `OTP_DEMO_MODE` | optional, `true` for a **demo only**: see below |

SSL for Supabase is switched on automatically, so `DATABASE_SSL` isn't needed. The buckets `property-media` (public) and `property-documents` (private) are created on the first deploy.

### 3. Deploy
**Deploys → Trigger deploy → Clear cache and deploy site.** The first deploy creates the tables and loads the reference data and sample listings. Then log in with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.

**Sample accounts can't log in on deployed sites.** They're created without passwords, because their example passwords are public in this README.

**OTP codes** (registration, visit booking, enquiries) need an SMS provider (Twilio/MSG91) and/or email (Resend). For a **demo**, `OTP_DEMO_MODE=true` shows registration and contact-verification codes on screen instead. Login, password-reset and contact-change codes are never shown. Don't use demo mode for a real launch: it means phone numbers aren't truly verified.

**Free-plan note:** Supabase pauses free projects after 7 days without activity. Restore it with one click in the Supabase dashboard, or use a paid plan for a live site.

## Deploying to production (any host)

1. Create a PostgreSQL database (e.g. Supabase) and set `DATABASE_URL` (`DATABASE_SSL=true` if required).
2. Set `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, and the providers you want (email/SMS/WhatsApp/Google/storage).
3. Run migrations: `npm run db:migrate`. For an empty database, run `npm run db:seed` once to create localities, categories, amenities and the admin account, then `npm run db:remove-samples`.
4. `npm run build && npm start` (or deploy to Vercel / any Node host). Rate limiting is in-memory per instance — swap `src/lib/server/rate-limit.ts` for Redis/Upstash if you run several instances.
5. With Supabase storage, create a **public** bucket for images/videos and a **private** bucket for documents.

---

## What's included

**Discovery**
- Homepage: hero search (Buy/Rent/Lease, multi-locality autocomplete + address search, type, budget, BHK, advanced search), category cards, featured listings, a locality map with live counts, recently added (sortable), owner CTA, and footer. All counts come from the database.
- Search (`/search`, `/map`, SEO landing pages): every filter in the brief — purpose, new/resale, type, locality, budget, BHK, bedrooms, bathrooms, area, furnishing, possession, age, floor, total floors, parking, facing, gated, amenities, owner/agent/builder, verified, rent terms (deposit, maintenance, available from) and lease terms (duration, advance, usage). Filters combine and update the results and map markers together. Includes sort, active-filter chips, result count, live "Show N properties" count in the filter drawer, and **shareable URLs**.
- Map: real Leaflet map, price-label pins coloured by Buy/Rent/Lease, clustering, preview card with View Details + Schedule Visit, "Search as I move the map" / "Search this area", "Search around a point" with a 1–10 km radius, "Near me" (only after permission), locality boundaries (when GeoJSON is provided), list/split/map toggle, and full-screen on mobile.
- SEO landing pages: `/buy-properties-in-vizag`, `/rent-properties-in-vizag`, `/lease-properties-in-vizag`, `/new-properties-in-vizag`, `/resale-properties-in-vizag`, `/commercial-properties-in-vizag`, `/apartments-for-sale-in-madhurawada`, `/flats-for-rent-in-mvp-colony`, `/plots-for-sale-in-anandapuram`, `/properties-in-{locality}` and more (see `src/lib/search/seo.ts`).

**Property page** (`/property/{title-slug}-{listing-id}`): gallery with full-screen lightbox, floor plans, video and virtual-tour tabs; key facts; full details table; amenities; verification status; private documents (owner/admin only); map with nearby schools, hospitals, shopping, transport and landmarks (OpenStreetMap); sticky contact panel (call and WhatsApp only if the owner allowed it, otherwise enquiry); mobile bottom bar; wishlist, compare, share and report; similar properties; RealEstateListing and Breadcrumb JSON-LD.

**Visits:** date + slot picker with live availability, OTP-verified mobile, a database-level unique index that prevents double booking, owner confirm / reschedule / decline / complete, visitor cancel, notifications on every change, booking reference, and guest tracking at `/track`.

**Listing wizard** (`/list-property`): 8 guided steps (purpose → type → details → pricing → location with draggable map pin and address search → photos/floor plans/video/documents with progress, reorder and remove → owner details with OTP → preview & submit). Includes Save as Draft (local autosave plus a server draft) and Preview Listing. New listings go to **admin approval**. Edits to live listings: price/availability changes go live immediately; material changes are re-reviewed.

**Dashboards:** saved, recently viewed, enquiries (sent and received, with status and notes), visits (mine and requests), comparison (up to 4), notifications, settings (profile, roles, OTP-verified contact changes, password, notification channels), and my listings (performance counts, edit, deactivate/reactivate, mark sold/rented/leased, delete).

**Admin:** analytics (totals, pending, sold, rentals, users, enquiries, scheduled visits, most-searched locations, most-viewed properties); property moderation (approve, reject with reason, feature, verify with note, unpublish, remove, edit, approval history, reports); users (status, roles, contact verification); enquiries (status + assignment); visits; localities (incl. GeoJSON boundaries); categories (new types appear everywhere automatically); reports; contact messages; and an integration status + notification delivery log.

**Business rules enforced in code:** only approved listings are public; closed listings leave search; listings belong to their owner; private documents are restricted to the owner and admins; contact numbers are shown only with permission; verified and unverified listings are clearly distinguished; nothing is fabricated; enquiries and visits are explicitly not agreements; and there is no payment flow.

---

## Project structure

```
src/app/                 pages (App Router) and API route handlers (src/app/api/**)
src/components/          UI: layout, search, map (Leaflet), property, listing wizard, dashboard, admin
src/lib/db/              Drizzle schema + client (PostgreSQL / PGlite)
src/lib/data/            query layer (search engine, filter options, dashboards)
src/lib/auth/            sessions, passwords (scrypt), OTP, signed verification tokens
src/lib/notify/          in-app + email/SMS/WhatsApp providers with delivery logging
src/lib/server/          API helpers, rate limiting, geocoding/nearby, listing workflow
src/lib/search/          URL ⇄ filter parsing, SEO slug parsing
drizzle/                 SQL migrations
scripts/                 migrate / setup / seed / remove-samples
public/images/           hero, category and sample listing photos (stock)
```

## Before launch — needs your input

- Replace the stock photos (`public/images/hero.jpg`, `public/images/categories/*`) with your own Vizag photography if you prefer.
- Have the **Privacy Policy, Terms and Disclaimer** templates reviewed by a lawyer and add the Grievance Officer details.
- Check locality centre coordinates and PIN codes in Admin → Localities, and add boundary GeoJSON where you have reliable data.
- Configure the email/SMS/WhatsApp providers (SMS in India requires DLT-registered templates).
- Choose a production map tile provider and set an identifying geocoder User-Agent.
