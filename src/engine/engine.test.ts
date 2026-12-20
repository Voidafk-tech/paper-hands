import { describe, expect, it } from "vitest";
import { PaperEngine, initialState } from "./engine";
import { barsToTicks, modelSpread } from "./market";
import { regulatoryFeesUsd } from "./fees";
import { dailyRecap, reviewTrade } from "./review";
import { DEFAULT_SETTINGS, type Settings, type Tick } from "./types";

const SYM = "TEST";
// 2026-03-10 10:00 ET (14:00 UTC, daylight time).
const T0 = Date.UTC(2026, 2, 10, 14, 0);

let seq = 0;
function tick(price: number, opts: Partial<Tick> = {}): Tick {
  const spread = 0.02;
  return {
    seq: seq++,
    t: T0 + seq * 10_000,
    price,
    bid: Math.round((price - spread / 2) * 100) / 100,
    ask: Math.round((price + spread / 2) * 100) / 100,
    volume: 5_000,
    barIndex: 0,
    inSession: true,
    ...opts,
  };
}

function engine(over: Partial<Settings> = {}) {
  seq = 0;
  return new PaperEngine(initialState({ ...DEFAULT_SETTINGS, maxDailyLossPct: 0, maxTradesPerDay: 0, maxPositionPct: 0, ...over }));
}

describe("market model", () => {
  it("never quotes a spread under one cent and widens it on thin volume", () => {
    expect(modelSpread(5, 100_000)).toBe(0.01);
    expect(modelSpread(500, 100_000)).toBe(0.1);
    expect(modelSpread(50, 500)).toBeGreaterThan(modelSpread(50, 100_000));
  });

  it("turns each bar into six ticks that visit the high and the low", () => {
    const bars = [{ t: T0, o: 10, h: 10.5, l: 9.8, c: 10.2, v: 60_000 }];
    const ticks = barsToTicks(bars);
    expect(ticks).toHaveLength(6);
    const prices = ticks.map((t) => t.price);
    expect(Math.max(...prices)).toBe(10.5);
    expect(Math.min(...prices)).toBe(9.8);
    expect(prices[0]).toBe(10);
    expect(prices[5]).toBe(10.2);
    expect(ticks.every((t) => t.ask > t.bid && t.inSession)).toBe(true);
  });
});

