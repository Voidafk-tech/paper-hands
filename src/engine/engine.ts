import { modelBook, walkBook, type BookFill } from "./book";
import { cadFromSellUsd, cadToBuyUsd, regulatoryFeesUsd } from "./fees";
import {
  DEFAULT_SETTINGS,
  type EngineEvent,
  type EngineEventKind,
  type EngineState,
  type Fees,
  type Fill,
  type Order,
  type OrderPreview,
  type OrderRequest,
  type Settings,
  type Tick,
  type Trade,
} from "./types";

const round2 = (x: number) => Math.round(x * 100) / 100;
const fmt = (x: number) => x.toFixed(2);

/** Pattern day trader rule: 4+ day trades in 5 trading days needs US$25,000. */
export const PDT_EQUITY_USD = 25_000;
export const PDT_MAX_DAY_TRADES = 3;
export const PDT_WINDOW_SESSIONS = 5;

/** Limit orders priced further than this from the market are rejected. */
export const MAX_LIMIT_DISTANCE = 0.2;

/** Share of a tick's volume a resting limit order can get. Keeps big orders honest. */
const LIMIT_PARTICIPATION = 0.1;

/**
 * Wealthsimple's tiered fee for converting CAD into a USD account.
 * Used once, when the paper account is funded in USD.
 */
export function usdAccountConversionFeePct(cad: number): number {
  if (cad >= 100_000) return 0;
  if (cad >= 25_000) return 0.005;
  if (cad >= 10_000) return 0.01;
  return 0.015;
}

export function initialState(settings: Settings = DEFAULT_SETTINGS): EngineState {
  const cash = { CAD: settings.startingCashCad, USD: 0 };
  const events: EngineEvent[] = [];
  if (settings.useUsdAccount) {
    const feePct = usdAccountConversionFeePct(settings.startingCashCad);
    const usd = (settings.startingCashCad * (1 - feePct)) / settings.fxRate;
    cash.CAD = 0;
    cash.USD = round2(usd);
    events.push({
      t: 0,
      kind: "order_placed",
      message: `Funded the USD account: CA$${fmt(settings.startingCashCad)} became US$${fmt(usd)} after a ${(feePct * 100).toFixed(1)}% conversion fee.`,
    });
  }
  return {
    settings,
    cash,
    positions: {},
    orders: [],
    fills: [],
    trades: [],
    dayTrades: [],
    session: 1,
    sessionStartEquityCad: settings.startingCashCad,
    pdtFlagged: false,
    events,
    nextId: 1,
    marks: {},
  };
}

/**
 * The paper-trading engine. Feed it ticks with `onTick`, place orders with
 * `placeOrder`. Everything it decides is logged with a plain-language reason,
 * because the point of Paper Hands is to learn why things happened.
 */
export class PaperEngine {
  state: EngineState;

  constructor(state: EngineState = initialState()) {
    this.state = state;
  }

  get settings(): Settings {
    return this.state.settings;
  }

  // ---------- valuation ----------

  equityCad(): number {
    const s = this.state;
    let eq = s.cash.CAD + s.cash.USD * s.settings.fxRate;
    for (const p of Object.values(s.positions)) {
      const mark = s.marks[p.symbol] ?? p.avgPrice;
      eq += p.qty * mark * s.settings.fxRate;
    }
    return eq;
  }

  equityUsd(): number {
    return this.equityCad() / this.settings.fxRate;
  }

  /** Session P&L in CAD, including open positions at their current price. */
  sessionPnlCad(): number {
    return this.equityCad() - this.state.sessionStartEquityCad;
  }

  /** USD available for new buys, after setting aside cash for working buy orders. */
  buyingPowerUsd(): number {
    const { cash, settings } = this.state;
    const usd = settings.useUsdAccount
      ? cash.USD
      : cash.CAD / (settings.fxRate * (1 + settings.fxFeePct)) + cash.USD;
    const reserved = this.workingOrders()
      .filter((o) => o.side === "buy")
      .reduce((sum, o) => sum + (o.qty - o.filledQty) * this.refPrice(o), 0);
    return Math.max(0, usd - reserved);
  }

  workingOrders(symbol?: string): Order[] {
    return this.state.orders.filter(
      (o) =>
        (o.status === "working" || o.status === "partially_filled") &&
        (!symbol || o.symbol === symbol),
    );
  }

