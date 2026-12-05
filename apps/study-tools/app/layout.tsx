// Wraps every page: <html>, the top bar and the login state.
import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css"; // the fonts and spacing KaTeX needs for math
import { AuthProvider } from "@/components/AuthProvider";
import { DemoBanner } from "@/components/DemoBanner";
import { NavBar } from "@/components/NavBar";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Révise", template: "%s · Révise" },
  description: "Cartes de révision avec LaTeX, pour le cégep.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0c0f" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-dvh bg-page text-ink antialiased">
        <AuthProvider>
          <DemoBanner />
          <NavBar />
          <main className="mx-auto w-full max-w-2xl px-5 pt-6 pb-10">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
