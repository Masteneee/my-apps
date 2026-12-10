// /import: bring your lists in from AniList (anime + manga) and Steam (games).
// Loaded in the browser (ImportView) because the logs are saved through
// getMediaStore(), which lives in the browser in demo mode.
import type { Metadata } from "next";
import { ImportView } from "@/components/ImportView";

export const metadata: Metadata = { title: "Import" };

export default function ImportPage() {
  return <ImportView />;
}
