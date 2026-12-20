import type { Bar } from "@/engine/types";

/**
 * Simulated practice days. Each one drills a single pattern that day traders
 * see again and again. They follow real intraday habits: heavy volume at the
 * open and close, a quiet lunch, volatility that clusters, and volume that
 * rises when price moves. Waypoints are jittered by the seed, so no two runs
 * of the same scenario look the same. They are always labelled as simulated.
 */

export type ScenarioCategory = "Opening" | "Trend" | "Reversal" | "Range" | "News and volatility";
export type ScenarioLevel = "Beginner" | "Intermediate" | "Advanced";

export interface ScenarioDef {
  name: string;
  category: ScenarioCategory;
  level: ScenarioLevel;
  /** What a trader would know before the open. */
  briefing: string;
  /** What to practise. */
  goal: string;
  /** Shown at the close: what the day was and what a good trade looked like. */
  debrief: string;
  /** Lesson that teaches the pattern. */
  lesson: string;
  /** Open versus yesterday's close, in percent. */
  gapPct: number;
  /** [minute after the open, % from the open] that price passes near. */
  path: [number, number][];
  /** Noise size relative to normal (1). */
  noise?: number;
  /** Price range for the stock, in dollars. */
  priceRange?: [number, number];
  /** Volume bursts: [from minute, to minute, multiplier]. */
  bursts?: [number, number, number][];
  /** A trading pause: no trades for `minutes`, then it reopens `reopenPct` away. */
  halt?: { at: number; minutes: number; reopenPct: number };
}

