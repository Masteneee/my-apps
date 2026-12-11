// The root layout wraps EVERY page: <html>, <body>, the nav bar and the auth
// state. Pages are rendered where {children} is.
import type { Metadata } from "next";
import { Big_Shoulders } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { DemoBanner } from "@/components/DemoBanner";
import { NavBar } from "@/components/NavBar";
import { ToastProvider } from "@/components/Toaster";
import "./globals.css";

// The title font. next/font downloads it once when the app is built and serves
// it from our own site, so visitors' browsers never contact Google.
// opsz (optical size) lets the letters adapt: sturdier when small, finer when big.
const marquee = Big_Shoulders({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-marquee",
  display: "swap",
  // Next.js has no size data for this font, so it can't build a matching
  // stand-in. We pick narrow fonts most computers already have instead.
  adjustFontFallback: false,
  fallback: ["Arial Narrow", "Roboto Condensed", "sans-serif"],
});

export const metadata: Metadata = {
  // "%s" is replaced by each page's own title, e.g. "Log in · Media Log".
  title: { default: "Media Log", template: "%s · Media Log" },
  description: "Log, rate and review everything you watch, read and play.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={marquee.variable}>
      <body className="min-h-screen bg-page text-ink antialiased">
        <AuthProvider>
          {/* ToastProvider: the "Saved / Undo" messages at the bottom (components/Toaster.tsx). */}
          <ToastProvider>
            <DemoBanner />
            <NavBar />
            {/* max-w + mx-auto centres the content; px-4 keeps a gap on phones. */}
            <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:py-12">{children}</main>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
