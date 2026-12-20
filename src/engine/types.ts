/**
 * Core types for the Paper Hands simulation engine.
 *
 * The engine is pure TypeScript with no network or UI code, so the same engine
 * drives historical replay today and live trading later.
 */

export type Side = "buy" | "sell";
export type OrderType = "market" | "limit" | "stop" | "stop_limit";
export type TimeInForce = "day" | "gtc";
export type Currency = "CAD" | "USD";

/** One OHLCV bar. `t` is the bar's start time in epoch milliseconds. */
export interface Bar {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

/**
 * A point in the replayed market. Bars are split into several ticks so prices
 * move within a minute and orders can trigger part-way through a bar.
 */
export interface Tick {
  /** Monotonic sequence number within the session. */
  seq: number;
  t: number;
  price: number;
  bid: number;
  ask: number;
  /** Shares traded during this tick (a share of the bar's volume). */
  volume: number;
  barIndex: number;
  /** True during regular market hours (9:30 to 16:00 ET). */
  inSession: boolean;
}

export type OrderStatus =
  | "working"
  | "partially_filled"
  | "filled"
  | "cancelled"
  | "rejected";

export type OrderRole = "entry" | "stop_loss" | "take_profit";

export interface Fees {
  /** Commission in account currency (Wealthsimple: $0 on US and Canadian stocks). */
  commission: number;
  /** Currency conversion fee, in CAD. */
  fx: number;
  /** US pass-through regulatory fees on sells (SEC fee + FINRA TAF), in USD. */
  regulatory: number;
}

export interface Fill {
  id: string;
  orderId: string;
  symbol: string;
  side: Side;
  t: number;
  seq: number;
  price: number;
  qty: number;
  /** Mid price at the moment of the fill, to measure spread + slippage cost. */
  mid: number;
  fees: Fees;
  /** Plain-language explanation of why this fill happened at this price. */
  note: string;
}

export interface Order {
  id: string;
  symbol: string;
  side: Side;
  type: OrderType;
  qty: number;
  limitPrice?: number;
  stopPrice?: number;
  tif: TimeInForce;
  status: OrderStatus;
  filledQty: number;
  avgFillPrice: number;
  createdAt: number;
  /** Tick sequence the order was placed on. It can first fill on the next tick. */
  createdSeq: number;
  /** For stop and stop-limit orders: has the stop price been reached? */
  triggered: boolean;
  /** Set once a limit order has sat on the book. Resting orders fill at their limit, never better. */
  resting?: boolean;
  role?: OrderRole;
  parentId?: string;
  /** Orders sharing an OCO group cancel each other when one fills. */
  ocoGroup?: string;
  bracket?: { stopLoss: number; takeProfit: number };
  rejectReason?: string;
  cancelReason?: string;
  plan?: TradePlan;
}

export interface OrderRequest {
  symbol: string;
  side: Side;
  type: OrderType;
  qty: number;
  limitPrice?: number;
  stopPrice?: number;
  tif?: TimeInForce;
  /** Wealthsimple-style bracket: attaches a stop loss and take profit on fill. */
  bracket?: { stopLoss: number; takeProfit: number };
  plan?: TradePlan;
}

/** The plan a trader writes before entering. Drives the review afterwards. */
export interface TradePlan {
  setup: string;
  thesis?: string;
  stop?: number;
  target?: number;
}

export interface Position {
  symbol: string;
  qty: number;
  avgPrice: number;
  /** Which cash balance paid for the shares, so the sale returns to the same one. */
  fundedIn: Currency;
}

export interface StopChange {
  t: number;
  from: number;
  to: number;
}

/** A round trip: from flat, into a position, and back to flat. */
export interface Trade {
  id: string;
  symbol: string;
  session: number;
  openedAt: number;
  closedAt?: number;
  entryFills: Fill[];
  exitFills: Fill[];
  plan?: TradePlan;
  /** The first protective stop (from the plan or a bracket). */
  initialStop?: number;
  initialTarget?: number;
  stopChanges: StopChange[];
  maxQty: number;
  /** Highest and lowest prices seen while the trade was open. */
  high: number;
  low: number;
  /** Fees on the trade, converted to CAD. */
  feesCad: number;
  /** Gross P&L in USD (price difference × shares). */
  grossPnlUsd: number;
  isOpen: boolean;
}

export interface Settings {
  /** Cash deposited at the start, in CAD. */
  startingCashCad: number;
  /** CAD per 1 USD. */
  fxRate: number;
  /** Wealthsimple's FX fee for US trades from a CAD account (1.5%). */
  fxFeePct: number;
  /** Trade US stocks from a USD account (no FX fee per trade, like Wealthsimple's USD account). */
  useUsdAccount: boolean;
  /** Practise under the old US pattern day trader rule (retired by FINRA in June 2026). Off by default. */
  pdtEnabled: boolean;
  /** Personal guardrails. 0 or undefined turns a guardrail off. */
  maxDailyLossPct?: number;
  maxTradesPerDay?: number;
  maxPositionPct?: number;
}

export const DEFAULT_SETTINGS: Settings = {
  startingCashCad: 25_000,
  fxRate: 1.37,
  fxFeePct: 0.015,
  useUsdAccount: false,
  pdtEnabled: false,
  maxDailyLossPct: 0.03,
  maxTradesPerDay: 6,
  maxPositionPct: 0.6,
};

export type EngineEventKind =
  | "order_placed"
  | "order_rejected"
  | "order_filled"
  | "order_partial"
  | "order_cancelled"
  | "order_triggered"
  | "trade_closed"
  | "guardrail"
  | "pdt";

export interface EngineEvent {
  t: number;
  kind: EngineEventKind;
  message: string;
  orderId?: string;
  tradeId?: string;
}

export interface EngineState {
  settings: Settings;
  cash: Record<Currency, number>;
  positions: Record<string, Position>;
  orders: Order[];
  fills: Fill[];
  trades: Trade[];
  /** Session numbers on which a day trade happened, for the PDT rule. */
  dayTrades: number[];
  /** Replay sessions count as trading days. */
  session: number;
  /** Equity in CAD at the start of the current session. */
  sessionStartEquityCad: number;
  pdtFlagged: boolean;
  lockedReason?: string;
  events: EngineEvent[];
  nextId: number;
  /** Last traded price per symbol, used to value positions. */
  marks: Record<string, number>;
  lastTick?: Tick;
}

export interface OrderPreview {
  estPriceUsd: number;
  estValueUsd: number;
  /** FX fee in CAD (0 when trading from the USD account or selling a USD-funded position). */
  fxFeeCad: number;
  regulatoryFeesUsd: number;
  riskUsd?: number;
  rewardUsd?: number;
  rewardToRisk?: number;
  riskPctOfEquity?: number;
  errors: string[];
  warnings: string[];
}
