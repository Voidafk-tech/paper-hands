import { ARCHETYPES, simulateScenario, type DayArchetype } from "@/data/synthetic";
import type { Bar } from "@/engine/types";

/** Liquid US stocks that make good day-trading practice. */
export const PRACTICE_SYMBOLS = [
  "AAPL", "MSFT", "NVDA", "AMD", "TSLA", "META", "AMZN", "GOOGL", "NFLX", "PLTR",
  "SOFI", "COIN", "SHOP", "UBER", "INTC", "BA", "DIS", "F", "SNAP", "RIVN", "MU", "BAC", "SMCI", "HOOD",
];

export type SessionSpec =
  | { kind: "real"; symbol: string; date: string; source: "yahoo" | "twelvedata"; blind: boolean }
  | { kind: "sim"; archetype: DayArchetype; seed: number; blind: boolean };

export interface LoadedSession {
  spec: SessionSpec;
  bars: Bar[];
  prevClose?: number;
  title: string;
  briefing: string;
  goal: string;
  /** Shown once the day is over: what the pattern was and what a good trade looked like. */
  debrief?: string;
  /** Lesson that teaches this pattern. */
  lesson?: string;
}

/** Weekdays before today, newest first. Yahoo keeps 1-minute bars for about 30 days. */
export function recentWeekdays(count: number, now = new Date()): string[] {
  const out: string[] = [];
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  while (out.length < count) {
    d.setUTCDate(d.getUTCDate() - 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export function randomRealSpec(blind = true): SessionSpec {
  const days = recentWeekdays(20);
  const symbol = PRACTICE_SYMBOLS[Math.floor(Math.random() * PRACTICE_SYMBOLS.length)];
  const date = days[Math.floor(Math.random() * days.length)];
  return { kind: "real", symbol, date, source: "yahoo", blind };
}

export function symbolFor(spec: SessionSpec): string {
  return spec.kind === "real" ? spec.symbol : "SIM";
}

export function revealLabel(spec: SessionSpec): string {
  if (spec.kind === "real") {
    const d = new Date(`${spec.date}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "short", year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
    return `${spec.symbol} on ${d}`;
  }
  return `Simulated ${(ARCHETYPES[spec.archetype] ?? ARCHETYPES.range).name.toLowerCase()}`;
}

function gapSentence(open: number, prevClose: number): string {
  const gapPct = ((open - prevClose) / prevClose) * 100;
  return Math.abs(gapPct) < 0.5
    ? "It opened flat versus yesterday's close."
    : `It opened ${gapPct > 0 ? "up" : "down"} ${Math.abs(gapPct).toFixed(1)}% from yesterday's close of $${prevClose.toFixed(2)}.`;
}

/** A random practice scenario, optionally hidden until the close. */
export function randomSimSpec(blind = true): SessionSpec {
  const ids = Object.keys(ARCHETYPES) as DayArchetype[];
  return { kind: "sim", archetype: ids[Math.floor(Math.random() * ids.length)], seed: Math.floor(Math.random() * 1e9), blind };
}

export async function loadSession(spec: SessionSpec): Promise<LoadedSession> {
  if (spec.kind === "sim") {
    const id: DayArchetype = spec.archetype in ARCHETYPES ? spec.archetype : "range";
    const a = ARCHETYPES[id];
    const { bars, prevClose } = simulateScenario(id, spec.seed);
    return {
      spec,
      bars,
      prevClose,
      title: spec.blind ? "Simulated market · blind" : `Simulated · ${a.name}`,
      briefing: spec.blind ? `A simulated stock. ${gapSentence(bars[0].o, prevClose)} You'll learn what kind of day it was at the end.` : a.briefing,
      goal: spec.blind ? "Read the tape. Write a plan before every entry." : a.goal,
      debrief: `${a.name}. ${a.debrief}`,
      lesson: a.lesson,
    };
  }
  const params = new URLSearchParams({ symbol: spec.symbol, date: spec.date, source: spec.source });
  const res = await fetch(`/api/bars?${params}`);
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "Couldn't load market data.");
  const bars: Bar[] = json.bars;
  if (!bars?.length) throw new Error(`No trading data for ${spec.symbol} on ${spec.date}. It may be a holiday, or older than Yahoo keeps 1-minute data (about 30 days).`);
  const prevClose: number | undefined = json.prevClose;
  const gapText = prevClose ? gapSentence(bars[0].o, prevClose) : "Real market data.";
  return {
    spec,
    bars,
    prevClose,
    title: spec.blind ? "Real day · blind" : `${spec.symbol} · ${spec.date}`,
    briefing: spec.blind ? `A real US stock on a recent day. ${gapText} The name and date stay hidden until the close.` : gapText,
    goal: "Trade only setups you can name. Write the stop and target before you enter.",
  };
}
