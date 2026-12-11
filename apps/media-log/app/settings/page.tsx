// /settings: privacy and deleting your account. Loaded in the browser
// (SettingsView) because it needs the login session, which lives there.
import type { Metadata } from "next";
import { SettingsView } from "@/components/SettingsView";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return <SettingsView />;
}
