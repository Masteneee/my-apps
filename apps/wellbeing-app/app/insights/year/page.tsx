import type { Metadata } from "next";
import { YearPixelsView } from "@/components/insights/YearPixelsView";

export const metadata: Metadata = { title: "Year in pixels" };

// A whole year of moods, one little square per day. Loaded in the browser,
// like /insights: in demo mode the data only exists in this browser.
export default function YearPixelsPage() {
  return <YearPixelsView />;
}