  openTrade(symbol: string): Trade | undefined {
    return this.state.trades.find((t) => t.symbol === symbol && t.isOpen);
  }

  dayTradesInWindow(): number {
    const from = this.state.session - (PDT_WINDOW_SESSIONS - 1);
    return this.state.dayTrades.filter((s) => s >= from).length;
  }

  tradesOpenedThisSession(): number {
    return this.state.trades.filter((t) => t.session === this.state.session).length;
  }

  // ---------- orders ----------

  /** Checks an order and estimates its cost, risk and fees, without placing it. */
  preview(req: OrderRequest, tick: Tick): OrderPreview {
    const s = this.state;
    const { settings } = s;
    const errors: string[] = [];
    const warnings: string[] = [];
    const qty = req.qty;
    const pos = s.positions[req.symbol];
    const opening = req.side === "buy";

    if (!Number.isInteger(qty) || qty < 1) {
      errors.push("Enter a whole number of shares, 1 or more.");
    }
    if ((req.type === "limit" || req.type === "stop_limit") && !(req.limitPrice! > 0)) {
      errors.push("Enter a limit price.");
    }
    if ((req.type === "stop" || req.type === "stop_limit") && !(req.stopPrice! > 0)) {
      errors.push("Enter a stop price.");
    }
    for (const [label, p] of [
      ["Limit", req.limitPrice],
      ["Stop", req.stopPrice],
    ] as const) {
      if (p && Math.abs(p - tick.price) / tick.price > MAX_LIMIT_DISTANCE) {
        errors.push(
          `${label} price is more than ${MAX_LIMIT_DISTANCE * 100}% away from the market (${fmt(tick.price)}), so the broker would reject it.`,
        );
      }
    }
    if (req.type === "stop" || req.type === "stop_limit") {
      if (req.side === "buy" && req.stopPrice! <= tick.price) {
        errors.push("A buy stop must be above the current price. It triggers when price rises to it.");
      }
      if (req.side === "sell" && req.stopPrice! >= tick.price) {
        errors.push("A sell stop must be below the current price. It triggers when price falls to it.");
      }
    }

    const estPriceUsd = this.estimateFillPrice(req, tick);
    const estValueUsd = estPriceUsd * qty;

    if (req.bracket) {
      if (req.side !== "buy") errors.push("Brackets are for buy orders. Short selling is off.");
      if (req.type === "stop" || req.type === "stop_limit") {
        errors.push("Brackets work with market or limit entries.");
      }
      if (!(req.bracket.stopLoss < estPriceUsd)) errors.push("The stop loss must be below your entry price.");
      if (!(req.bracket.takeProfit > estPriceUsd)) errors.push("The take profit must be above your entry price.");
    }

    if (req.side === "sell") {
      const available = (pos?.qty ?? 0) - this.reservedSellQty(req.symbol);
      if (qty > available) {
        errors.push(
          available <= 0
            ? "You don't own any free shares to sell. Short selling is off, and shares already covered by a working sell order can't be sold twice."
            : `You can sell up to ${available} shares. Short selling is off.`,
        );
      }
    }

    if (opening) {
      if (estValueUsd > this.buyingPowerUsd() + 1e-6) {
        errors.push(`Not enough buying power. You can buy about US$${fmt(this.buyingPowerUsd())} worth.`);
      }
      if (s.pdtFlagged) {
        errors.push(
          "Your account is flagged as a pattern day trader with less than US$25,000. New buys are blocked. Reset the account or add funds to continue.",
        );
      }
      if (s.lockedReason) errors.push(s.lockedReason);
      if (settings.maxTradesPerDay && this.tradesOpenedThisSession() >= settings.maxTradesPerDay && !pos) {
        errors.push(`You set a limit of ${settings.maxTradesPerDay} trades a day, and you've reached it.`);
      }
      if (settings.maxPositionPct) {
        const after = ((pos?.qty ?? 0) + qty) * estPriceUsd * settings.fxRate;
        if (after > settings.maxPositionPct * this.equityCad()) {
          errors.push(
            `This position would be over your limit of ${Math.round(settings.maxPositionPct * 100)}% of the account.`,
          );
        }
      }
      if (
        settings.pdtEnabled &&
        !pos &&
        this.dayTradesInWindow() >= PDT_MAX_DAY_TRADES &&
        this.equityUsd() < PDT_EQUITY_USD
      ) {
        warnings.push(
          `You've made ${this.dayTradesInWindow()} day trades in the last 5 days. Closing this one today would be your 4th, which needs US$25,000 in the account under the pattern day trader rule. If it happens, new buys get blocked.`,
        );
      }
    }

    if (!tick.inSession && req.type === "market") {
      warnings.push("The market is closed. A market order waits for the open, when prices can jump.");
    }

    let fxFeeCad = 0;
    let regulatoryFeesUsd_ = 0;
    if (req.side === "buy" && !settings.useUsdAccount) {
      fxFeeCad = cadToBuyUsd(estValueUsd, settings.fxRate, settings.fxFeePct).feeCad;
    }
    if (req.side === "sell") {
      regulatoryFeesUsd_ = regulatoryFeesUsd(estValueUsd, qty);
      if (pos?.fundedIn === "CAD") {
        fxFeeCad = cadFromSellUsd(estValueUsd, settings.fxRate, settings.fxFeePct).feeCad;
      }
    }

    const stop = req.bracket?.stopLoss ?? req.plan?.stop;
    const target = req.bracket?.takeProfit ?? req.plan?.target;
    let riskUsd: number | undefined;
    let rewardUsd: number | undefined;
    if (req.side === "buy" && stop && stop < estPriceUsd) riskUsd = (estPriceUsd - stop) * qty;
    if (req.side === "buy" && target && target > estPriceUsd) rewardUsd = (target - estPriceUsd) * qty;
    const rewardToRisk = riskUsd && rewardUsd ? rewardUsd / riskUsd : undefined;
    const riskPctOfEquity = riskUsd ? (riskUsd * settings.fxRate) / this.equityCad() : undefined;

    if (opening && !stop) {
      warnings.push("No stop loss. Decide where you're wrong before you enter.");
    }
    if (riskPctOfEquity && riskPctOfEquity > 0.01) {
      warnings.push(`You're risking ${(riskPctOfEquity * 100).toFixed(1)}% of the account. Most day traders cap risk at 1% per trade.`);
    }
    if (rewardToRisk && rewardToRisk < 1.5) {
      warnings.push(`Reward to risk is only ${rewardToRisk.toFixed(1)}R. You'd need to win most of these trades to come out ahead.`);
    }

    return {
      estPriceUsd,
      estValueUsd,
      fxFeeCad,
      regulatoryFeesUsd: regulatoryFeesUsd_,
      riskUsd,
      rewardUsd,
      rewardToRisk,
      riskPctOfEquity,
      errors,
      warnings,
    };
  }

