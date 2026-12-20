"use client";

import Link from "next/link";
import { LESSONS, LESSON_PARTS } from "@/lib/lessons";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";

export function LessonList() {
  const progress = useStore((s) => s.lessons);
  const hydrated = useHydrated();
  const done = hydrated ? LESSONS.filter((l) => progress[l.slug]).length : 0;

  return (
    <div className="max-w-3xl w-full mx-auto px-5 py-8 flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl tracking-tight">Lessons</h1>
          <p className="text-muted mt-1 max-w-xl">
            The terms, the theory, a worked example and a short quiz, then practice days that drill the idea. Start at the top, or
            jump to what you need.
          </p>
        </div>
        <div className="text-right">
          <div className="num text-2xl">
            {done} of {LESSONS.length}
          </div>
          <Link href="/lessons/glossary" className="text-sm underline">
            Glossary of terms
          </Link>
        </div>
      </div>

      {LESSON_PARTS.map((part) => (
        <section key={part} className="flex flex-col">
          <h2 className="text-[11px] uppercase tracking-widest text-muted mb-2">{part}</h2>
          <ol className="flex flex-col divide-y divide-line border-y border-line">
            {LESSONS.filter((l) => l.part === part).map((l) => {
              const n = LESSONS.indexOf(l) + 1;
              const p = hydrated ? progress[l.slug] : undefined;
              return (
                <li key={l.slug}>
                  <Link href={`/lessons/${l.slug}`} className="py-4 flex gap-4 hover:bg-surface -mx-3 px-3 rounded-xl">
                    <span className="num font-serif text-2xl text-muted w-8 shrink-0">{n}</span>
                    <div className="min-w-0">
                      <div className="font-medium">{l.title}</div>
                      <p className="text-sm text-muted mt-1">{l.summary}</p>
                    </div>
                    <span className="ml-auto text-xs text-muted shrink-0 pt-1 num">
                      {p ? `Quiz ${p.score}/${p.total}` : `${l.minutes} min`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
