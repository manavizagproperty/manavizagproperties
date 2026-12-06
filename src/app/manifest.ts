import type { MetadataRoute } from "next";

// Served at /manifest.webmanifest. Icons are rendered from public/logo.svg.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mana Vizag Properties",
    short_name: "Mana Vizag",
    description: "Buy, rent and lease property in Visakhapatnam.",
    start_url: "/",
    display: "standalone",
    background_color: "#F5FAF9",
    theme_color: "#052F24",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/logo-512.png", sizes: "512x512", type: "image/png" },
      { src: "/logo.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