  placeOrder(req: OrderRequest, tick: Tick): Order {
    const s = this.state;
    const preview = this.preview(req, tick);
    const order: Order = {
      id: this.nextId("o"),
      symbol: req.symbol,
      side: req.side,
      type: req.type,
      qty: req.qty,
      limitPrice: req.limitPrice,
      stopPrice: req.stopPrice,
      tif: req.tif ?? "day",
      status: "working",
      filledQty: 0,
      avgFillPrice: 0,
      createdAt: tick.t,
      createdSeq: tick.seq,
      triggered: false,
      role: req.bracket ? "entry" : undefined,
      bracket: req.bracket,
      plan: req.plan,
    };
    s.orders.push(order);
    if (preview.errors.length) {
      order.status = "rejected";
      order.rejectReason = preview.errors.join(" ");
      this.log(tick.t, "order_rejected", `Order rejected: ${order.rejectReason}`, { orderId: order.id });
      return order;
    }
    this.log(tick.t, "order_placed", `${describeOrder(order)} placed.`, { orderId: order.id });
    const trade = this.openTrade(order.symbol);
    if (trade && order.side === "sell" && order.stopPrice !== undefined && trade.initialStop === undefined) {
      trade.initialStop = order.stopPrice;
    }
    return order;
  }

  cancelOrder(id: string, t: number, reason = "Cancelled by you."): boolean {
    const o = this.state.orders.find((x) => x.id === id);
    if (!o || (o.status !== "working" && o.status !== "partially_filled")) return false;
    o.status = "cancelled";
    o.cancelReason = reason;
    this.log(t, "order_cancelled", `${describeOrder(o)} cancelled. ${reason}`, { orderId: o.id });
    return true;
  }