export const SCENARIOS = {
  gap_and_go: {
    name: "Gap and go",
    category: "Opening",
    level: "Beginner",
    briefing: "Up 6% before the open on a strong earnings beat, with heavy pre-market volume. Yesterday's high is well below.",
    goal: "Let the first 5 minutes print. Buy the first pullback that holds above VWAP, stop under the pullback low.",
    debrief: "Strong gaps with a real catalyst often keep going. The best entry was the first higher low after the opening push, not the first green candle. Chasing the open meant a wide stop and a shakeout.",
    lesson: "gaps",
    gapPct: 6,
    path: [[0, 0], [4, 1.6], [10, 3], [18, 2.1], [32, 3.6], [80, 4.8], [200, 4.4], [390, 5.6]],
    bursts: [[0, 15, 1.6]],
  },
  gap_and_fade: {
    name: "Gap and fade",
    category: "Opening",
    level: "Intermediate",
    briefing: "A big gap up on a vague headline with no earnings. Early buyers may be trapped if the gap can't hold.",
    goal: "Don't chase the open. Wait for proof: a higher low above VWAP, or stand aside.",
    debrief: "Weak-catalyst gaps often fade as early buyers sell. Once price lost VWAP and couldn't get back above it, long trades kept failing. The winning move for a long-only account was patience: no trade, or a small one only after a clear base.",
    lesson: "gaps",
    gapPct: 7,
    path: [[0, 0], [7, 1.3], [28, -2], [70, -3.4], [130, -5], [260, -5.4], [390, -6]],
  },
  opening_range_breakout: {
    name: "Opening range breakout",
    category: "Opening",
    level: "Beginner",
    briefing: "A small gap up. Volume is normal. The first 15 minutes will set a range that the rest of the morning reacts to.",
    goal: "Mark the high and low of the first 15 minutes. Buy a break above the high on rising volume, stop back inside the range.",
    debrief: "The 15-minute range held, then broke higher on a volume burst. Entries just above the range high with a stop at the range midpoint gave the best reward to risk.",
    lesson: "levels",
    gapPct: 1,
    path: [[0, 0], [4, 0.6], [9, -0.4], [14, 0.4], [16, 0.1], [24, 1.5], [60, 2.4], [180, 2.1], [390, 3]],
    bursts: [[17, 28, 2]],
  },
  failed_breakout: {
    name: "Failed breakout",
    category: "Opening",
    level: "Intermediate",
    briefing: "Flat open, no news. The opening range is tight, and lots of traders have alerts just above it.",
    goal: "If you take the breakout, keep the stop tight. If price falls back inside the range, get out, don't hope.",
    debrief: "This was a bull trap. Price poked above the range, pulled in buyers, then fell back inside and dropped through the low. The lesson: a breakout that can't hold above the level within a few minutes is a signal to exit.",
    lesson: "psychology",
    gapPct: 0.4,
    path: [[0, 0], [5, 0.6], [10, -0.4], [15, 0.35], [21, 1], [27, 0.1], [45, -1], [90, -1.7], [390, -2.2]],
    bursts: [[18, 24, 1.8]],
  },
  red_to_green: {
    name: "Red to green",
    category: "Opening",
    level: "Intermediate",
    briefing: "Down 4% before the open on a sector-wide sell-off. The company itself has no bad news.",
    goal: "Watch yesterday's close. A move back above it (red to green) often brings in buyers. Buy the reclaim, stop below VWAP.",
    debrief: "Sellers ran out early, price built a base, then crossed yesterday's close. That level flipped from resistance to support. The cleanest entry was the first pullback that held above yesterday's close.",
    lesson: "gaps",
    gapPct: -4,
    path: [[0, 0], [10, -1.4], [25, -1.8], [50, 0.6], [80, 2.8], [110, 4.4], [200, 4.1], [390, 5]],
  },
  gap_fill: {
    name: "Gap fill",
    category: "Opening",
    level: "Beginner",
    briefing: "Down 3% on a broker downgrade. Yesterday's close is the obvious magnet above.",
    goal: "Trade toward yesterday's close as a target. Take profit into it rather than hoping for more.",
    debrief: "Downgrade gaps often fill as the news is digested. Yesterday's close acted as the target and price stalled right there. Taking profit at the level beat holding for more.",
    lesson: "gaps",
    gapPct: -3,
    path: [[0, 0], [20, 0.8], [45, 1.6], [90, 3], [120, 3.1], [240, 2.6], [390, 2.8]],
  },
  trend_up: {
    name: "Trend day",
    category: "Trend",
    level: "Beginner",
    briefing: "The stock gapped up on strong earnings and buyers keep showing up. Volume is well above normal.",
    goal: "Buy a pullback to VWAP that holds. Keep your stop below the pullback low.",
    debrief: "On trend days the first pullback to VWAP is often the best entry of the day, and the trend keeps making higher highs and higher lows. The mistake to avoid is selling the whole position too early.",
    lesson: "vwap",
    gapPct: 5,
    path: [[0, 0], [20, 2], [55, 1.1], [120, 2.8], [200, 3.6], [300, 4.4], [390, 5.2]],
  },
  vwap_pullbacks: {
    name: "VWAP pullbacks",
    category: "Trend",
    level: "Beginner",
    briefing: "Steady buying since the open. The stock keeps dipping toward the day's average price and bouncing.",
    goal: "Buy only near VWAP, never in the middle of a run. Stop just under VWAP.",
    debrief: "Each dip to VWAP found buyers. Entries near VWAP had a small, clear risk. Entries in the middle of each push had a bigger stop and often got shaken out on the next dip.",
    lesson: "vwap",
    gapPct: 1.5,
    path: [[0, 0], [30, 2], [60, 1.1], [100, 2.9], [140, 2.1], [200, 3.7], [250, 3], [320, 4.4], [390, 4.8]],
  },
  bull_flag: {
    name: "Bull flag",
    category: "Trend",
    level: "Intermediate",
    briefing: "A sharp move up at the open on news, then it slows down. Volume is drying up.",
    goal: "Wait for the tight pullback (the flag) on low volume. Buy the break of the flag's high, stop under the flag.",
    debrief: "The strong first push was the pole, the slow drift down on light volume was the flag, and the break of the flag high came with a volume burst. The flag low gave a tight stop.",
    lesson: "trend",
    gapPct: 3,
    path: [[0, 0], [14, 3.6], [26, 3.1], [42, 2.8], [52, 3], [64, 5.8], [100, 6.6], [390, 6.9]],
    bursts: [[0, 14, 1.6], [52, 64, 2.2]],
  },
  power_hour: {
    name: "Power hour breakout",
    category: "Trend",
    level: "Intermediate",
    briefing: "Quiet all day inside a range. Big funds often do their buying in the last hour.",
    goal: "Ignore the midday chop. Buy a break of the day's high after 3 PM on volume, and be out by the close.",
    debrief: "The middle of the day went nowhere. The break of the day's high after 3 PM came with the biggest volume since the open. Trades before that were mostly noise.",
    lesson: "trend",
    gapPct: 0.3,
    path: [[0, 0], [40, 1], [90, 0.2], [150, 0.8], [220, 0.3], [300, 0.7], [330, 1.1], [360, 2.2], [390, 2.9]],
    bursts: [[328, 390, 1.8]],
  },
  sell_off: {
    name: "Trend down",
    category: "Trend",
    level: "Beginner",
    briefing: "Market-wide sell-off after a hot inflation report. This stock is weak and keeps making lower highs.",
    goal: "You can't short here. Practise standing aside, or only a small bounce trade with a tight stop.",
    debrief: "Every bounce was sold. Lower highs and lower lows, with price under VWAP all day, is a downtrend. The best long trade was no trade. Knowing when not to trade is a skill.",
    lesson: "trend",
    gapPct: -1.2,
    path: [[0, 0], [30, -1.6], [55, -0.9], [110, -2.6], [150, -2], [240, -4], [290, -3.4], [390, -5.6]],
  },
  v_bottom: {
    name: "Morning flush and V reversal",
    category: "Reversal",
    level: "Advanced",
    briefing: "The stock dumps hard in the first 20 minutes on no news. Volume is huge.",
    goal: "Don't catch the falling knife. Wait for a higher low and a reclaim of VWAP before buying.",
    debrief: "The flush ended in a climax: a huge-volume candle with a long lower wick. The safe entry was after the first higher low and the move back above VWAP, not during the drop.",
    lesson: "reversals",
    gapPct: 0.5,
    path: [[0, 0], [18, -3.8], [24, -4.4], [32, -3.4], [38, -3.8], [70, -1], [150, 0.8], [390, 1.6]],
    bursts: [[10, 26, 2.2]],
  },
  double_bottom: {
    name: "Double bottom",
    category: "Reversal",
    level: "Intermediate",
    briefing: "Down early, then a bounce. Price is heading back to test the morning low.",
    goal: "Watch whether the second test of the low holds. Buy the higher low, stop under the morning low.",
    debrief: "Sellers couldn't push below the morning low a second time, so buyers took over. The break above the bounce high in between confirmed the pattern.",
    lesson: "reversals",
    gapPct: -0.5,
    path: [[0, 0], [30, -2.5], [60, -1.1], [95, -2.4], [130, -0.6], [170, 0.4], [390, 1.4]],
  },
  dead_cat_bounce: {
    name: "Dead cat bounce",
    category: "Reversal",
    level: "Advanced",
    briefing: "Down 9% after the company cut its guidance. After an early drop, the stock bounces sharply.",
    goal: "A bounce inside a downtrend is not a reversal. If you buy it, take profits quickly and keep a tight stop.",
    debrief: "The bounce stalled at VWAP and sellers came back in, taking out the morning low. Bad-news gaps often bounce, then keep falling. Bounce traders who held for more gave it all back.",
    lesson: "reversals",
    gapPct: -9,
    path: [[0, 0], [20, -3], [48, 0.2], [60, -0.4], [110, -4], [200, -5.6], [390, -7]],
    bursts: [[0, 20, 1.5]],
    noise: 1.3,
  },
  blow_off_top: {
    name: "Blow-off top",
    category: "Reversal",
    level: "Advanced",
    briefing: "A hot story stock that is already up a lot this week. It's going vertical again this morning.",
    goal: "Don't buy the vertical part. If you're in, raise your stop as it climbs, and sell into strength.",
    debrief: "The move went parabolic, with each candle bigger than the last, then reversed hard on the highest volume of the day. Buying late in a vertical move gives the worst reward to risk.",
    lesson: "reversals",
    gapPct: 2,
    path: [[0, 0], [50, 2.8], [80, 6], [95, 9.6], [102, 10.4], [112, 6.4], [160, 4.8], [390, 3.2]],
    bursts: [[78, 115, 2.5]],
    noise: 1.3,
  },
  range: {
    name: "Choppy range",
    category: "Range",
    level: "Beginner",
    briefing: "No news. The stock is drifting with the market. Most days look like this.",
    goal: "Practise patience. Only trade clean breaks of the morning range, or not at all.",
    debrief: "There was no trend to ride. Breakouts kept failing and price kept coming back to the middle. The traders who did best made one or two small trades, or none.",
    lesson: "psychology",
    gapPct: 0.4,
    path: [[0, 0], [25, 0.7], [55, -0.4], [90, 0.6], [130, -0.3], [180, 0.5], [240, -0.4], [300, 0.5], [350, -0.2], [390, 0.2]],
  },
  lunch_chop: {
    name: "Lunchtime chop",
    category: "Range",
    level: "Beginner",
    briefing: "A clean move up in the morning. Then the market goes quiet for lunch.",
    goal: "Trade the morning, then stop between about 11:30 and 2. Notice how many fake signals the quiet hours give.",
    debrief: "Most of the day's move came in the first hour and the last hour. Between late morning and early afternoon, volume dried up and breakouts went nowhere. Many traders give back their morning gains at lunch.",
    lesson: "psychology",
    gapPct: 1,
    path: [[0, 0], [45, 2.6], [120, 2.3], [150, 2.6], [180, 2.2], [210, 2.6], [270, 2.4], [330, 3.1], [390, 3.6]],
  },
  news_spike: {
    name: "News spike",
    category: "News and volatility",
    level: "Intermediate",
    briefing: "Quiet morning, then a headline hits mid-session and the stock moves fast.",
    goal: "Use stops and size small. Fast markets slip stops and widen spreads.",
    debrief: "The headline sent the stock up fast, then about half the move faded. Fills during the spike were worse than the price on screen. Small size and limit orders protected you.",
    lesson: "news",
    gapPct: 0.4,
    path: [[0, 0], [60, 0.4], [150, -0.2], [152, 0.5], [160, 5.4], [175, 4.6], [230, 3], [390, 3.2]],
    bursts: [[150, 175, 3]],
  },
  halt: {
    name: "Volatility halt",
    category: "News and volatility",
    level: "Advanced",
    briefing: "A small biotech waiting on trial results. If they come out during the session, expect a trading halt.",
    goal: "Learn what a halt does to your orders. Size so a gap through your stop can't hurt you badly.",
    debrief: "The stock moved too far too fast and was paused for 5 minutes under the limit up, limit down rules. It reopened far away from the last price, so stops filled well past their level. Halts are why position size matters more than stop placement.",
    lesson: "news",
    gapPct: 0.8,
    path: [[0, 0], [80, 0.8], [150, 0], [158, 9.5], [200, 14.5], [260, 12], [390, 12.5]],
    halt: { at: 158, minutes: 5, reopenPct: 13.5 },
    bursts: [[152, 200, 3]],
    priceRange: [4, 12],
    noise: 1.4,
  },
  earnings_gap_down: {
    name: "Earnings gap down",
    category: "News and volatility",
    level: "Advanced",
    briefing: "Down 12% after earnings missed. Spreads are wide and the first minutes will be wild.",
    goal: "Watch the first 15 minutes without trading. Then only trade a clear reclaim of VWAP, small.",
    debrief: "The first minutes swung wildly in both directions. Anyone trading the open was paying wide spreads and getting stopped out by noise. The calmer trade came later, once a range formed.",
    lesson: "news",
    gapPct: -12,
    path: [[0, 0], [5, 3.2], [11, -2.4], [18, 1.4], [40, 0.2], [90, 2.4], [200, 1.4], [390, 0.8]],
    bursts: [[0, 20, 1.8]],
    noise: 1.6,
  },
  low_float_squeeze: {
    name: "Low-float squeeze",
    category: "News and volatility",
    level: "Advanced",
    briefing: "A $4 stock with very few shares available is up 40% before the open on a press release. Social media is excited.",
    goal: "This is the most dangerous kind of day. Size tiny, use limit orders only, and expect huge swings.",
    debrief: "Low-float stocks can move 20% in minutes in both directions. The early spike was followed by a deep pullback, a second spike, then a long fade. Big size here can wipe out weeks of gains.",
    lesson: "news",
    gapPct: 40,
    path: [[0, 0], [8, 14], [18, 3], [32, 22], [45, 9], [120, 4], [250, -3], [390, -5]],
    bursts: [[0, 50, 2.5]],
    priceRange: [2.5, 5],
    noise: 2.6,
  },
} satisfies Record<string, ScenarioDef>;

