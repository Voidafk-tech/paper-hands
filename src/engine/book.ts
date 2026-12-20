import type { Bar, Tick } from "./types";

/**
 * Level 2 for replays.
 *
 * Free minute data has no order book, so Paper Hands models one around the
 * modelled bid and ask: ten price levels a side, one cent apart, with sizes
 * scaled to how much is really trading at that moment. It never looks ahead,
 * so it can't give away where price is going.
 *
 * The engine fills market orders against this same book, so the depth you see
 * on the ladder is the depth your order eats through.
 */

export interface BookLevel {
  price: number;
  size: number;
}

export interface OrderBook {
  bids: BookLevel[];
  asks: BookLevel[];
}

export const BOOK_LEVELS = 10;
const LOT = 100;

const round2 = (x: number) => Math.round(x * 100) / 100;

/** Stable pseudo-random number in [0, 1) for a tick and level, so the book doesn't flicker between renders. */
function noise(seq: number, level: number, side: number): number {
  const x = Math.sin(seq * 12.9898 + level * 78.233 + side * 37.719) * 43758.5453;
  return x - Math.floor(x);
}

function lot(x: number): number {
  return Math.max(LOT, Math.round(x / LOT) * LOT);
}

export function modelBook(tick: Tick): OrderBook {
  // Liquidity resting near the touch is a fraction of what trades in a slice.
  const base = Math.max(LOT, tick.volume * 0.08);
  const level = (i: number, side: number) => lot(base * (0.55 + 0.2 * i) * (0.5 + noise(tick.seq, i, side)));
  const bids: BookLevel[] = [];
  const asks: BookLevel[] = [];
  for (let i = 0; i < BOOK_LEVELS; i++) {
    const bid = round2(tick.bid - i * 0.01);
    if (bid > 0) bids.push({ price: bid, size: level(i, 0) });
    asks.push({ price: round2(tick.ask + i * 0.01), size: level(i, 1) });
  }
  return { bids, asks };
}

export interface BookFill {
  qty: number;
  avgPrice: number;
  worstPrice: number;
  /** How many shares filled at each price, best first. */
  parts: BookLevel[];
}

/**
 * Takes liquidity level by level. Shares beyond the visible ten levels fill
 * a cent further away for every extra lot of average size, like a thin book.
 * With `limit`, stops at that price and returns what could fill.
 */
export function walkBook(levels: BookLevel[], qty: number, side: "buy" | "sell", limit?: number): BookFill {
  const parts: BookLevel[] = [];
  let left = qty;
  const allowed = (p: number) => limit === undefined || (side === "buy" ? p <= limit + 1e-9 : p >= limit - 1e-9);
  for (const l of levels) {
    if (left <= 0 || !allowed(l.price)) break;
    const take = Math.min(left, l.size);
    parts.push({ price: l.price, size: take });
    left -= take;
  }
  if (left > 0 && levels.length && limit === undefined) {
    const avgSize = levels.reduce((a, l) => a + l.size, 0) / levels.length;
    let p = levels[levels.length - 1].price;
    while (left > 0) {
      p = round2(side === "buy" ? p + 0.01 : Math.max(0.01, p - 0.01));
      const take = Math.min(left, Math.max(LOT, Math.round(avgSize)));
      parts.push({ price: p, size: take });
      left -= take;
    }
  }
  const filled = parts.reduce((a, x) => a + x.size, 0);
  const avgPrice = filled ? round2(parts.reduce((a, x) => a + x.price * x.size, 0) / filled) : 0;
  return { qty: filled, avgPrice, worstPrice: parts.length ? parts[parts.length - 1].price : 0, parts };
}

export interface PriceVolume {
  price: number;
  buy: number;
  sell: number;
}

/**
 * Real traded volume at each cent, from the minute bars so far. Each bar's
 * volume is spread over its range; the share bought vs sold is estimated from
 * where the bar closed in its range (a common approximation, since free data
 * doesn't tag each trade as a buy or a sell).
 */
export function volumeAtPrice(bars: Bar[]): Map<number, PriceVolume> {
  const out = new Map<number, PriceVolume>();
  for (const b of bars) {
    const lo = Math.round(b.l * 100);
    const hi = Math.round(b.h * 100);
    const n = hi - lo + 1;
    if (n <= 0 || b.v <= 0) continue;
    const buyShare = b.h > b.l ? (b.c - b.l) / (b.h - b.l) : 0.5;
    const per = b.v / n;
    for (let c = lo; c <= hi; c++) {
      const cur = out.get(c) ?? { price: c / 100, buy: 0, sell: 0 };
      cur.buy += per * buyShare;
      cur.sell += per * (1 - buyShare);
      out.set(c, cur);
    }
  }
  return out;
}
