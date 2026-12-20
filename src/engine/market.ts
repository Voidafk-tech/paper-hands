import type { Bar, Tick } from "./types";

/** Each one-minute bar is replayed as this many ticks (10 seconds each). */
export const TICKS_PER_BAR = 6;

const round2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Minute bars don't carry bid/ask quotes, so we model a realistic spread:
 * about 2 basis points for liquid stocks, never under a cent, and wider when
 * volume is thin (fewer shares means fewer people quoting).
 */
export function modelSpread(price: number, barVolume: number): number {
  let spread = Math.max(0.01, price * 0.0002);
  if (barVolume < 2_000) spread *= 4;
  else if (barVolume < 10_000) spread *= 2;
  else if (barVolume < 30_000) spread *= 1.4;
  return Math.max(0.01, round2(spread));
}

export function quoteAround(price: number, spread: number) {
  const half = spread / 2;
  let bid = round2(price - half);
  let ask = round2(bid + spread);
  if (ask <= bid) ask = round2(bid + 0.01);
  if (bid <= 0) {
    bid = 0.01;
    ask = round2(bid + spread);
  }
  return { bid, ask };
}

/**
 * The price path a bar most likely took. If the open is closer to the high,
 * price usually went up first, then down to the low, then to the close.
 */
function barPath(b: Bar): number[] {
  const upFirst = Math.abs(b.h - b.o) <= Math.abs(b.o - b.l);
  const [x1, x2] = upFirst ? [b.h, b.l] : [b.l, b.h];
  return [b.o, (b.o + x1) / 2, x1, (x1 + x2) / 2, x2, b.c];
}

const VOLUME_WEIGHTS = [0.22, 0.16, 0.18, 0.14, 0.16, 0.14];

/** US regular session in minutes after midnight, New York time. */
const OPEN_MIN = 9 * 60 + 30;
const CLOSE_MIN = 16 * 60;

export function nyMinutes(t: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(t));
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

export function isRegularSession(t: number): boolean {
  const m = nyMinutes(t);
  return m >= OPEN_MIN && m < CLOSE_MIN;
}

/** Turns minute bars into the tick stream the replay plays and the engine trades on. */
export function barsToTicks(bars: Bar[]): Tick[] {
  const ticks: Tick[] = [];
  const step = 60_000 / TICKS_PER_BAR;
  bars.forEach((b, barIndex) => {
    const path = barPath(b);
    const spread = modelSpread(b.c, b.v);
    const inSession = isRegularSession(b.t);
    for (let i = 0; i < TICKS_PER_BAR; i++) {
      const price = round2(path[i]);
      const { bid, ask } = quoteAround(price, spread);
      ticks.push({
        seq: ticks.length,
        t: b.t + i * step,
        price,
        bid,
        ask,
        volume: Math.max(1, Math.round(b.v * VOLUME_WEIGHTS[i])),
        barIndex,
        inSession,
      });
    }
  });
  return ticks;
}

/** Builds the partially formed bar a chart should show at a given tick. */
export function partialBar(bar: Bar, tickInBar: number): Bar {
  const path = barPath(bar).slice(0, tickInBar + 1);
  const share = VOLUME_WEIGHTS.slice(0, tickInBar + 1).reduce((a, b) => a + b, 0);
  return {
    t: bar.t,
    o: bar.o,
    h: Math.max(...path),
    l: Math.min(...path),
    c: path[path.length - 1],
    v: Math.round(bar.v * share),
  };
}
