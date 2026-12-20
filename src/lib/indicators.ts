import type { Bar } from "@/engine/types";

/** Volume-weighted average price from the open, one point per bar. */
export function vwap(bars: Bar[]): { t: number; v: number }[] {
  let pv = 0;
  let vol = 0;
  return bars.map((b) => {
    const typical = (b.h + b.l + b.c) / 3;
    pv += typical * Math.max(1, b.v);
    vol += Math.max(1, b.v);
    return { t: b.t, v: pv / vol };
  });
}

export function ema(bars: Bar[], period: number): { t: number; v: number }[] {
  const k = 2 / (period + 1);
  let prev: number | undefined;
  return bars.map((b) => {
    prev = prev === undefined ? b.c : b.c * k + prev * (1 - k);
    return { t: b.t, v: prev };
  });
}

/** Groups 1-minute bars into larger bars (5 minutes, 15 minutes). */
export function aggregate(bars: Bar[], minutes: number): Bar[] {
  if (minutes <= 1) return bars;
  const out: Bar[] = [];
  const size = minutes * 60_000;
  for (const b of bars) {
    const start = Math.floor(b.t / size) * size;
    const last = out[out.length - 1];
    if (last && last.t === start) {
      last.h = Math.max(last.h, b.h);
      last.l = Math.min(last.l, b.l);
      last.c = b.c;
      last.v += b.v;
    } else {
      out.push({ ...b, t: start });
    }
  }
  return out;
}

type Point = { t: number; v: number };

/** Simple moving average of closes. Starts once there are `period` bars. */
export function sma(bars: Bar[], period: number): Point[] {
  const out: Point[] = [];
  let sum = 0;
  bars.forEach((b, i) => {
    sum += b.c;
    if (i >= period) sum -= bars[i - period].c;
    if (i >= period - 1) out.push({ t: b.t, v: sum / period });
  });
  return out;
}

/** Relative strength index with Wilder's smoothing, 0 to 100. */
export function rsi(bars: Bar[], period = 14): Point[] {
  const out: Point[] = [];
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < bars.length; i++) {
    const d = bars[i].c - bars[i - 1].c;
    const g = Math.max(0, d);
    const l = Math.max(0, -d);
    if (i <= period) {
      gain += g / period;
      loss += l / period;
      if (i < period) continue;
    } else {
      gain = (gain * (period - 1) + g) / period;
      loss = (loss * (period - 1) + l) / period;
    }
    out.push({ t: bars[i].t, v: loss === 0 ? 100 : 100 - 100 / (1 + gain / loss) });
  }
  return out;
}

/** MACD: fast EMA minus slow EMA, its signal line, and the histogram between them. */
export function macd(bars: Bar[], fast = 12, slow = 26, signal = 9): { t: number; macd: number; signal: number; hist: number }[] {
  const f = ema(bars, fast);
  const s = ema(bars, slow);
  const k = 2 / (signal + 1);
  let sig: number | undefined;
  return bars.map((b, i) => {
    const m = f[i].v - s[i].v;
    sig = sig === undefined ? m : m * k + sig * (1 - k);
    return { t: b.t, macd: m, signal: sig, hist: m - sig };
  });
}
