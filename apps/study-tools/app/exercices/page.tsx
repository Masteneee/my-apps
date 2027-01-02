import Link from "next/link";
import { RichTextStatic as RichText } from "@/components/RichTextStatic"; // server version: KaTeX runs here, not in the browser
import { card, link } from "@/components/ui";
import { GENERATORS } from "@/lib/practice";

export const metadata = { title: "Exercices · Révise" };

// The list of practice generators, by subject. No account needed: the
// exercises are made in your browser and nothing is saved.
export default function Page() {
  const subjects = [...new Set(GENERATORS.map((g) => g.subject))];
  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className={`${link} text-sm`}>← Accueil</Link>
        <h1 className="mt-2 text-2xl font-semibold">Exercices</h1>
        <p className="text-muted">Une nouvelle question à chaque fois.</p>
      </div>
      {subjects.map((subject) => (
        <section key={subject} className="space-y-3" aria-labelledby={`s-${subject}`}>
          <h2 id={`s-${subject}`} className="font-semibold">{subject}</h2>
          <ul className="space-y-3">
            {GENERATORS.filter((g) => g.subject === subject).map((g) => (
              <li key={g.id}>
                <Link href={`/exercices/${g.id}`} className={`${card} block hover:bg-accent-soft`}>
                  <span className="block font-semibold">{g.title}</span>
                  <span className="text-sm text-muted"><RichText text={g.description} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
