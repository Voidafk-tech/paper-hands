/**
 * Fees modelled on a Wealthsimple self-directed account (checked Dec 2026):
 * - $0 commission on US and Canadian listed stocks and ETFs.
 * - 1.5% FX fee when a CAD account trades US-listed stocks (charged on the way in and out).
 * - No per-trade FX fee when trading US stocks from a USD account.
 * - US pass-through regulatory fees on sells.
 *
 * The regulatory rates change every year; update them here.
 */

/** SEC Section 31 fee: $20.60 per $1M of sale proceeds (from 4 Apr 2026). */
export const SEC_FEE_PER_DOLLAR = 20.6 / 1_000_000;
/** FINRA Trading Activity Fee on sells, per share, capped per trade (approximate 2026 schedule). */
export const FINRA_TAF_PER_SHARE = 0.000195;
export const FINRA_TAF_MAX = 9.79;

const ceilCent = (x: number) => Math.ceil(x * 100 - 1e-9) / 100;

/** Regulatory fees in USD for a sale. Each fee rounds up to the next cent, as brokers do. */
export function regulatoryFeesUsd(proceedsUsd: number, shares: number): number {
  if (proceedsUsd <= 0 || shares <= 0) return 0;
  const sec = ceilCent(proceedsUsd * SEC_FEE_PER_DOLLAR);
  const taf = Math.min(FINRA_TAF_MAX, ceilCent(shares * FINRA_TAF_PER_SHARE));
  return Math.round((sec + taf) * 100) / 100;
}

/** CAD needed to buy `usd` of US stock from a CAD account, and the fee part of it. */
export function cadToBuyUsd(usd: number, fxRate: number, fxFeePct: number) {
  const base = usd * fxRate;
  const fee = base * fxFeePct;
  return { totalCad: base + fee, feeCad: fee };
}

/** CAD received when US sale proceeds are converted back into a CAD account. */
export function cadFromSellUsd(usd: number, fxRate: number, fxFeePct: number) {
  const base = usd * fxRate;
  const fee = base * fxFeePct;
  return { totalCad: base - fee, feeCad: fee };
}