  /** Change a working order's prices. Moving a stop is recorded for the trade review. */
  modifyOrder(id: string, change: { limitPrice?: number; stopPrice?: number }, tick: Tick): string | undefined {
    const o = this.state.orders.find((x) => x.id === id);
    if (!o || (o.status !== "working" && o.status !== "partially_filled")) return "That order isn't working any more.";
    for (const p of [change.limitPrice, change.stopPrice]) {
      if (p !== undefined && (!(p > 0) || Math.abs(p - tick.price) / tick.price > MAX_LIMIT_DISTANCE)) {
        return "That price is too far from the market.";
      }
    }
    if (change.stopPrice !== undefined && o.stopPrice !== undefined && change.stopPrice !== o.stopPrice) {
      const trade = this.openTrade(o.symbol);
      if (trade && o.side === "sell") {
        trade.stopChanges.push({ t: tick.t, from: o.stopPrice, to: change.stopPrice });
      }
      o.stopPrice = change.stopPrice;
    }
    if (change.limitPrice !== undefined) o.limitPrice = change.limitPrice;
    this.log(tick.t, "order_placed", `${describeOrder(o)} updated.`, { orderId: o.id });
    return undefined;
  }

  /** Market-sells the whole position after cancelling its working sell orders. */
  closePosition(symbol: string, tick: Tick): Order | undefined {
    const pos = this.state.positions[symbol];
    if (!pos) return undefined;
    for (const o of this.workingOrders(symbol)) {
      if (o.side === "sell") this.cancelOrder(o.id, tick.t, "Replaced by your close order.");
    }
    return this.placeOrder({ symbol, side: "sell", type: "market", qty: pos.qty }, tick);
  }

  /**
   * Closes a position immediately at the bid. Used when a replay day ends with
   * shares still held: the replay can't continue into tomorrow, so the position
   * is flattened at the close, the way most day traders end every day.
   */
  flattenAtClose(symbol: string, tick: Tick): void {
    const pos = this.state.positions[symbol];
    if (!pos) return;
    for (const o of this.workingOrders(symbol)) {
      if (o.side === "sell") this.cancelOrder(o.id, tick.t, "Replaced by the end-of-day close.");
    }
    const order: Order = {
      id: this.nextId("o"),
      symbol,
      side: "sell",
      type: "market",
      qty: pos.qty,
      tif: "day",
      status: "working",
      filledQty: 0,
      avgFillPrice: 0,
      createdAt: tick.t,
      createdSeq: tick.seq,
      triggered: false,
    };
    this.state.orders.push(order);
    this.applyFill(
      order,
      pos.qty,
      tick.bid,
      tick,
      `The replay ended with shares still held, so they were sold at the closing bid (${fmt(tick.bid)}).`,
    );
  }

  // ---------- the market moves ----------

  onTick(symbol: string, tick: Tick): void {
    const s = this.state;
    s.lastTick = tick;
    s.marks[symbol] = tick.price;
    const trade = this.openTrade(symbol);
    if (trade) {
      trade.high = Math.max(trade.high, tick.price);
      trade.low = Math.min(trade.low, tick.price);
    }
    if (!tick.inSession) return;

    // Orders become live on the tick after they're placed (a short, realistic delay).
    const live = this.workingOrders(symbol).filter((o) => o.createdSeq < tick.seq);
    for (const o of live) this.processOrder(o, tick);

    this.checkDailyLoss(tick);
  }

  /** Called when a replay day ends: day orders expire and a new trading day begins. */
  endSession(t: number): void {
    for (const o of this.workingOrders()) {
      if (o.tif === "day") this.cancelOrder(o.id, t, "Day orders expire at the close.");
    }
    this.state.session += 1;
    this.state.sessionStartEquityCad = this.equityCad();
    this.state.lockedReason = undefined;
  }

  // ---------- internals ----------

  private refPrice(o: Order): number {
    const last = this.state.marks[o.symbol] ?? 0;
    return o.limitPrice ?? o.stopPrice ?? last;
  }

  private estimateFillPrice(req: OrderRequest, tick: Tick): number {
    const marketSide = req.side === "buy" ? tick.ask : tick.bid;
    switch (req.type) {
      case "market": {
        if (!(req.qty > 0)) return marketSide;
        const book = modelBook(tick);
        return walkBook(req.side === "buy" ? book.asks : book.bids, req.qty, req.side).avgPrice || marketSide;
      }
      case "limit":
        return req.side === "buy" ? Math.min(req.limitPrice ?? marketSide, marketSide) : Math.max(req.limitPrice ?? marketSide, marketSide);
      case "stop":
        return req.stopPrice ?? marketSide;
      case "stop_limit":
        return req.limitPrice ?? marketSide;
    }
  }

