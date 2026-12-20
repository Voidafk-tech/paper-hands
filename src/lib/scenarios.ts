import { ARCHETYPES, simulateDay, type DayArchetype } from "@/data/synthetic";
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
  return `Simulated ${ARCHETYPES[spec.archetype].name.toLowerCase()}`;
}

export async function loadSession(spec: SessionSpec): Promise<LoadedSession> {
  if (spec.kind === "sim") {
    const a = ARCHETYPES[spec.archetype];
    return {
      spec,
      bars: simulateDay(spec.archetype, spec.seed),
      title: spec.blind ? "Simulated market · blind" : `Simulated · ${a.name}`,
      briefing: spec.blind ? "A simulated stock. You'll learn what kind of day it was at the end." : a.briefing,
      goal: spec.blind ? "Read the tape. Write a plan before every entry." : a.goal,
    };
  }
  const params = new URLSearchParams({ symbol: spec.symbol, date: spec.date, source: spec.source });
  const res = await fetch(`/api/bars?${params}`);
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "Couldn't load market data.");
  const bars: Bar[] = json.bars;
  if (!bars?.length) throw new Error(`No trading data for ${spec.symbol} on ${spec.date}. It may be a holiday, or older than Yahoo keeps 1-minute data (about 30 days).`);
  const prevClose: number | undefined = json.prevClose;
  const gapPct = prevClose ? ((bars[0].o - prevClose) / prevClose) * 100 : undefined;
  const gapText =
    gapPct === undefined
      ? "Real market data."
      : Math.abs(gapPct) < 0.5
        ? "It opened flat versus yesterday's close."
        : `It opened ${gapPct > 0 ? "up" : "down"} ${Math.abs(gapPct).toFixed(1)}% from yesterday's close of $${prevClose!.toFixed(2)}.`;
  return {
    spec,
    bars,
    prevClose,
    title: spec.blind ? "Real day · blind" : `${spec.symbol} · ${spec.date}`,
    briefing: spec.blind ? `A real US stock on a recent day. ${gapText} The name and date stay hidden until the close.` : gapText,
    goal: "Trade only setups you can name. Write the stop and target before you enter.",
  };
}
