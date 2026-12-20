"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ARCHETYPES, type DayArchetype } from "@/data/synthetic";
import { LESSONS, lessonBySlug } from "@/lib/lessons";
import { useStore } from "@/lib/store";

export function LessonView({ slug }: { slug: string }) {
  const lesson = lessonBySlug(slug)!;
  const index = LESSONS.indexOf(lesson);
  const next = LESSONS[index + 1];
  const router = useRouter();
  const start = useStore((s) => s.start);
  const quitSession = useStore((s) => s.quitSession);
  const saveQuiz = useStore((s) => s.saveQuiz);
  const [answers, setAnswers] = useState<(number | undefined)[]>(() => lesson.quiz.map(() => undefined));
  const [checked, setChecked] = useState(false);
  const score = answers.filter((a, i) => a === lesson.quiz[i].answer).length;

  const drill = async (id: DayArchetype) => {
    quitSession();
    router.push("/");
    await start({ kind: "sim", archetype: id, seed: Math.floor(Math.random() * 1e9), blind: false });
  };

  return (
    <article className="max-w-3xl w-full mx-auto px-5 py-8 flex flex-col gap-8">
      <header>
        <Link href="/lessons" className="text-sm text-muted underline">
          Lessons
        </Link>
        <div className="text-[11px] uppercase tracking-widest text-muted mt-4">
          Lesson {index + 1} · {lesson.part} · {lesson.minutes} min
        </div>
        <h1 className="font-serif text-4xl tracking-tight mt-1">{lesson.title}</h1>
        <p className="text-muted mt-2 text-lg leading-relaxed">{lesson.summary}</p>
      </header>

      {lesson.sections.map((s) => (
        <section key={s.heading} className="flex flex-col gap-3">
          <h2 className="font-serif text-2xl">{s.heading}</h2>
          {s.body.map((p, i) => (
            <p key={i} className="leading-relaxed">
              {p}
            </p>
          ))}
        </section>
      ))}

      {lesson.example && (
        <section className="bg-note rounded-2xl p-5 flex flex-col gap-2">
          <div className="text-[11px] uppercase tracking-widest text-muted">Worked example</div>
          <h2 className="font-medium text-lg">{lesson.example.title}</h2>
          <ol className="flex flex-col gap-1.5 list-decimal pl-5 num">
            {lesson.example.lines.map((l, i) => (
              <li key={i} className="leading-relaxed">
                {l}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="font-serif text-2xl">Terms</h2>
        <dl className="divide-y divide-line border-y border-line">
          {lesson.terms.map((t) => (
            <div key={t.term} className="py-3 grid sm:grid-cols-[180px_1fr] gap-x-6 gap-y-1">
              <dt className="font-medium">{t.term}</dt>
              <dd className="text-sm">{t.def}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-2xl">Check yourself</h2>
        {lesson.quiz.map((q, qi) => {
          const picked = answers[qi];
          return (
            <fieldset key={qi} className="border border-line rounded-2xl p-5 flex flex-col gap-2">
              <legend className="px-1 font-medium">
                {qi + 1}. {q.q}
              </legend>
              {q.options.map((o, oi) => {
                const right = checked && oi === q.answer;
                const wrong = checked && picked === oi && oi !== q.answer;
                return (
                  <label
                    key={oi}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2 cursor-pointer ${
                      right ? "bg-up-soft" : wrong ? "bg-down-soft" : picked === oi ? "bg-surface" : "hover:bg-surface"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`q${qi}`}
                      className="size-4"
                      checked={picked === oi}
                      disabled={checked}
                      onChange={() => setAnswers((a) => a.map((x, i) => (i === qi ? oi : x)))}
                    />
                    {o}
                  </label>
                );
              })}
              {checked && <p className="text-sm text-muted mt-1">{q.why}</p>}
            </fieldset>
          );
        })}
        {!checked ? (
          <button
            disabled={answers.some((a) => a === undefined)}
            onClick={() => {
              setChecked(true);
              saveQuiz(lesson.slug, score, lesson.quiz.length);
            }}
            className="self-start h-11 px-5 rounded-full bg-btn text-btn-text font-medium disabled:opacity-40"
          >
            Check answers
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-4" role="status">
            <span className="num text-lg">
              {score} of {lesson.quiz.length} correct
            </span>
            <button
              onClick={() => {
                setChecked(false);
                setAnswers(lesson.quiz.map(() => undefined));
              }}
              className="h-10 px-4 rounded-full border border-line text-sm"
            >
              Try again
            </button>
          </div>
        )}
      </section>

      {lesson.drills.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-serif text-2xl">Practise it</h2>
          <p className="text-muted -mt-1">Each practice day is a fresh simulated session built around this idea. You get a debrief at the close.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {lesson.drills.map((id) => (
              <button key={id} onClick={() => drill(id)} className="text-left border border-line rounded-2xl p-5 hover:bg-surface flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{ARCHETYPES[id].name}</span>
                  <span className="text-xs text-muted">{ARCHETYPES[id].level}</span>
                </div>
                <span className="text-sm">{ARCHETYPES[id].goal}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {next && (
        <Link href={`/lessons/${next.slug}`} className="border-t border-line pt-6 flex items-center justify-between gap-4 group">
          <span>
            <span className="text-[11px] uppercase tracking-widest text-muted block">Next lesson</span>
            <span className="font-serif text-2xl group-hover:underline">{next.title}</span>
          </span>
          <span aria-hidden className="text-2xl">
            →
          </span>
        </Link>
      )}
    </article>
  );
}
