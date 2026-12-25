import type { NextConfig } from "next";

const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [];
if (process.env.SUPABASE_URL) {
  try {
    const u = new URL(process.env.SUPABASE_URL);
    remotePatterns.push({ protocol: "https", hostname: u.hostname, pathname: "/storage/v1/object/public/**" });
  } catch {
    // invalid SUPABASE_URL is reported at runtime by the storage adapter
  }
}

const nextConfig: NextConfig = {
  // Canonical URLs, sitemap and emails use NEXT_PUBLIC_SITE_URL; on Netlify fall back to the site's own URL.
  env: {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || "http://localhost:2056",
  },
  // PGlite ships WASM + data files that must be loaded from node_modules at runtime.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  poweredByHeader: false,
  // Dev only: let phones/laptops on the same Wi-Fi open the dev server via its network IP.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
  images: {
    formats: ["image/avif", "image/webp"],
    localPatterns: [{ pathname: "/images/**" }, { pathname: "/api/files/public/**" }],
    remotePatterns,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
