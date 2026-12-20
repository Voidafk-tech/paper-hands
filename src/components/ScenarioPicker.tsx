"use client";

import { useState } from "react";
import Link from "next/link";
import { ARCHETYPES, CATEGORIES, SCENARIO_IDS, type ScenarioCategory } from "@/data/synthetic";
import { PRACTICE_SYMBOLS, randomRealSpec, randomSimSpec, recentWeekdays } from "@/lib/scenarios";
import { useStore } from "@/lib/store";

const FAMOUS = [
  "GameStop short squeeze (Jan 2021)",
  "COVID crash open (Mar 2020)",
  "NVIDIA earnings gap (May 2023)",
  "Regional bank panic (Mar 2023)",
];

export function ScenarioPicker() {
  const start = useStore((s) => s.start);
  const status = useStore((s) => s.status);
  const error = useStore((s) => s.error);
  const [symbol, setSymbol] = useState("NVDA");
  const [date, setDate] = useState(recentWeekdays(1)[0]);
  const [blind, setBlind] = useState(false);
  const [category, setCategory] = useState<ScenarioCategory | "All">("All");
  const shown = SCENARIO_IDS.filter((k) => category === "All" || ARCHETYPES[k].category === category);
  const loading = status === "loading";

  return (
    <div className="max-w-5xl w-full mx-auto px-5 py-10 flex flex-col gap-8">
      <div>
        <h1 className="font-serif text-4xl tracking-tight">Start a replay</h1>
        <p className="text-muted mt-2 max-w-2xl">
          Replays play a real trading day back minute by minute. You trade it with paper money as if it were live: real
          bid and ask, slippage, partial fills, Wealthsimple&apos;s fees and rules. Pause or speed up whenever you like.
        </p>
      </div>

      {error && (
        <p role="alert" className="bg-down-soft text-text rounded-xl px-4 py-3">
          {error}
        </p>
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <div className="border border-line rounded-2xl p-6 flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-medium">Surprise me</h2>
            <p className="text-muted text-sm mt-1">
              A random liquid US stock on a random day from the last month. Blind: the name and date stay hidden until the
              close, so you can&apos;t trade on hindsight.
            </p>
          </div>
          <button
            disabled={loading}
            onClick={() => start(randomRealSpec(true))}
            className="h-12 rounded-full bg-btn text-btn-text font-medium disabled:opacity-50"
          >
            {loading ? "Loading market data…" : "Start blind replay"}
          </button>
        </div>

        <form
          className="border border-line rounded-2xl p-6 flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            start({ kind: "real", symbol: symbol.trim().toUpperCase(), date, source: "yahoo", blind });
          }}
        >
          <div>
            <h2 className="text-lg font-medium">Pick a stock and day</h2>
            <p className="text-muted text-sm mt-1">Any US ticker. Free 1-minute data covers about the last 30 days.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-sm text-muted">
              Ticker
              <input
                list="practice-symbols"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="h-11 rounded-xl border border-line bg-transparent px-3 text-text uppercase"
                required
              />
              <datalist id="practice-symbols">
                {PRACTICE_SYMBOLS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </label>
            <label className="flex flex-col gap-1.5 text-sm text-muted">
              Day
              <select value={date} onChange={(e) => setDate(e.target.value)} className="h-11 rounded-xl border border-line bg-panel px-3 text-text">
                {recentWeekdays(22).map((d) => (
                  <option key={d} value={d}>
                    {new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} className="size-4" />
            Hide the name and date (blind mode)
          </label>
          <button disabled={loading} className="h-12 rounded-full border border-text font-medium disabled:opacity-50">
            Start replay
          </button>
        </form>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium">Practice days</h2>
            <p className="text-muted text-sm mt-1 max-w-2xl">
              {SCENARIO_IDS.length} simulated days, each drilling one pattern. Every run is different. At the close you get a debrief of what
              the pattern was and what a good trade looked like. Each one links to its <Link href="/lessons" className="underline">lesson</Link>.
            </p>
          </div>
          <button
            disabled={loading}
            onClick={() => start(randomSimSpec(true))}
            className="h-10 px-4 rounded-full border border-line text-sm disabled:opacity-50"
          >
            Random practice day, blind
          </button>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter practice days">
          {(["All", ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
              className={`h-9 px-4 rounded-full text-sm ${category === c ? "bg-btn text-btn-text" : "bg-surface"}`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((k) => (
            <button
              key={k}
              disabled={loading}
              onClick={() => start({ kind: "sim", archetype: k, seed: Math.floor(Math.random() * 1e9), blind: false })}
              className="text-left border border-line rounded-2xl p-5 hover:bg-surface disabled:opacity-50 flex flex-col gap-1"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{ARCHETYPES[k].name}</span>
                <span className="text-xs text-muted shrink-0">{ARCHETYPES[k].level}</span>
              </div>
              <div className="text-xs text-muted">{ARCHETYPES[k].category}</div>
              <div className="text-sm mt-1">{ARCHETYPES[k].goal}</div>
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-medium">Famous days</h2>
          <p className="text-muted text-sm mt-1">
            Coming next. These need older minute data, which comes from a one-time download (Databento free credits).
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FAMOUS.map((f) => (
            <li key={f} className="border border-dashed border-line rounded-2xl p-5 text-muted text-sm">
              {f}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
