import { LabView } from "@/components/LabView";

export const metadata = { title: "Labo · Révise" };

// The lab tab: no account needed, nothing is saved, it all runs in your browser.
export default function Page() {
  return <LabView />;
}
