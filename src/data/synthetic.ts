import type { Bar } from "@/engine/types";

/**
 * Simulated trading days for practice when real data isn't available
 * (offline, weekends before any data has been cached, or to drill one pattern).
 * They follow real intraday habits: heavy volume at the open and close,
 * quiet lunch, volatility clustering. They are always labelled as simulated.
 */

export type DayArchetype = "trend_up" | "gap_and_fade" | "range" | "news_spike";

export const ARCHETYPES: Record<DayArchetype, { name: string; briefing: string; goal: string }> = {
  trend_up: {
    name: "Trend day",
    briefing: "The stock gapped up on strong earnings and buyers keep showing up. Volume is well above normal.",
    goal: "Buy a pullback to VWAP that holds. Keep your stop below the pullback low.",
  },
  gap_and_fade: {
    name: "Gap and fade",
    briefing: "A big gap up on a news headline. Early buyers may be trapped if the gap can't hold.",
    goal: "Don't chase the open. Wait for proof: a higher low above VWAP, or stand aside.",
  },
  range: {
    name: "Choppy range",
    briefing: "No news. The stock is drifting with the market. Most days look like this.",
    goal: "Practise patience. Only trade clean breaks of the morning range, or not at all.",
  },
  news_spike: {
    name: "News spike",
    briefing: "Quiet morning, then a headline hits mid-session and the stock moves fast.",
    goal: "Use stops and size small. Fast markets slip stops and widen spreads.",
  },
};

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function gauss(r: () => number) {
  const u = Math.max(1e-9, r());
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/** Start of the regular session (9:30 ET) for a YYYY-MM-DD date, in epoch ms. */
export function sessionOpenUtc(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  // Find the UTC hour that is 9:30 in New York on that date (handles daylight time).
  for (const h of [13, 14]) {
    const t = Date.UTC(y, m - 1, d, h, 30);
    const ny = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hour12: false }).format(new Date(t));
    if (Number(ny) === 9) return t;
  }
  return Date.UTC(y, m - 1, d, 14, 30);
}

export function simulateDay(archetype: DayArchetype, seed: number, date = "2026-03-10"): Bar[] {
  const r = rng(seed);
  const open = sessionOpenUtc(date);
  const prevClose = round2(20 + r() * 60);
  const gap = archetype === "trend_up" ? 0.05 : archetype === "gap_and_fade" ? 0.07 : archetype === "news_spike" ? 0.005 : 0.004;
  let price = prevClose * (1 + gap * (0.7 + r() * 0.6));
  let vol = 0.0012;
  const avgVol = 20_000 + r() * 60_000;
  const spikeAt = 150 + Math.floor(r() * 90);
  const bars: Bar[] = [];

  for (let i = 0; i < 390; i++) {
    let drift = 0;
    if (archetype === "trend_up") drift = i < 20 ? 0.0006 : i < 60 ? -0.0002 : 0.00018;
    if (archetype === "gap_and_fade") drift = i < 12 ? 0.0004 : i < 200 ? -0.00035 : -0.00005;
    if (archetype === "range") drift = (prevClose * 1.004 - price) / price * 0.02;
    if (archetype === "news_spike" && i >= spikeAt && i < spikeAt + 8) drift = 0.006;
    if (archetype === "news_spike" && i >= spikeAt + 8 && i < spikeAt + 40) drift = -0.0006;

    // Volatility clusters, and is highest near the open and the close.
    const timeVol = i < 30 ? 1.8 : i > 360 ? 1.3 : i > 120 && i < 240 ? 0.7 : 1;
    vol = 0.9 * vol + 0.1 * 0.0012 * (0.6 + r() * 0.8);
    const spike = archetype === "news_spike" && i >= spikeAt && i < spikeAt + 8 ? 3 : 1;
    const ret = drift + gauss(r) * vol * timeVol * spike;

    const o = round2(price);
    const c = round2(price * (1 + ret));
    const wick = Math.abs(gauss(r)) * vol * timeVol * spike * price * 0.6;
    const h = round2(Math.max(o, c) + wick * r());
    const l = round2(Math.max(0.01, Math.min(o, c) - wick * r()));
    const uShape = i < 30 ? 3.2 - i * 0.07 : i > 360 ? 1.4 + (i - 360) * 0.05 : 0.8;
    const v = Math.round(avgVol * uShape * spike * (0.6 + r() * 0.8) * (1 + Math.abs(ret) * 200));
    bars.push({ t: open + i * 60_000, o, h, l, c, v });
    price = c;
  }
  return bars;
}
