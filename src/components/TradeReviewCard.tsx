"use client";

import type { TradeReview } from "@/engine/review";
import { money, nyTime, price, rMult, signedMoney, tone } from "@/lib/format";
import { useStore } from "@/lib/store";

const VERDICT: Record<string, { label: string; cls: string }> = {
  followed: { label: "Followed", cls: "text-up" },
  broke: { label: "Broke plan", cls: "text-down" },
  note: { label: "Worth a look", cls: "text-muted" },
};

export function TradeReviewCard({ review, index, displaySymbol }: { review: TradeReview; index: number; displaySymbol: string }) {
  const note = useStore((s) => s.journal[review.tradeId]?.note ?? "");
  const setNote = useStore((s) => s.setNote);
  const gradeGood = review.score >= 78;

  return (
    <article className="border border-line rounded-3xl p-6 flex flex-col gap-5">
      <header className="flex flex-wrap items-center gap-3">
        <h3 className="font-serif text-2xl">
          Trade {index} · {review.setup}
        </h3>
        <span className={`text-sm font-semibold px-3 py-1 rounded-full ${gradeGood ? "bg-up-soft text-up" : "bg-down-soft text-down"}`} title="Grade for process, not profit">
          Grade {review.grade}
        </span>
        <div className="flex-1" />
        <span className={`num font-medium ${tone(review.grossUsd)}`}>
          {signedMoney(review.grossUsd, "USD")} · {rMult(review.r)} · {review.holdMinutes} min
        </span>
      </header>
      <p className="text-sm text-muted -mt-3">
        {displaySymbol} · {review.qty} shares · in {price(review.entryAvg)} at {nyTime(review.openedAt)} · out {price(review.exitAvg)} at {nyTime(review.closedAt)} · fees{" "}
        {money(review.feesCad, "CAD")} · net {signedMoney(review.netCad, "CAD")}
      </p>

      <div className="overflow-x-auto">
        <table className="num w-full text-sm min-w-[560px]">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="font-normal py-2">Step</th>
              <th className="font-normal">Your plan</th>
              <th className="font-normal">What you did</th>
              <th className="font-normal">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {review.checks.map((c) => (
              <tr key={c.step} className="border-t border-line align-top">
                <td className="py-3 pr-3">{c.step}</td>
                <td className="py-3 pr-3">{c.plan}</td>
                <td className="py-3 pr-3">{c.actual}</td>
                <td className="py-3">
                  <span className={VERDICT[c.verdict].cls}>{VERDICT[c.verdict].label}.</span> <span className="text-muted">{c.detail}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section>
        <h4 className="text-[11px] uppercase tracking-widest text-muted mb-1.5">What happened</h4>
        <p className="leading-relaxed">{review.whatHappened}</p>
      </section>

      {review.feeLesson && (
        <section className="bg-warn text-warn-text rounded-2xl px-5 py-4">
          <h4 className="font-medium mb-1">The fee lesson</h4>
          <p className="leading-relaxed text-sm">{review.feeLesson}</p>
        </section>
      )}

      <section className="bg-note rounded-2xl px-5 py-4">
        <h4 className="font-medium mb-1">Try next time</h4>
        <p className="leading-relaxed text-sm">{review.tip}</p>
      </section>

      <label className="flex flex-col gap-2 text-sm text-muted">
        Your journal note
        <textarea
          value={note}
          onChange={(e) => setNote(review.tradeId, e.target.value)}
          placeholder="How did it feel? What did you see? What would you repeat?"
          className="min-h-24 rounded-2xl border border-line bg-transparent px-4 py-3 text-text resize-y"
        />
      </label>
    </article>
  );
}
