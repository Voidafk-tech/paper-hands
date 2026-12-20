"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { dailyRecap } from "@/engine/review";
import { TradeReviewCard } from "@/components/TradeReviewCard";
import { money, pct, rMult, signedMoney, tone } from "@/lib/format";
import { useStore } from "@/lib/store";

export default function RecapsPage() {
  return (
    <Suspense>
      <Recaps />
    </Suspense>
  );
}

function Recaps() {
  const engine = useStore((s) => s.engine);
  const sessions = useStore((s) => s.sessions);
  const params = useSearchParams();
  const router = useRouter();
  const list = Object.values(sessions).sort((a, b) => b.session - a.session);
  const selected = Number(params.get("session")) || list[0]?.session;
  const meta = sessions[selected];
  const recap = useMemo(() => (selected ? dailyRecap(engine, selected) : undefined), [engine, selected]);

  // Weekly view: the last five sessions.
  const week = list.slice(0, 5).reverse().map((m) => ({ meta: m, recap: dailyRecap(engine, m.session) }));
  const maxAbs = Math.max(0.5, ...week.map((w) => Math.abs(w.recap.trades.reduce((a, t) => a + (t.r ?? 0), 0))));

  if (!list.length || !recap || !meta) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-16">
        <h1 className="font-serif text-4xl">Recaps</h1>
        <p className="text-muted mt-3">
          Finish a replay day and your recap shows up here: every trade checked against your plan, what happened, and one thing
          to work on next.
        </p>
        <Link href="/" className="inline-flex mt-6 h-11 px-5 items-center rounded-full bg-btn text-btn-text font-medium">
          Start a replay
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl w-full mx-auto px-5 py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <h1 className="font-serif text-4xl tracking-tight">Day {meta.session} recap</h1>
          <p className="text-muted mt-1">Revealed: {meta.label}</p>
        </div>
        <div className="flex-1" />
        <label className="text-sm text-muted flex items-center gap-2">
          Day
          <select
            value={selected}
            onChange={(e) => router.push(`/recaps?session=${e.target.value}`)}
            className="h-10 rounded-full border border-line bg-panel px-3 text-text"
          >
            {list.map((m) => (
              <option key={m.session} value={m.session}>
                Day {m.session} · {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="num grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile k="Gross P&L" v={signedMoney(recap.grossUsd, "USD")} cls={tone(recap.grossUsd)} />
        <Tile k="After fees" v={signedMoney(recap.netCad, "CAD")} cls={tone(recap.netCad)} />
        <Tile k="Trades · win rate" v={`${recap.trades.length} · ${recap.trades.length ? pct(recap.winRate, 0).replace("+", "") : "—"}`} />
        <Tile k="Plan followed" v={`${recap.planFollowed} of ${recap.trades.length}`} />
      </div>

      <div className="flex flex-wrap gap-6 items-start">
        <div className="flex-[999_1_560px] min-w-0 flex flex-col gap-5">
          {recap.trades.length === 0 && <p className="text-muted">No trades this day.</p>}
          {recap.trades.map((t, i) => (
            <TradeReviewCard key={t.tradeId} review={t} index={i + 1} displaySymbol={meta.label.split(" on ")[0]} />
          ))}
        </div>

        <aside className="flex-[1_1_320px] max-w-md flex flex-col gap-5">
          <section className="border border-line rounded-3xl p-6">
            <h2 className="font-serif text-2xl mb-4">The day&apos;s trades</h2>
            <ol className="num flex flex-col gap-3">
              {recap.trades.map((t, i) => (
                <li key={t.tradeId} className="flex items-center gap-3">
                  <span className="size-7 rounded-full bg-chip flex items-center justify-center text-xs">{i + 1}</span>
                  <span className="flex-1">
                    {t.setup}
                    {t.ruleBreaks.length > 0 && <span className="ml-2 text-xs bg-down-soft text-down px-2 py-0.5 rounded-full">Rule break</span>}
                  </span>
                  <span className={tone(t.r ?? t.grossUsd)}>{t.r !== undefined ? rMult(t.r) : signedMoney(t.grossUsd, "USD")}</span>
                </li>
              ))}
            </ol>
            <div className="num border-t border-line mt-4 pt-3 flex justify-between text-sm">
              <span className="text-muted">Average per trade</span>
              <span>{rMult(recap.avgR)}</span>
            </div>
            <div className="num flex justify-between text-sm mt-1.5">
              <span className="text-muted">Fees paid</span>
              <span>{money(recap.feesCad, "CAD")}</span>
            </div>
          </section>

          {week.length > 1 && (
            <section className="border border-line rounded-3xl p-6">
              <h2 className="font-serif text-2xl mb-4">Last {week.length} days in R</h2>
              <div className="grid gap-2 h-36" style={{ gridTemplateColumns: `repeat(${week.length}, minmax(0, 1fr))` }} role="img" aria-label={week.map((w) => `Day ${w.meta.session}: ${rMult(w.recap.trades.reduce((a, t) => a + (t.r ?? 0), 0))}`).join(", ")}>
                {week.map((w) => {
                  const r = w.recap.trades.reduce((a, t) => a + (t.r ?? 0), 0);
                  const h = `${(Math.abs(r) / maxAbs) * 100}%`;
                  return (
                    <div key={w.meta.session} className="flex flex-col h-full">
                      <div className="flex-1 flex items-end">{r > 0 && <div className="w-full bg-up rounded-t-md" style={{ height: h }} />}</div>
                      <div className="h-px bg-line" />
                      <div className="flex-1 flex items-start">{r < 0 && <div className="w-full bg-down rounded-b-md" style={{ height: h }} />}</div>
                    </div>
                  );
                })}
              </div>
              <div className="num grid text-center text-xs text-muted mt-2" style={{ gridTemplateColumns: `repeat(${week.length}, minmax(0, 1fr))` }}>
                {week.map((w) => (
                  <span key={w.meta.session}>
                    Day {w.meta.session}
                    <br />
                    {rMult(w.recap.trades.reduce((a, t) => a + (t.r ?? 0), 0))}
                  </span>
                ))}
              </div>
            </section>
          )}

          <section className="bg-btn text-btn-text rounded-3xl p-6">
            <div className="text-[11px] uppercase tracking-widest opacity-70">Focus for next session</div>
            <p className="font-serif text-xl leading-snug mt-2">{recap.focus}</p>
            <Link href="/" className="inline-flex mt-5 h-11 px-5 items-center rounded-full bg-btn-text text-btn font-medium">
              Start the next day
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Tile({ k, v, cls = "" }: { k: string; v: string; cls?: string }) {
  return (
    <div className="border border-line rounded-2xl p-5">
      <div className="text-sm text-muted">{k}</div>
      <div className={`font-serif text-3xl mt-1 ${cls}`}>{v}</div>
    </div>
  );
}
