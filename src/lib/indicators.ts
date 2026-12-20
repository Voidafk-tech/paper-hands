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