  /** Shares already promised to working sell orders. OCO siblings share the same shares. */
  private reservedSellQty(symbol: string): number {
    const groups = new Map<string, number>();
    let loose = 0;
    for (const o of this.workingOrders(symbol)) {
      if (o.side !== "sell") continue;
      const rem = o.qty - o.filledQty;
      if (o.ocoGroup) groups.set(o.ocoGroup, Math.max(groups.get(o.ocoGroup) ?? 0, rem));
      else loose += rem;
    }
    return loose + [...groups.values()].reduce((a, b) => a + b, 0);
  }

  /** Describes a fill that took more than one price level. */
  private levelsNote(f: BookFill): string {
    if (f.parts.length <= 1) return "";
    const shown = f.parts.slice(0, 3).map((p) => `${p.size} at ${fmt(p.price)}`).join(", ");
    return ` Your size took ${f.parts.length} price levels (${shown}${f.parts.length > 3 ? ", …" : ""}), so the average was ${fmt(f.avgPrice)}.`;
  }

  private processOrder(o: Order, tick: Tick): void {
    if (o.type === "stop" || o.type === "stop_limit") {
      if (!o.triggered) {
        const hit = o.side === "buy" ? tick.price >= o.stopPrice! : tick.price <= o.stopPrice!;
        if (!hit) return;
        o.triggered = true;
        o.resting = false;
        this.log(
          tick.t,
          "order_triggered",
          `Stop at ${fmt(o.stopPrice!)} triggered: price traded at ${fmt(tick.price)}. It is now a ${o.type === "stop" ? "market" : "limit"} order.`,
          { orderId: o.id },
        );
      }
    }

    let remaining = o.qty - o.filledQty;
    if (o.side === "sell") {
      const held = this.state.positions[o.symbol]?.qty ?? 0;
      if (held <= 0) {
        this.cancelOrder(o.id, tick.t, "There are no shares left to sell.");
        return;
      }
      remaining = Math.min(remaining, held);
    }
    if (remaining <= 0) return;

    const asMarket = o.type === "market" || o.type === "stop";
    const buy = o.side === "buy";

    const book = modelBook(tick);
    const levels = buy ? book.asks : book.bids;

    if (asMarket) {
      const f = walkBook(levels, remaining, o.side);
      const why =
        o.type === "stop"
          ? `Your stop became a market order and ${buy ? "bought at the ask" : "sold at the bid"} (${fmt(buy ? tick.ask : tick.bid)}). In a fast move a stop can fill well past its price.`
          : `Market orders ${buy ? "buy at the ask" : "sell at the bid"} (${fmt(buy ? tick.ask : tick.bid)}), not the last trade (${fmt(tick.price)}).`;
      this.applyFill(o, f.qty, f.avgPrice, tick, why + this.levelsNote(f));
      return;
    }

    const limit = o.limitPrice!;
    const marketable = !o.resting && (buy ? limit >= tick.ask : limit <= tick.bid);
    o.resting = true;
    if (marketable) {
      // Takes whatever is offered up to the limit; the rest waits on the book.
      const f = walkBook(levels, remaining, o.side, limit);
      if (f.qty > 0) {
        this.applyFill(
          o,
          f.qty,
          f.avgPrice,
          tick,
          `Your limit of ${fmt(limit)} was already ${buy ? "at or above the ask" : "at or below the bid"}, so it filled right away at ${fmt(f.avgPrice)}.${this.levelsNote(f)}${f.qty < remaining ? ` The other ${remaining - f.qty} shares wait at your limit.` : ""}`,
        );
      }
      return;
    }

    const tradedThrough = buy ? tick.price < limit : tick.price > limit;
    if (!tradedThrough) return;
    const qty = Math.min(remaining, Math.max(1, Math.floor(tick.volume * LIMIT_PARTICIPATION)));
    this.applyFill(
      o,
      qty,
      limit,
      tick,
      `Price traded ${buy ? "below" : "above"} your limit (${fmt(tick.price)}), so you filled at ${fmt(limit)}. Just touching your price isn't enough: orders ahead of you in line fill first.`,
    );
  }

