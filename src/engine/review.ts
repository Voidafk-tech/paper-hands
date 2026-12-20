import type { EngineState, Fill, Trade } from "./types";

/**
 * Turns finished trades into plain-language feedback. The grade is about
 * process (did you follow a sound plan?), not about whether you made money,
 * because process is the part you control and the part that transfers.
 */

export type Verdict = "followed" | "broke" | "note";

export interface ReviewCheck {
  step: string;
  plan: string;
  actual: string;
  verdict: Verdict;
  detail: string;
}

export type ExitKind = "stop_loss" | "take_profit" | "manual" | "mixed";

export interface TradeReview {
  tradeId: string;
  symbol: string;
  setup: string;
  grade: string;
  score: number;
  qty: number;
  entryAvg: number;
  exitAvg: number;
  openedAt: number;
  closedAt: number;
  holdMinutes: number;
  grossUsd: number;
  feesCad: number;
  netCad: number;
  r?: number;
  maeR?: number;
  mfeR?: number;
  spreadCostUsd: number;
  exit: ExitKind;
  checks: ReviewCheck[];
  whatHappened: string;
  tip: string;
  feeLesson?: string;
  ruleBreaks: string[];
}

const fmt = (x: number) => x.toFixed(2);
const avg = (fills: Fill[]) => {
  const q = fills.reduce((a, f) => a + f.qty, 0);
  return q ? fills.reduce((a, f) => a + f.price * f.qty, 0) / q : 0;
};
const timeOf = (t: number) =>
  new Date(t).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });

