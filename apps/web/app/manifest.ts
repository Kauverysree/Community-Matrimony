import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Community Matrimony",
    short_name: "CM Matrimony",
    description: "Find your perfect match.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#d84e71",
    // NOTE: these are flat placeholder squares generated for wiring/testing
    // purposes (see apps/web/public/icons) - swap for real branded artwork,
    // including a proper maskable variant with safe-zone padding, before
    // shipping. A non-safe-zoned icon marked `purpose: "maskable"` gets
    // badly cropped on Android/some launchers, so these are `"any"` only.
    icons: [
      { src: "/icons/icon-16.png", sizes: "16x16", type: "image/png" },
      { src: "/icons/icon-32.png", sizes: "32x32", type: "image/png" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