describe("orders and fills", () => {
  it("fills a market buy at the ask on the next tick, not the tick it was placed on", () => {
    const e = engine({ useUsdAccount: true, pdtEnabled: true });
    const t1 = tick(20);
    e.onTick(SYM, t1);
    const o = e.placeOrder({ symbol: SYM, side: "buy", type: "market", qty: 100 }, t1);
    expect(o.status).toBe("working");
    const t2 = tick(20.1);
    e.onTick(SYM, t2);
    expect(o.status).toBe("filled");
    expect(o.avgFillPrice).toBeGreaterThanOrEqual(t2.ask);
    expect(e.state.positions[SYM].qty).toBe(100);
  });

  it("only fills a buy limit when price trades below it, not when it touches it", () => {
    const e = engine({ useUsdAccount: true, pdtEnabled: true });
    const t1 = tick(20.2);
    const o = e.placeOrder({ symbol: SYM, side: "buy", type: "limit", qty: 100, limitPrice: 20 }, t1);
    e.onTick(SYM, tick(20)); // touch: ask is 20.01, price equals limit
    expect(o.filledQty).toBe(0);
    e.onTick(SYM, tick(19.99));
    expect(o.filledQty).toBe(100);
    expect(o.avgFillPrice).toBe(20);
  });

  it("partially fills a large resting limit order based on volume", () => {
    const e = engine({ useUsdAccount: true, startingCashCad: 1_000_000 });
    const o = e.placeOrder({ symbol: SYM, side: "buy", type: "limit", qty: 2_000, limitPrice: 20 }, tick(20.2));
    e.onTick(SYM, tick(20.1)); // rests on the book
    e.onTick(SYM, tick(19.95, { volume: 5_000 }));
    expect(o.status).toBe("partially_filled");
    expect(o.filledQty).toBe(500);
  });

  it("triggers a sell stop and fills it at the bid, slipping through a gap", () => {
    const e = engine({ useUsdAccount: true, pdtEnabled: true });
    e.placeOrder({ symbol: SYM, side: "buy", type: "market", qty: 100 }, tick(20));
    e.onTick(SYM, tick(20));
    const stop = e.placeOrder({ symbol: SYM, side: "sell", type: "stop", qty: 100, stopPrice: 19.5 }, tick(20));
    e.onTick(SYM, tick(19.8));
    expect(stop.triggered).toBe(false);
    e.onTick(SYM, tick(19.2)); // gaps through the stop
    expect(stop.status).toBe("filled");
    expect(stop.avgFillPrice).toBeLessThan(19.5);
    expect(e.state.positions[SYM]).toBeUndefined();
  });

  it("rejects limit prices far from the market and selling shares you don't own", () => {
    const e = engine();
    const far = e.placeOrder({ symbol: SYM, side: "buy", type: "limit", qty: 10, limitPrice: 30 }, tick(20));
    expect(far.status).toBe("rejected");
    const short = e.placeOrder({ symbol: SYM, side: "sell", type: "market", qty: 10 }, tick(20));
    expect(short.status).toBe("rejected");
    expect(short.rejectReason).toMatch(/Short selling is off/);
  });

  it("rejects buys beyond buying power", () => {
    const e = engine({ startingCashCad: 1_000 });
    const o = e.placeOrder({ symbol: SYM, side: "buy", type: "market", qty: 1_000 }, tick(20));
    expect(o.status).toBe("rejected");
    expect(o.rejectReason).toMatch(/buying power/);
  });

  it("does not fill outside regular hours; market orders wait for the open", () => {
    const e = engine({ useUsdAccount: true, pdtEnabled: true });
    const pre = tick(20, { inSession: false });
    const o = e.placeOrder({ symbol: SYM, side: "buy", type: "market", qty: 10 }, pre);
    e.onTick(SYM, tick(20.5, { inSession: false }));
    expect(o.filledQty).toBe(0);
    e.onTick(SYM, tick(21));
    expect(o.status).toBe("filled");
  });
});

describe("brackets", () => {
  it("attaches a stop and take profit on fill and cancels the other when one fills", () => {
    const e = engine({ useUsdAccount: true, pdtEnabled: true });
    const entry = e.placeOrder(
      { symbol: SYM, side: "buy", type: "market", qty: 100, bracket: { stopLoss: 19.5, takeProfit: 21 }, plan: { setup: "Breakout" } },
      tick(20),
    );
    e.onTick(SYM, tick(20));
    expect(entry.status).toBe("filled");
    const children = e.state.orders.filter((o) => o.parentId === entry.id);
    expect(children.map((c) => c.role).sort()).toEqual(["stop_loss", "take_profit"]);
    e.onTick(SYM, tick(20.5));
    e.onTick(SYM, tick(21.05)); // trades through the take profit
    const tp = children.find((c) => c.role === "take_profit")!;
    const sl = children.find((c) => c.role === "stop_loss")!;
    expect(tp.status).toBe("filled");
    expect(tp.avgFillPrice).toBe(21);
    expect(sl.status).toBe("cancelled");
    expect(e.state.trades[0].isOpen).toBe(false);
  });
});

describe("fees", () => {
  it("charges 1.5% FX each way when a CAD account trades US stocks", () => {
    const e = engine({ fxRate: 1.4 });
    e.placeOrder({ symbol: SYM, side: "buy", type: "market", qty: 100 }, tick(10));
    e.onTick(SYM, tick(10));
    const buy = e.state.fills[0];
    expect(buy.fees.fx).toBeCloseTo(buy.price * 100 * 1.4 * 0.015, 6);
    e.closePosition(SYM, tick(10));
    e.onTick(SYM, tick(10));
    const sell = e.state.fills[1];
    expect(sell.fees.fx).toBeGreaterThan(0);
    expect(sell.fees.regulatory).toBeGreaterThan(0);
    // A flat round trip still loses money to fees and the spread.
    expect(e.equityCad()).toBeLessThan(25_000 - 40);
  });

  it("charges no per-trade FX fee from the USD account", () => {
    const e = engine({ useUsdAccount: true, pdtEnabled: true });
    e.placeOrder({ symbol: SYM, side: "buy", type: "market", qty: 100 }, tick(10));
    e.onTick(SYM, tick(10));
    expect(e.state.fills[0].fees.fx).toBe(0);
  });

  it("rounds regulatory fees up to the cent and caps the TAF", () => {
    expect(regulatoryFeesUsd(1_000, 100)).toBe(0.05);
    expect(regulatoryFeesUsd(10_000_000, 1_000_000)).toBeCloseTo(206 + 9.79, 2);
  });
});