export type DayArchetype = keyof typeof SCENARIOS;
export const SCENARIO_IDS = Object.keys(SCENARIOS) as DayArchetype[];
export const ARCHETYPES: Record<DayArchetype, ScenarioDef> = SCENARIOS;
export const CATEGORIES: ScenarioCategory[] = ["Opening", "Trend", "Reversal", "Range", "News and volatility"];

export function isArchetype(x: string): x is DayArchetype {
  return x in SCENARIOS;
}

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function gauss(r: () => number) {
  const u = Math.max(1e-9, r());
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const round2 = (x: number) => Math.round(x * 100) / 100;

/** Start of the regular session (9:30 ET) for a YYYY-MM-DD date, in epoch ms. */
export function sessionOpenUtc(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  // Find the UTC hour that is 9:30 in New York on that date (handles daylight time).
  for (const h of [13, 14]) {
    const t = Date.UTC(y, m - 1, d, h, 30);
    const ny = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", hour12: false }).format(new Date(t));
    if (Number(ny) === 9) return t;
  }
  return Date.UTC(y, m - 1, d, 14, 30);
}

/** Smooth interpolation through the waypoints, in % from the open. */
function targetAt(path: [number, number][], minute: number): number {
  for (let i = 1; i < path.length; i++) {
    const [m1, p1] = path[i];
    const [m0, p0] = path[i - 1];
    if (minute <= m1) {
      const x = m1 === m0 ? 1 : (minute - m0) / (m1 - m0);
      const s = x * x * (3 - 2 * x);
      return p0 + (p1 - p0) * s;
    }
  }
  return path[path.length - 1][1];
}

export interface SimulatedDay {
  bars: Bar[];
  prevClose: number;
}

export function simulateScenario(id: DayArchetype, seed: number, date = "2026-03-10"): SimulatedDay {
  const def: ScenarioDef = SCENARIOS[id];
  const r = rng(seed);
  const openT = sessionOpenUtc(date);
  const [lo, hi] = def.priceRange ?? [15, 120];
  const prevClose = round2(lo + r() * (hi - lo));
  const open = prevClose * (1 + (def.gapPct * (0.85 + r() * 0.3)) / 100);

  // Jitter the waypoints so each run is different but keeps the pattern.
  const scale = 0.85 + r() * 0.3;
  const path = def.path.map(([m, p], i): [number, number] => [
    i === 0 || i === def.path.length - 1 ? m : Math.max(1, m + Math.round((r() - 0.5) * Math.min(6, m * 0.1))),
    p * scale,
  ]);
  for (let i = 1; i < path.length; i++) if (path[i][0] <= path[i - 1][0]) path[i][0] = path[i - 1][0] + 1;

  const noiseMult = def.noise ?? 1;
  const avgVol = (20_000 + r() * 60_000) * (prevClose < 10 ? 6 : 1);
  const bars: Bar[] = [];
  let price = open;
  let wander = 0; // mean-reverting noise around the path, in % points
  let vol = 0.1;
  let skip = 0;
  let reopenAt = -1;

  for (let i = 0; i < 390; i++) {
    if (def.halt && i === def.halt.at) {
      skip = def.halt.minutes;
      reopenAt = i + def.halt.minutes;
    }
    if (skip > 0) {
      skip--;
      continue;
    }
    const timeVol = i < 30 ? 1.8 : i > 360 ? 1.3 : i > 120 && i < 240 ? 0.65 : 1;
    vol = 0.9 * vol + 0.1 * 0.1 * (0.6 + r() * 0.8);
    wander = 0.9 * wander + gauss(r) * vol * timeVol * noiseMult;
    const target = i === reopenAt && def.halt ? def.halt.reopenPct * scale : targetAt(path, i + 1);
    const next = open * (1 + (target + wander) / 100);

    const o = round2(i === reopenAt && def.halt ? open * (1 + (def.halt.reopenPct * scale) / 100) : price);
    const c = round2(Math.max(0.05, next));
    const wick = Math.abs(gauss(r)) * vol * timeVol * noiseMult * 0.006 * o;
    const h = round2(Math.max(o, c) + wick * r());
    const l = round2(Math.max(0.01, Math.min(o, c) - wick * r()));
    const ret = Math.abs(c - o) / o;
    const uShape = i < 30 ? 3.2 - i * 0.07 : i > 360 ? 1.4 + (i - 360) * 0.05 : i > 120 && i < 240 ? 0.6 : 0.85;
    const burst = def.bursts?.reduce((m, [a, b, k]) => (i >= a && i < b ? Math.max(m, k) : m), 1) ?? 1;
    const reopen = i === reopenAt ? 4 : 1;
    const v = Math.round(avgVol * uShape * burst * reopen * (0.6 + r() * 0.8) * (1 + ret * 150));
    bars.push({ t: openT + i * 60_000, o, h, l, c, v });
    price = c;
  }
  return { bars, prevClose };
}

/** Kept for older callers: just the bars. */
export function simulateDay(archetype: DayArchetype, seed: number, date?: string): Bar[] {
  return simulateScenario(archetype, seed, date).bars;
}
