import { describe, expect, it } from "vitest";
import { modelBook, volumeAtPrice, walkBook } from "./book";
import { PaperEngine, initialState } from "./engine";
import { DEFAULT_SETTINGS, type Tick } from "./types";

const tick = (over: Partial<Tick> = {}): Tick => ({
  seq: 10,
  t: Date.UTC(2026, 2, 10, 15, 0),
  price: 20,
  bid: 19.99,
  ask: 20.01,
  volume: 5_000,
  barIndex: 0,
  inSession: true,
  ...over,
});

describe("order book model", () => {
  it("has ten levels a side, a cent apart, in round lots, and is the same every time for a tick", () => {
    const b = modelBook(tick());
    expect(b.bids).toHaveLength(10);
    expect(b.asks).toHaveLength(10);
    expect(b.asks[0].price).toBe(20.01);
    expect(b.asks[1].price).toBe(20.02);
    expect(b.bids[0].price).toBe(19.99);
    expect(b.bids[9].price).toBe(19.9);
    expect([...b.bids, ...b.asks].every((l) => l.size >= 100 && l.size % 100 === 0)).toBe(true);
    expect(modelBook(tick())).toEqual(b);
  });

  it("walks levels for big orders and stops at a limit", () => {
    const levels = [
      { price: 20.01, size: 300 },
      { price: 20.02, size: 500 },
      { price: 20.03, size: 1_000 },
    ];
    const f = walkBook(levels, 600, "buy");
    expect(f.qty).toBe(600);
    expect(f.parts).toEqual([
      { price: 20.01, size: 300 },
      { price: 20.02, size: 300 },
    ]);
    expect(f.avgPrice).toBe(20.02);
    const capped = walkBook(levels, 2_000, "buy", 20.02);
    expect(capped.qty).toBe(800);
    const beyond = walkBook(levels, 2_500, "buy");
    expect(beyond.qty).toBe(2_500);
    expect(beyond.worstPrice).toBeGreaterThan(20.03);
  });

  it("makes a large market order pay more than the ask", () => {
    const e = new PaperEngine(initialState({ ...DEFAULT_SETTINGS, useUsdAccount: true, startingCashCad: 2_000_000, maxPositionPct: 0, maxDailyLossPct: 0 }));
    const t1 = tick({ seq: 1 });
    e.placeOrder({ symbol: "X", side: "buy", type: "market", qty: 20_000 }, t1);
    const t2 = tick({ seq: 2 });
    e.onTick("X", t2);
    expect(e.state.fills[0].qty).toBe(20_000);
    expect(e.state.fills[0].price).toBeGreaterThan(t2.ask);
    expect(e.state.fills[0].note).toMatch(/price levels/);
  });
});

describe("volume at price", () => {
  it("spreads each bar's real volume over its range and keeps the total", () => {
    const bars = [
      { t: 0, o: 10, h: 10.04, l: 10, c: 10.04, v: 1_000 },
      { t: 60_000, o: 10.04, h: 10.04, l: 10.02, c: 10.02, v: 600 },
    ];
    const m = volumeAtPrice(bars);
    const total = [...m.values()].reduce((a, x) => a + x.buy + x.sell, 0);
    expect(total).toBeCloseTo(1_600, 6);
    expect(m.get(1000)!.buy).toBeCloseTo(200, 6); // first bar closed at its high: all buying
    expect(m.get(1004)!.sell).toBeCloseTo(200, 6); // second bar closed at its low: all selling
  });
});