  private applyFill(o: Order, qty: number, price: number, tick: Tick, note: string): void {
    const s = this.state;
    const { settings } = s;
    const value = price * qty;
    const fees: Fees = { commission: 0, fx: 0, regulatory: 0 };
    const mid = (tick.bid + tick.ask) / 2;
    const prevQty = s.positions[o.symbol]?.qty ?? 0;

    if (o.side === "buy") {
      let fundedIn: "CAD" | "USD" = "USD";
      if (settings.useUsdAccount) {
        s.cash.USD -= value;
      } else {
        const { totalCad, feeCad } = cadToBuyUsd(value, settings.fxRate, settings.fxFeePct);
        s.cash.CAD -= totalCad;
        fees.fx = feeCad;
        fundedIn = "CAD";
      }
      const pos = s.positions[o.symbol];
      if (pos) {
        pos.avgPrice = (pos.avgPrice * pos.qty + value) / (pos.qty + qty);
        pos.qty += qty;
      } else {
        s.positions[o.symbol] = { symbol: o.symbol, qty, avgPrice: price, fundedIn };
      }
    } else {
      const pos = s.positions[o.symbol]!;
      fees.regulatory = regulatoryFeesUsd(value, qty);
      const net = value - fees.regulatory;
      if (pos.fundedIn === "CAD") {
        const { totalCad, feeCad } = cadFromSellUsd(net, settings.fxRate, settings.fxFeePct);
        s.cash.CAD += totalCad;
        fees.fx = feeCad;
      } else {
        s.cash.USD += net;
      }
      pos.qty -= qty;
      if (pos.qty <= 0) delete s.positions[o.symbol];
    }

    const fill: Fill = {
      id: this.nextId("f"),
      orderId: o.id,
      symbol: o.symbol,
      side: o.side,
      t: tick.t,
      seq: tick.seq,
      price,
      qty,
      mid,
      fees,
      note,
    };
    s.fills.push(fill);

    o.avgFillPrice = (o.avgFillPrice * o.filledQty + value) / (o.filledQty + qty);
    o.filledQty += qty;
    o.status = o.filledQty >= o.qty ? "filled" : "partially_filled";
    this.log(
      tick.t,
      o.status === "filled" ? "order_filled" : "order_partial",
      `${o.side === "buy" ? "Bought" : "Sold"} ${qty} at ${fmt(price)}${o.status === "partially_filled" ? ` (${o.filledQty} of ${o.qty} so far)` : ""}. ${note}`,
      { orderId: o.id },
    );

    this.trackTrade(o, fill, prevQty, tick);

    if (o.bracket && o.side === "buy") this.syncBracket(o, tick);
    if (o.ocoGroup && o.status === "filled") {
      for (const sib of this.workingOrders(o.symbol)) {
        if (sib.ocoGroup === o.ocoGroup && sib.id !== o.id) {
          this.cancelOrder(
            sib.id,
            tick.t,
            `One-cancels-other: your ${o.role === "take_profit" ? "take profit" : "stop loss"} filled, so this was cancelled.`,
          );
        }
      }
    }
  }

  private trackTrade(o: Order, fill: Fill, prevQty: number, tick: Tick): void {
    const s = this.state;
    const rate = s.settings.fxRate;
    const feeCad = fill.fees.fx + fill.fees.regulatory * rate + fill.fees.commission;
    let trade = this.openTrade(o.symbol);

    if (o.side === "buy") {
      if (!trade && prevQty === 0) {
        const plan = o.plan;
        trade = {
          id: this.nextId("t"),
          symbol: o.symbol,
          session: s.session,
          openedAt: fill.t,
          entryFills: [],
          exitFills: [],
          plan,
          initialStop: o.bracket?.stopLoss ?? plan?.stop,
          initialTarget: o.bracket?.takeProfit ?? plan?.target,
          stopChanges: [],
          maxQty: 0,
          high: fill.price,
          low: fill.price,
          feesCad: 0,
          grossPnlUsd: 0,
          isOpen: true,
        };
        s.trades.push(trade);
      }
      if (!trade) return;
      trade.entryFills.push(fill);
      trade.maxQty = Math.max(trade.maxQty, s.positions[o.symbol]?.qty ?? 0);
      trade.feesCad += feeCad;
      return;
    }

    if (!trade) return;
    trade.exitFills.push(fill);
    trade.feesCad += feeCad;
    if (s.positions[o.symbol]) return;

    // Back to flat: the round trip is done.
    trade.isOpen = false;
    trade.closedAt = fill.t;
    const bought = trade.entryFills.reduce((a, f) => a + f.price * f.qty, 0);
    const sold = trade.exitFills.reduce((a, f) => a + f.price * f.qty, 0);
    trade.grossPnlUsd = round2(sold - bought);
    this.log(
      tick.t,
      "trade_closed",
      `Trade closed: ${trade.grossPnlUsd >= 0 ? "+" : "−"}US$${fmt(Math.abs(trade.grossPnlUsd))} before fees (CA$${fmt(trade.feesCad)} in fees).`,
      { tradeId: trade.id },
    );
    for (const w of this.workingOrders(o.symbol)) {
      if (w.side === "sell") this.cancelOrder(w.id, tick.t, "Your position is closed.");
    }

    if (trade.session === s.session) {
      s.dayTrades.push(s.session);
      const count = this.dayTradesInWindow();
      if (s.settings.pdtEnabled && count > PDT_MAX_DAY_TRADES && this.equityUsd() < PDT_EQUITY_USD) {
        s.pdtFlagged = true;
        this.log(
          tick.t,
          "pdt",
          `That was day trade #${count} in 5 days with under US$25,000 in the account. Under the pattern day trader rule, new buys are now blocked.`,
        );
      }
    }
  }

