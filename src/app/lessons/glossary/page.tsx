import Link from "next/link";
import { glossary } from "@/lib/lessons";

export const metadata = { title: "Glossary · Paper Hands" };

export default function GlossaryPage() {
  const terms = glossary();
  const letters = [...new Set(terms.map((t) => t.term[0].toUpperCase()))];
  return (
    <div className="max-w-3xl w-full mx-auto px-5 py-8 flex flex-col gap-6">
      <div>
        <Link href="/lessons" className="text-sm text-muted underline">
          Lessons
        </Link>
        <h1 className="font-serif text-4xl tracking-tight mt-1">Glossary</h1>
        <p className="text-muted mt-1">{terms.length} terms from the lessons, each linked to where it&apos;s taught.</p>
      </div>
      <nav className="flex flex-wrap gap-1.5 text-sm" aria-label="Jump to letter">
        {letters.map((l) => (
          <a key={l} href={`#letter-${l}`} className="size-8 grid place-items-center rounded-full bg-surface">
            {l}
          </a>
        ))}
      </nav>
      {letters.map((letter) => (
        <section key={letter} id={`letter-${letter}`} className="scroll-mt-20">
          <h2 className="font-serif text-2xl mb-1">{letter}</h2>
          <dl className="divide-y divide-line border-y border-line">
            {terms
              .filter((t) => t.term[0].toUpperCase() === letter)
              .map((t) => (
                <div key={`${t.term}-${t.lesson.slug}`} className="py-3 grid sm:grid-cols-[180px_1fr] gap-x-6 gap-y-1">
                  <dt className="font-medium">{t.term}</dt>
                  <dd className="text-sm">
                    {t.def}{" "}
                    <Link href={`/lessons/${t.lesson.slug}`} className="text-muted underline whitespace-nowrap">
                      {t.lesson.title}
                    </Link>
                  </dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
