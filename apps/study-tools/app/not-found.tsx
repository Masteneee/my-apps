import Link from "next/link";
export default function NotFound() {
  return (
    <p>
      Page introuvable. <Link href="/" className="underline">Retour à mes cours</Link>
    </p>
  );
}
