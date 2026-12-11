// Shown for a link that leads nowhere (a deleted deck, a typo in the address).
import Link from "next/link";
import { EmptyPage } from "@/components/EmptyPage";
import { buttonPrimary } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="space-y-4">
      <EmptyPage picture="cards" title="Cette page n'existe pas">
        Le lien est peut-être ancien, ou le paquet a été supprimé.
      </EmptyPage>
      <Link href="/" className={buttonPrimary}>Retour à mes cours</Link>
    </div>
  );
}
