import type { NextConfig } from "next";

// Security headers sent with every page (added 2026-12-04, security check).
// Each one closes a door attackers commonly use:
// - X-Frame-Options + frame-ancestors: nobody can show our pages inside an
//   invisible frame on their site to trick clicks ("clickjacking").
// - X-Content-Type-Options: the browser never guesses a file's type, so an
//   uploaded text file can't be run as a script.
// - Referrer-Policy: other sites only see our domain, never full page addresses.
// - Permissions-Policy: the app never uses the camera, mic or location, so turn them off.
// - Content-Security-Policy (light version): no plugins (<object>), no changing the
//   base address of links, forms may only send to our own site. A strict script
//   policy needs nonces in Next.js, so it's left for later.
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
];

// Next.js settings.
const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      {
        // The service worker file must never be cached by the browser's normal
        // HTTP cache. Otherwise a phone could keep running an old version for
        // up to 24 hours after we publish a fix.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          // The service worker may only load scripts from our own site.
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