  /** Creates or resizes the stop loss and take profit that protect a bracket's filled shares. */
  private syncBracket(entry: Order, tick: Tick): void {
    const s = this.state;
    const children = s.orders.filter((x) => x.parentId === entry.id);
    if (children.length === 0) {
      const group = this.nextId("oco");
      const base = {
        symbol: entry.symbol,
        side: "sell" as const,
        qty: entry.filledQty,
        tif: "gtc" as const,
        status: "working" as const,
        filledQty: 0,
        avgFillPrice: 0,
        createdAt: tick.t,
        createdSeq: tick.seq,
        triggered: false,
        parentId: entry.id,
        ocoGroup: group,
      };
      const stop: Order = { ...base, id: this.nextId("o"), type: "stop", stopPrice: entry.bracket!.stopLoss, role: "stop_loss" };
      const tp: Order = { ...base, id: this.nextId("o"), type: "limit", limitPrice: entry.bracket!.takeProfit, role: "take_profit" };
      s.orders.push(stop, tp);
      this.log(
        tick.t,
        "order_placed",
        `Bracket set: stop loss at ${fmt(stop.stopPrice!)} and take profit at ${fmt(tp.limitPrice!)}. When one fills, the other is cancelled.`,
        { orderId: entry.id },
      );
      return;
    }
    for (const c of children) {
      if (c.status === "working" || c.status === "partially_filled") c.qty = entry.filledQty;
    }
  }

  private checkDailyLoss(tick: Tick): void {
    const s = this.state;
    const pct = s.settings.maxDailyLossPct;
    if (!pct || s.lockedReason) return;
    if (this.sessionPnlCad() <= -pct * s.sessionStartEquityCad) {
      s.lockedReason = `You hit your daily loss limit of ${(pct * 100).toFixed(1)}%. New buys are locked until the next session, like a real risk desk would do.`;
      this.log(tick.t, "guardrail", s.lockedReason);
      for (const o of this.workingOrders()) {
        if (o.side === "buy") this.cancelOrder(o.id, tick.t, "Daily loss limit reached.");
      }
    }
  }

  private nextId(prefix: string): string {
    return `${prefix}${this.state.nextId++}`;
  }

  private log(t: number, kind: EngineEventKind, message: string, extra: Partial<EngineEvent> = {}): void {
    this.state.events.push({ t, kind, message, ...extra });
  }
}

export function describeOrder(o: Order): string {
  const side = o.side === "buy" ? "Buy" : "Sell";
  const role = o.role === "stop_loss" ? " (stop loss)" : o.role === "take_profit" ? " (take profit)" : "";
  switch (o.type) {
    case "market":
      return `${side} ${o.qty} at market${role}`;
    case "limit":
      return `${side} ${o.qty} limit ${fmt(o.limitPrice!)}${role}`;
    case "stop":
      return `${side} ${o.qty} stop ${fmt(o.stopPrice!)}${role}`;
    case "stop_limit":
      return `${side} ${o.qty} stop ${fmt(o.stopPrice!)} limit ${fmt(o.limitPrice!)}${role}`;
  }
}
