// Wraps every page: <html>, the top bar and the login state.
import type { Metadata, Viewport } from "next";
import { Bitter } from "next/font/google";
import "katex/dist/katex.min.css"; // the fonts and spacing KaTeX needs for math
import { AuthProvider } from "@/components/AuthProvider";
import { DemoBanner } from "@/components/DemoBanner";
import { NavBar } from "@/components/NavBar";
import "./globals.css";

// The heading font: Bitter, a slab serif that looks like a textbook's titles.
// next/font downloads it once when the app is built and serves it from our own
// site, so browsers never contact Google. It's a "variable" font: one file
// holds every weight. It sets the CSS variable --font-bitter, which
// app/globals.css turns into the font-display class.
const bitter = Bitter({ subsets: ["latin"], variable: "--font-bitter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Révise", template: "%s · Révise" },
  description: "Cartes de révision avec LaTeX, pour le cégep.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f7f2" },
    { media: "(prefers-color-scheme: dark)", color: "#11141b" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={bitter.variable}>
      <body className="min-h-dvh bg-page text-ink antialiased">
        {/* Skip link: invisible until you press Tab, then it lets keyboard users jump past the banner and nav straight to the page. */}
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-3 focus:font-medium focus:text-ink focus:shadow-lg">
          Aller au contenu
        </a>
        <AuthProvider>
          <DemoBanner />
          <NavBar />
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-2xl px-5 pt-6 pb-10">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
