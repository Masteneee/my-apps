// What a phone reads when you choose "Add to Home Screen": the name and icon to
// show, and "standalone" = open without the browser's address bar, like an app.
// Next.js serves this as /manifest.webmanifest and links it from every page.
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Media Log",
    short_name: "Media Log",
    description: "Log, rate and review everything you watch, read and play.",
    start_url: "/",
    display: "standalone",
    // Keep in sync with --page in globals.css (the splash screen while it opens).
    background_color: "#fbf9f8",
    theme_color: "#fbf9f8",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      // "maskable": Android cuts it into a circle or a rounded square itself.
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