export function gradeFor(score: number): string {
  if (score >= 93) return "A";
  if (score >= 85) return "A−";
  if (score >= 78) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

export function reviewTrade(trade: Trade, state: EngineState): TradeReview {
  const { settings } = state;
  const rate = settings.fxRate;
  const entryAvg = avg(trade.entryFills);
  const exitAvg = avg(trade.exitFills);
  const closedAt = trade.closedAt ?? trade.openedAt;
  const holdMinutes = Math.max(0, Math.round((closedAt - trade.openedAt) / 60_000));
  const grossUsd = trade.grossPnlUsd;
  const netCad = grossUsd * rate - trade.feesCad;
  const stop = trade.initialStop;
  const riskPerShare = stop !== undefined && stop < entryAvg ? entryAvg - stop : undefined;
  const r = riskPerShare ? grossUsd / (riskPerShare * trade.maxQty) : undefined;
  const maeR = riskPerShare ? (entryAvg - trade.low) / riskPerShare : undefined;
  const mfeR = riskPerShare ? (trade.high - entryAvg) / riskPerShare : undefined;
  const spreadCostUsd = [...trade.entryFills, ...trade.exitFills].reduce(
    (a, f) => a + Math.abs(f.price - f.mid) * f.qty,
    0,
  );

  const exitRoles = new Set(
    trade.exitFills.map((f) => state.orders.find((o) => o.id === f.orderId)?.role ?? "manual"),
  );
  const exit: ExitKind =
    exitRoles.size > 1 ? "mixed" : ((exitRoles.values().next().value as ExitKind | undefined) ?? "manual");

  const checks: ReviewCheck[] = [];
  const ruleBreaks: string[] = [];
  let score = 100;

  // 1. Was there a plan?
  if (trade.plan?.setup) {
    checks.push({
      step: "Plan",
      plan: "Written before entry",
      actual: trade.plan.setup,
      verdict: "followed",
      detail: "You named the setup before you entered.",
    });
  } else {
    score -= 15;
    checks.push({
      step: "Plan",
      plan: "Written before entry",
      actual: "None",
      verdict: "broke",
      detail: "No setup was written down, so there's nothing to judge the trade against.",
    });
    ruleBreaks.push("Entered without a plan");
  }

  // 2. Stop loss.
  const movedAway = trade.stopChanges.filter((c) => c.to < c.from);
  if (stop === undefined) {
    score -= 25;
    checks.push({ step: "Stop", plan: "Set before entry", actual: "No stop", verdict: "broke", detail: "There was no stop loss protecting this trade." });
    ruleBreaks.push("No stop loss");
  } else if (movedAway.length) {
    score -= 30;
    const last = movedAway[movedAway.length - 1];
    checks.push({
      step: "Stop",
      plan: `$${fmt(stop)}`,
      actual: `Moved down to $${fmt(last.to)}`,
      verdict: "broke",
      detail: "You moved your stop further away, which made the loss bigger than planned.",
    });
    ruleBreaks.push("Moved stop further away");
  } else if (exitAvg < stop - Math.max(0.05, (riskPerShare ?? 0) * 0.25) && exit === "manual") {
    score -= 25;
    checks.push({
      step: "Stop",
      plan: `$${fmt(stop)}`,
      actual: `Held to $${fmt(exitAvg)}`,
      verdict: "broke",
      detail: "Price went through your planned stop and you kept holding.",
    });
    ruleBreaks.push("Held past the planned stop");
  } else {
    checks.push({
      step: "Stop",
      plan: `$${fmt(stop)}`,
      actual: trade.stopChanges.length ? `Raised to $${fmt(trade.stopChanges[trade.stopChanges.length - 1].to)}` : "Left in place",
      verdict: "followed",
      detail: trade.stopChanges.length ? "You only moved the stop in your favour, which locks in progress." : "Your stop stayed where the plan put it.",
    });
  }

  // 3. Size.
  const riskCad = riskPerShare ? riskPerShare * trade.maxQty * rate : undefined;
  const riskPct = riskCad ? riskCad / state.sessionStartEquityCad : undefined;
  if (riskPct !== undefined) {
    const over = riskPct > 0.01 + 1e-9;
    if (over) {
      score -= riskPct > 0.02 ? 20 : 10;
      ruleBreaks.push("Risked more than 1%");
    }
    checks.push({
      step: "Size",
      plan: "Risk 1% max",
      actual: `${trade.maxQty} shares, risk CA$${fmt(riskCad!)} (${(riskPct * 100).toFixed(1)}%)`,
      verdict: over ? "broke" : "followed",
      detail: over ? "The position was bigger than your stop justified." : "Your size matched your stop.",
    });
  }

  // 4. Exit.
  const exitText =
    exit === "take_profit"
      ? "Take profit filled"
      : exit === "stop_loss"
        ? "Stop loss filled"
        : exit === "mixed"
          ? "Partly by orders, partly by hand"
          : "Closed by hand";
  let exitVerdict: Verdict = "followed";
  let exitDetail = exit === "stop_loss" ? "Your stop did its job and kept the loss to the size you planned." : "You exited by plan.";
  if (exit === "manual" && r !== undefined && r > 0 && r < 1 && trade.initialTarget) {
    exitVerdict = "note";
    exitDetail = "You took profit before your target. Sometimes right, but cutting winners short is the most common reason good setups don't pay.";
    score -= 5;
  }
  checks.push({
    step: "Exit",
    plan: trade.initialTarget ? `Target $${fmt(trade.initialTarget)}` : "No target",
    actual: `${exitText} at $${fmt(exitAvg)}`,
    verdict: exitVerdict,
    detail: exitDetail,
  });

  score = Math.max(0, Math.min(100, score));

  // Narrative.
  const parts: string[] = [];
  parts.push(
    `You bought ${trade.maxQty} shares at an average of $${fmt(entryAvg)} at ${timeOf(trade.openedAt)} and were out at $${fmt(exitAvg)} at ${timeOf(closedAt)}, ${holdMinutes} minute${holdMinutes === 1 ? "" : "s"} later.`,
  );
  if (maeR !== undefined && mfeR !== undefined) {
    parts.push(
      `While you held it, price went as low as $${fmt(trade.low)} (${maeR.toFixed(2)}R against you) and as high as $${fmt(trade.high)} (${mfeR.toFixed(2)}R in your favour).`,
    );
  } else {
    parts.push(`While you held it, price ranged from $${fmt(trade.low)} to $${fmt(trade.high)}.`);
  }
  if (exit === "stop_loss") parts.push("Your stop loss closed the trade.");
  if (exit === "take_profit") parts.push("Your take profit filled.");
  if (mfeR !== undefined && mfeR >= 1 && grossUsd < 0) {
    parts.push("It was up more than 1R at one point and still ended as a loss.");
  }
  if (spreadCostUsd >= 0.5) {
    parts.push(`Crossing the spread and slippage cost you about US$${fmt(spreadCostUsd)}.`);
  }

  // Fee lesson.
  let feeLesson: string | undefined;
  const fxFees = [...trade.entryFills, ...trade.exitFills].reduce((a, f) => a + f.fees.fx, 0);
  if (fxFees > 0 && fxFees >= 0.25 * Math.abs(grossUsd * rate)) {
    feeLesson = `You traded a US stock from your CAD account, so you paid the ${(settings.fxFeePct * 100).toFixed(1)}% FX fee going in and coming out: CA$${fmt(fxFees)} on this trade, ${grossUsd > 0 ? `${Math.round((fxFees / (grossUsd * rate)) * 100)}% of the profit` : "on top of the loss"}. Active traders usually trade US stocks from a USD account to avoid this. You can switch in Settings.`;
  }

  let tip: string;
  if (movedAway.length) tip = "Never move a stop further away. Decide where you're wrong before you enter, then let the stop do its job.";
  else if (stop === undefined) tip = "Set your stop before you enter. A bracket order does it for you in one step.";
  else if (riskPct !== undefined && riskPct > 0.01) tip = "Size from your stop: shares = (1% of the account) ÷ (entry − stop). The ticket's risk check does the maths.";
  else if (mfeR !== undefined && mfeR >= 1 && grossUsd < 0) tip = "When a trade reaches 1R, consider moving your stop to break even so a winner can't turn into a loser.";
  else if (feeLesson) tip = "Fees matter more the more you trade. Try the USD account, or hold for bigger moves.";
  else if (!trade.plan?.setup) tip = "Write the setup before entering. You'll learn which setups work for you.";
  else if (maeR !== undefined && maeR > 0.8 && grossUsd > 0) tip = "Price nearly hit your stop first. Waiting for a pullback to enter can give a tighter stop and a better reward to risk.";
  else tip = "Good process. Repeat it: written plan, sized from the stop, stop respected.";

  return {
    tradeId: trade.id,
    symbol: trade.symbol,
    setup: trade.plan?.setup || "Unplanned trade",
    grade: gradeFor(score),
    score,
    qty: trade.maxQty,
    entryAvg,
    exitAvg,
    openedAt: trade.openedAt,
    closedAt,
    holdMinutes,
    grossUsd,
    feesCad: trade.feesCad,
    netCad,
    r,
    maeR,
    mfeR,
    spreadCostUsd,
    exit,
    checks,
    whatHappened: parts.join(" "),
    tip,
    feeLesson,
    ruleBreaks,
  };
}

export interface DailyRecap {
  session: number;
  trades: TradeReview[];
  grossUsd: number;
  feesCad: number;
  netCad: number;
  wins: number;
  winRate: number;
  avgR?: number;
  planFollowed: number;
  ruleBreaks: string[];
  best?: TradeReview;
  worst?: TradeReview;
  focus: string;
}

export function dailyRecap(state: EngineState, session: number): DailyRecap {
  const trades = state.trades
    .filter((t) => t.session === session && !t.isOpen)
    .map((t) => reviewTrade(t, state));
  const rate = state.settings.fxRate;
  const grossUsd = trades.reduce((a, t) => a + t.grossUsd, 0);
  const feesCad = trades.reduce((a, t) => a + t.feesCad, 0);
  const wins = trades.filter((t) => t.grossUsd > 0).length;
  const rs = trades.map((t) => t.r).filter((x): x is number => x !== undefined);
  const ruleBreaks = trades.flatMap((t) => t.ruleBreaks);
  const sorted = [...trades].sort((a, b) => (b.r ?? b.grossUsd) - (a.r ?? a.grossUsd));

  const counts = new Map<string, number>();
  for (const b of ruleBreaks) counts.set(b, (counts.get(b) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const focusFor: Record<string, string> = {
    "Moved stop further away": "Never move a stop further away. It's the fastest way to turn small losses into big ones.",
    "No stop loss": "Every trade gets a stop before you click Buy. Use bracket orders.",
    "Risked more than 1%": "Size every trade from its stop so no single loss is more than 1% of the account.",
    "Held past the planned stop": "When price hits your stop, you're out. No second chances.",
    "Entered without a plan": "Write the setup, stop and target before every entry.",
  };
  let focus = top ? focusFor[top[0]] ?? top[0] : "";
  if (!focus) {
    const feeHeavy = trades.some((t) => t.feeLesson);
    focus = trades.length === 0
      ? "No trades today. Watching is practice too: note the setups you would have taken."
      : feeHeavy
        ? "Your process was clean. Next, cut costs: FX fees took a big bite. Try the USD account."
        : "Clean day. Keep the same process and look for your best setup only.";
  }

  return {
    session,
    trades,
    grossUsd,
    feesCad,
    netCad: grossUsd * rate - feesCad,
    wins,
    winRate: trades.length ? wins / trades.length : 0,
    avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : undefined,
    planFollowed: trades.filter((t) => t.ruleBreaks.length === 0).length,
    ruleBreaks,
    best: sorted[0],
    worst: sorted.length > 1 ? sorted[sorted.length - 1] : undefined,
    focus,
  };
}