describe("pattern day trader rule", () => {
  function dayTrade(e: PaperEngine) {
    e.placeOrder({ symbol: SYM, side: "buy", type: "market", qty: 10 }, tick(10));
    e.onTick(SYM, tick(10));
    e.closePosition(SYM, tick(10));
    e.onTick(SYM, tick(10));
  }

  it("warns before the 4th day trade and blocks new buys after it under US$25k", () => {
    const e = engine({ useUsdAccount: true, pdtEnabled: true });
    dayTrade(e);
    dayTrade(e);
    dayTrade(e);
    const p = e.preview({ symbol: SYM, side: "buy", type: "market", qty: 10 }, tick(10));
    expect(p.warnings.join(" ")).toMatch(/4th/);
    dayTrade(e);
    expect(e.state.pdtFlagged).toBe(true);
    const blocked = e.placeOrder({ symbol: SYM, side: "buy", type: "market", qty: 10 }, tick(10));
    expect(blocked.status).toBe("rejected");
  });

  it("only counts the last 5 sessions", () => {
    const e = engine({ useUsdAccount: true, pdtEnabled: true });
    dayTrade(e);
    dayTrade(e);
    dayTrade(e);
    for (let i = 0; i < 5; i++) e.endSession(T0);
    expect(e.dayTradesInWindow()).toBe(0);
  });
});

describe("guardrails", () => {
  it("locks new buys after the daily loss limit", () => {
    const e = engine({ useUsdAccount: true, maxDailyLossPct: 0.01, maxPositionPct: 0 });
    e.placeOrder({ symbol: SYM, side: "buy", type: "market", qty: 500 }, tick(20));
    e.onTick(SYM, tick(20));
    e.onTick(SYM, tick(18));
    expect(e.state.lockedReason).toMatch(/daily loss limit/);
    const o = e.placeOrder({ symbol: SYM, side: "buy", type: "market", qty: 1 }, tick(18));
    expect(o.status).toBe("rejected");
  });
});

describe("reviews", () => {
  it("grades a planned, sized and respected trade well, and flags a moved stop", () => {
    const e = engine({ useUsdAccount: true, pdtEnabled: true });
    e.placeOrder(
      { symbol: SYM, side: "buy", type: "market", qty: 100, bracket: { stopLoss: 19.8, takeProfit: 20.6 }, plan: { setup: "Opening range breakout" } },
      tick(20),
    );
    e.onTick(SYM, tick(20));
    e.onTick(SYM, tick(20.65));
    const good = reviewTrade(e.state.trades[0], e.state);
    expect(good.exit).toBe("take_profit");
    expect(good.ruleBreaks).toEqual([]);
    expect(good.r).toBeGreaterThan(2);

    e.placeOrder(
      { symbol: SYM, side: "buy", type: "market", qty: 100, bracket: { stopLoss: 19.8, takeProfit: 21 }, plan: { setup: "Pullback" } },
      tick(20),
    );
    e.onTick(SYM, tick(20));
    const stop = e.state.orders.find((o) => o.role === "stop_loss" && o.status === "working")!;
    expect(e.modifyOrder(stop.id, { stopPrice: 19.5 }, tick(19.9))).toBeUndefined();
    e.onTick(SYM, tick(19.45));
    const bad = reviewTrade(e.state.trades[1], e.state);
    expect(bad.ruleBreaks).toContain("Moved stop further away");
    expect(bad.score).toBeLessThan(good.score);

    const recap = dailyRecap(e.state, 1);
    expect(recap.trades).toHaveLength(2);
    expect(recap.focus).toMatch(/stop/);
  });
});
