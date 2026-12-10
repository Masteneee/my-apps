"use client";
// Chooses what "/" shows:
// - signed in with a username -> your home screen (HomeDashboard)
// - everyone else             -> the landing page, passed in as `children`
// The landing page stays a Server Component (plain HTML from app/page.tsx);
// passing it as children is how a client component can show server-made HTML.

import { useAuth } from "./AuthProvider";
import { HomeDashboard } from "./HomeDashboard";

export function HomeScreen({ children }: { children: React.ReactNode }) {
  const { status, profile, profileLoading } = useAuth();
  // Still checking who you are: show nothing for a moment, so the landing
  // page doesn't flash before your home screen appears.
  if (status === "loading" || (status === "signed-in" && profileLoading)) return null;
  if (status === "signed-in" && profile) return <HomeDashboard />;
  return <>{children}</>;
}
