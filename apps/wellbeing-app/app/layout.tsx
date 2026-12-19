// The root layout wraps EVERY page: <html>, <body>, the top bar and the auth
// state. Pages are rendered where {children} is.
import type { Metadata, Viewport } from "next";
import { Recursive } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import { DemoBanner } from "@/components/DemoBanner";
import { NavBar } from "@/components/NavBar";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import "./globals.css";

// The heading font. next/font downloads it once when the app is built and
// serves it from our own site, so it also works offline and visitors'
// browsers never contact Google. CASL is Recursive's "casual" setting
// (0 = neat, 1 = like handwriting); globals.css turns it up for headings.
const recursive = Recursive({
  subsets: ["latin"],
  axes: ["CASL"],
  variable: "--font-recursive",
  display: "swap",
});

export const metadata: Metadata = {
  // "%s" is replaced by each page's own title, e.g. "Log in · Wellbeing".
  title: { default: "Wellbeing", template: "%s · Wellbeing" },
  description: "A calm 5-minute daily check-in: mood, screen time, gratitude, journal and habits.",
  applicationName: "Wellbeing",
  // iPhones ignore parts of the manifest; these tags tell Safari the same things.
  appleWebApp: { capable: true, title: "Wellbeing", statusBarStyle: "default" },
};

// Phone screen settings (Next.js turns this into <meta name="viewport"> and
// <meta name="theme-color">). The colour matches --page in globals.css.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the page use the whole screen on phones with a notch; the bar and
  // main area add "safe-area" padding so nothing hides behind it.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f4ef" },
    { media: "(prefers-color-scheme: dark)", color: "#101613" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={recursive.variable}>
      <body className="min-h-dvh bg-page text-ink antialiased">
        {/* Skip link: invisible until you press Tab, then it lets keyboard users jump past the banner and nav straight to the page. */}
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-3 focus:font-medium focus:text-ink focus:shadow-lg">
          Skip to content
        </a>
        <AuthProvider>
          <DemoBanner />
          <NavBar />
          {/* Mobile first: a narrow column (max-w-md) that also looks calm on a computer. */}
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-md px-5 pt-6 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
            {children}
          </main>
        </AuthProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
