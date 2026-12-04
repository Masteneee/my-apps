import type { NextConfig } from "next";
import { COVER_HOSTS } from "./lib/media/covers";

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
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  images: {
    // Stage 7: <Image> (next/image) may resize and convert covers from these
    // hosts only. Any other address gets "400 Bad Request" from /_next/image, so
    // nobody can use our server to resize their own pictures. The host list
    // lives in lib/media/covers.ts, shared with the Poster component.
    remotePatterns: COVER_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname, pathname: "/**" })),
    // Covers of a given item never change, so the resized copy can be kept a
    // long time (30 days, in seconds) instead of the default 4 hours. Fewer
    // re-downloads = faster pages and fewer "image optimizations" counted by Vercel.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
};

export default nextConfig;
