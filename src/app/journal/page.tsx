"use client";

import Link from "next/link";
import { useMemo } from "react";
import { reviewTrade } from "@/engine/review";
import { nyTime, rMult, signedMoney, tone } from "@/lib/format";
import { useStore } from "@/lib/store";

export default function JournalPage() {
  const engine = useStore((s) => s.engine);
  const sessions = useStore((s) => s.sessions);
  const journal = useStore((s) => s.journal);
  const reviews = useMemo(
    () => engine.trades.filter((t) => !t.isOpen).map((t) => ({ trade: t, review: reviewTrade(t, engine) })).reverse(),
    [engine],
  );

  const all = reviews.map((r) => r.review);
  const wins = all.filter((r) => r.grossUsd > 0);
  const losses = all.filter((r) => r.grossUsd <= 0);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const rs = all.map((r) => r.r).filter((x): x is number => x !== undefined);
  const bySetup = new Map<string, number[]>();
  for (const r of all) if (r.r !== undefined) bySetup.set(r.setup, [...(bySetup.get(r.setup) ?? []), r.r]);

  return (
    <div className="max-w-6xl w-full mx-auto px-5 py-8 flex flex-col gap-6">
      <div>
        <h1 className="font-serif text-4xl tracking-tight">Journal</h1>
        <p className="text-muted mt-1">Every trade you&apos;ve closed, with its grade and your notes. The stats only count what you control.</p>
      </div>

      <div className="num grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile k="Trades" v={String(all.length)} />
        <Tile k="Win rate" v={all.length ? `${Math.round((wins.length / all.length) * 100)}%` : "—"} />
        <Tile k="Average win / loss" v={all.length ? `${signedMoney(avg(wins.map((w) => w.grossUsd)), "USD")} / ${signedMoney(avg(losses.map((l) => l.grossUsd)), "USD")}` : "—"} small />
        <Tile k="Expectancy per trade" v={rs.length ? rMult(avg(rs)) : "—"} />
      </div>

      {bySetup.size > 0 && (
        <section className="border border-line rounded-3xl p-6">
          <h2 className="font-serif text-2xl mb-3">By setup</h2>
          <ul className="num divide-y divide-line">
            {[...bySetup.entries()].sort((a, b) => avg(b[1]) - avg(a[1])).map(([setup, list]) => (
              <li key={setup} className="py-2.5 flex justify-between text-sm">
                <span>{setup}</span>
                <span className="text-muted">
                  {list.length} trade{list.length === 1 ? "" : "s"} · <span className={tone(avg(list))}>{rMult(avg(list))} average</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {reviews.length === 0 ? (
        <p className="text-muted">
          No closed trades yet. <Link href="/" className="underline">Start a replay</Link>.
        </p>
      ) : (
        <div className="overflow-x-auto border border-line rounded-3xl">
          <table className="num w-full text-sm min-w-[760px]">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="font-normal px-5 py-3">Day</th>
                <th className="font-normal">Stock</th>
                <th className="font-normal">Setup</th>
                <th className="font-normal">Time</th>
                <th className="font-normal">P&amp;L</th>
                <th className="font-normal">R</th>
                <th className="font-normal">Grade</th>
                <th className="font-normal pr-5">Note</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map(({ trade, review }) => (
                <tr key={trade.id} className="border-t border-line align-top">
                  <td className="px-5 py-3">
                    <Link className="underline" href={`/recaps?session=${trade.session}`}>
                      Day {trade.session}
                    </Link>
                  </td>
                  <td className="py-3">{sessions[trade.session]?.label.split(" on ")[0] ?? "In progress"}</td>
                  <td className="py-3">{review.setup}</td>
                  <td className="py-3">{nyTime(review.openedAt)}</td>
                  <td className={`py-3 ${tone(review.grossUsd)}`}>{signedMoney(review.grossUsd, "USD")}</td>
                  <td className="py-3">{rMult(review.r)}</td>
                  <td className="py-3">{review.grade}</td>
                  <td className="py-3 pr-5 text-muted max-w-xs">{journal[trade.id]?.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Tile({ k, v, small }: { k: string; v: string; small?: boolean }) {
  return (
    <div className="border border-line rounded-2xl p-5">
      <div className="text-sm text-muted">{k}</div>
      <div className={`font-serif mt-1 ${small ? "text-xl" : "text-3xl"}`}>{v}</div>
    </div>
  );
}
