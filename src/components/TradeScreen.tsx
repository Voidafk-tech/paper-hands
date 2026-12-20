"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PaperEngine, PDT_MAX_DAY_TRADES } from "@/engine/engine";
import { TICKS_PER_BAR, partialBar } from "@/engine/market";
import { volumeAtPrice } from "@/engine/book";
import { aggregate, ema, macd, rsi, sma, vwap } from "@/lib/indicators";
import { money, nyTime, pct, price, signedMoney, tone } from "@/lib/format";
import { revealLabel, symbolFor } from "@/lib/scenarios";
import { useStore, type Speed } from "@/lib/store";
import { BottomPanels } from "./BottomPanels";
import { OrderLadder } from "./OrderLadder";
import { OrderTicket } from "./OrderTicket";
import { PriceChart, type ChartLine } from "./PriceChart";
import { ScenarioPicker } from "./ScenarioPicker";

const SPEEDS: Speed[] = [1, 5, 30, 120];

export function TradeScreen() {
  const s = useStore();
  const { loaded, ticks, cursor, playing, speed, status, theme } = s;

  // Pick up a replay that was in progress before a reload.
  useEffect(() => {
    if (s.active && !s.loaded && status === "idle") void s.resume();
  }, [s, status]);

  // The replay clock. 1x is real time: one 10-second tick every 10 seconds.
  useEffect(() => {
    if (!playing || status !== "ready") return;
    const id = setInterval(() => useStore.getState().advance(1), 10_000 / speed);
    return () => clearInterval(id);
  }, [playing, speed, status]);

  // Keyboard: space plays or pauses, right arrow steps one bar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(el.tagName)) return;
      const st = useStore.getState();
      if (e.key === " ") {
        e.preventDefault();
        st.setPlaying(!st.playing);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        st.advance(TICKS_PER_BAR - (st.cursor % TICKS_PER_BAR) || TICKS_PER_BAR);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const [style, setStyle] = useState<"candles" | "line">("candles");
  const [timeframe, setTimeframe] = useState(1);
  const [showVwap, setShowVwap] = useState(true);
  const [showEma, setShowEma] = useState(false);
  const [showVolume, setShowVolume] = useState(true);
  const [showSma, setShowSma] = useState(false);
  const [oscKind, setOscKind] = useState<"none" | "rsi" | "macd">("none");
  const priceSetter = useRef<(p: number) => void>(() => {});
  const registerPriceSetter = useCallback((fn: (p: number) => void) => {
    priceSetter.current = fn;
  }, []);

  const tick = ticks[cursor];
  const visibleBars = useMemo(() => {
    if (!loaded || !tick) return [];
    const done = loaded.bars.slice(0, tick.barIndex);
    const current = partialBar(loaded.bars[tick.barIndex], cursor % TICKS_PER_BAR);
    return aggregate([...done, current], timeframe);
  }, [loaded, tick, cursor, timeframe]);
  const oneMinute = useMemo(() => {
    if (!loaded || !tick) return [];
    return [...loaded.bars.slice(0, tick.barIndex), partialBar(loaded.bars[tick.barIndex], cursor % TICKS_PER_BAR)];
  }, [loaded, tick, cursor]);
  const vwapPts = useMemo(() => (showVwap ? aggregateLine(vwap(oneMinute), timeframe) : undefined), [oneMinute, showVwap, timeframe]);
  const emaPts = useMemo(() => (showEma ? ema(visibleBars, 9) : undefined), [visibleBars, showEma]);
  const smaPts = useMemo(() => (showSma ? sma(visibleBars, 20) : undefined), [visibleBars, showSma]);
  const osc = useMemo(
    () =>
      oscKind === "rsi"
        ? { kind: "rsi" as const, points: rsi(visibleBars, 14) }
        : oscKind === "macd"
          ? { kind: "macd" as const, points: macd(visibleBars) }
          : undefined,
    [visibleBars, oscKind],
  );
  const volAt = useMemo(() => volumeAtPrice(oneMinute), [oneMinute]);

  if (!loaded || status === "idle" || status === "error" || (status === "loading" && !loaded)) {
    return status === "loading" && s.active ? <p className="p-8 text-muted">Loading your replay…</p> : <ScenarioPicker />;
  }
  if (!tick) return null;

  const symbol = symbolFor(loaded.spec);
  const blind = loaded.spec.blind && status !== "ended";
  const displaySymbol = blind ? "Hidden stock" : loaded.spec.kind === "sim" ? "Simulated stock" : loaded.spec.symbol;
  const engine = new PaperEngine(s.engine);
  const dayOpen = loaded.bars[0].o;
  const ref = loaded.prevClose ?? dayOpen;
  const change = tick.price - ref;
  const lastVwap = vwapPts?.[vwapPts.length - 1]?.v ?? vwap(oneMinute).at(-1)?.v;
  const dayHigh = Math.max(...oneMinute.map((b) => b.h));
  const dayLow = Math.min(...oneMinute.map((b) => b.l));
  const sessionPnl = engine.sessionPnlCad();
  const trade = engine.openTrade(symbol);
  const pos = s.engine.positions[symbol];

  const lines: ChartLine[] = [];
  if (pos) lines.push({ price: pos.avgPrice, title: `Entry ${price(pos.avgPrice)}`, kind: "entry" });
  for (const o of engine.workingOrders(symbol)) {
    // A market order waiting for the next tick has no price to draw.
    const level = o.role === "take_profit" ? o.limitPrice : o.type === "stop" || o.type === "stop_limit" ? o.stopPrice : o.limitPrice;
    if (level === undefined) continue;
    if (o.role === "stop_loss" || (o.side === "sell" && o.type === "stop")) lines.push({ price: level, title: "Stop", kind: "stop" });
    else if (o.role === "take_profit") lines.push({ price: level, title: "Target", kind: "target" });
    else lines.push({ price: level, title: `${o.side === "buy" ? "Buy" : "Sell"} ${o.qty}`, kind: "order" });
  }
  if (trade?.initialStop && !lines.some((l) => l.kind === "stop")) lines.push({ price: trade.initialStop, title: "Planned stop", kind: "stop" });

  const coach = coachTip(tick.price, lastVwap, tick.ask - tick.bid, cursor, engine);
  const progress = (cursor + 1) / ticks.length;

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Replay bar */}
      <div className="flex flex-wrap items-center gap-3 px-5 py-2.5 border-b border-line bg-surface">
        <span className="text-[11px] uppercase tracking-widest font-semibold">Replay</span>
        <span className="text-sm text-muted">
          {loaded.title}
          {blind ? " · name and date revealed at the close" : ""}
        </span>
        <div className="flex-1" />
        <span className="num text-sm">{nyTime(tick.t, true)} ET</span>
        <div className="w-28 h-1 rounded-full bg-line overflow-hidden" aria-label={`${Math.round(progress * 100)}% of the session played`}>
          <div className="h-full bg-text" style={{ width: `${progress * 100}%` }} />
        </div>
        <button
          onClick={() => s.setPlaying(!playing)}
          disabled={status !== "ready"}
          aria-label={playing ? "Pause replay (space)" : "Play replay (space)"}
          className="size-10 rounded-full bg-btn text-btn-text flex items-center justify-center disabled:opacity-40"
        >
          {playing ? (
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <rect x="1.5" y="1" width="3" height="10" rx="1" fill="currentColor" />
              <rect x="7.5" y="1" width="3" height="10" rx="1" fill="currentColor" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2.5 1.2 L10.5 6 L2.5 10.8 Z" fill="currentColor" />
            </svg>
          )}
        </button>
        <button
          onClick={() => s.advance(TICKS_PER_BAR - (cursor % TICKS_PER_BAR) || TICKS_PER_BAR)}
          disabled={status !== "ready"}
          className="h-10 px-4 rounded-full border border-line text-sm disabled:opacity-40"
          aria-label="Step one minute (right arrow)"
        >
          +1 min
        </button>
        <div role="group" aria-label="Replay speed" className="flex gap-1">
          {SPEEDS.map((sp) => (
            <button
              key={sp}
              onClick={() => s.setSpeed(sp)}
              aria-pressed={speed === sp}
              className={`h-10 min-w-11 px-2 rounded-full text-sm ${speed === sp ? "bg-chip-active text-chip-active-text" : "bg-chip"}`}
            >
              {sp}x
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            if (status === "ready") s.endSession();
            else s.quitSession();
          }}
          className="h-10 px-4 rounded-full border border-line text-sm"
        >
          {status === "ready" ? "End day" : "New replay"}
        </button>
      </div>

      {status === "ended" && (
        <div className="flex flex-wrap items-center gap-4 px-5 py-4 border-b border-line bg-note">
          <div className="flex-1 min-w-64">
            <div className="font-serif text-xl">The day is over</div>
            <div className="text-sm text-muted">Revealed: {revealLabel(loaded.spec)}. Your recap is ready.</div>
            {loaded.debrief && <p className="text-sm mt-2 max-w-3xl leading-relaxed">{loaded.debrief}</p>}
            {loaded.lesson && (
              <Link href={`/lessons/${loaded.lesson}`} className="text-sm underline mt-1 inline-block">
                Read the lesson on this pattern
              </Link>
            )}
          </div>
          <Link href={`/recaps?session=${s.engine.session - 1}`} className="h-11 px-5 rounded-full bg-btn text-btn-text flex items-center font-medium">
            See today&apos;s recap
          </Link>
          <button onClick={s.quitSession} className="h-11 px-5 rounded-full border border-line">
            Start another day
          </button>
        </div>
      )}

      <div className="flex flex-wrap flex-1 min-h-0">
        {/* Left: briefing and account */}
        <aside className="order-last 2xl:order-first w-full 2xl:w-72 border-t 2xl:border-t-0 2xl:border-r border-line p-5 grid sm:grid-cols-2 2xl:flex 2xl:flex-col gap-5 text-sm">
          <section>
            <h2 className="font-serif text-xl mb-2">Briefing</h2>
            <p className="text-muted leading-relaxed">{loaded.briefing}</p>
            <div className="text-[11px] uppercase tracking-widest text-muted mt-4 mb-1">Goal</div>
            <p className="leading-relaxed">{loaded.goal}</p>
          </section>
          <section className="border-t border-line pt-4 flex flex-col gap-2 num">
            <h2 className="font-serif text-xl mb-1">Today</h2>
            <Stat k="P&L incl. fees" v={signedMoney(sessionPnl, "CAD")} cls={tone(sessionPnl)} />
            <Stat k="Trades" v={`${engine.tradesOpenedThisSession()}${s.engine.settings.maxTradesPerDay ? ` of ${s.engine.settings.maxTradesPerDay}` : ""}`} />
            {s.engine.settings.pdtEnabled && (
              <Stat k="Day trades (5 days)" v={`${engine.dayTradesInWindow()} of ${PDT_MAX_DAY_TRADES}`} cls={engine.dayTradesInWindow() >= PDT_MAX_DAY_TRADES ? "text-down" : ""} />
            )}
            <Stat k="Buying power" v={money(engine.buyingPowerUsd(), "USD")} />
          </section>
          {(s.engine.lockedReason || s.engine.pdtFlagged) && (
            <p className="bg-down-soft rounded-xl px-3 py-2.5 leading-snug">{s.engine.lockedReason ?? "Pattern day trader restriction: new buys are blocked."}</p>
          )}
          <section className="bg-note rounded-2xl p-4">
            <div className="text-[11px] uppercase tracking-widest text-muted mb-1.5">Coach</div>
            <p className="leading-relaxed">{coach}</p>
          </section>
        </aside>

        {/* Centre: quote, chart, positions */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-3 px-5 pt-4 pb-3">
            <div>
              <div className="text-sm text-muted">{displaySymbol} · USD</div>
              <div className="num font-serif text-5xl leading-none mt-1">{price(tick.price)}</div>
              <div className={`num text-sm mt-1.5 ${tone(change)}`}>
                {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(2)} ({pct(change / ref)}) {loaded.prevClose ? "today" : "since the open"}
              </div>
            </div>
            <dl className="num grid grid-cols-3 sm:grid-cols-6 gap-x-6 gap-y-1 text-sm">
              <Quote k="Bid" v={price(tick.bid)} />
              <Quote k="Ask" v={price(tick.ask)} />
              <Quote k="Spread" v={(tick.ask - tick.bid).toFixed(2)} />
              <Quote k="High" v={price(dayHigh)} />
              <Quote k="Low" v={price(dayLow)} />
              <Quote k="VWAP" v={price(lastVwap)} />
            </dl>
          </div>
          <div className="flex flex-wrap gap-1.5 px-5 pb-2">
            {[1, 5, 15].map((tf) => (
              <Chip key={tf} on={timeframe === tf} onClick={() => setTimeframe(tf)}>
                {tf}m
              </Chip>
            ))}
            <span className="w-3" />
            <Chip on={style === "candles"} onClick={() => setStyle("candles")}>
              Candles
            </Chip>
            <Chip on={style === "line"} onClick={() => setStyle("line")}>
              Line
            </Chip>
            <span className="w-3" />
            <Chip on={showVwap} onClick={() => setShowVwap(!showVwap)}>
              VWAP
            </Chip>
            <Chip on={showEma} onClick={() => setShowEma(!showEma)}>
              EMA 9
            </Chip>
            <Chip on={showSma} onClick={() => setShowSma(!showSma)}>
              SMA 20
            </Chip>
            <Chip on={showVolume} onClick={() => setShowVolume(!showVolume)}>
              Volume
            </Chip>
            <span className="w-3" />
            <Chip on={oscKind === "rsi"} onClick={() => setOscKind(oscKind === "rsi" ? "none" : "rsi")}>
              RSI
            </Chip>
            <Chip on={oscKind === "macd"} onClick={() => setOscKind(oscKind === "macd" ? "none" : "macd")}>
              MACD
            </Chip>
          </div>
          <div className="flex flex-col md:flex-row border-t border-line">
          <div className="h-[480px] px-2 flex-1 min-w-0">
            <PriceChart
              bars={visibleBars}
              vwap={vwapPts}
              ema={emaPts}
              sma={smaPts}
              osc={osc}
              style={style}
              showVolume={showVolume}
              lines={lines}
              theme={theme}
              onPriceClick={(p) => priceSetter.current(p)}
            />
          </div>
          <div className="md:w-[320px] h-[480px] border-t md:border-t-0 md:border-l border-line">
            <OrderLadder
              tick={tick}
              volumeAt={volAt}
              orders={engine.workingOrders(symbol)}
              avgPrice={pos?.avgPrice}
              onPriceClick={(p) => priceSetter.current(p)}
            />
          </div>
          </div>
          <BottomPanels symbol={symbol} displaySymbol={displaySymbol} tick={tick} />
        </div>

        {/* Right: order ticket */}
        <aside className="w-full lg:w-[340px] border-t lg:border-t-0 lg:border-l border-line p-5">
          {status === "ended" ? (
            <p className="text-muted text-sm">The market is closed for this replay.</p>
          ) : (
            <OrderTicket symbol={symbol} tick={tick} registerPriceSetter={registerPriceSetter} />
          )}
        </aside>
      </div>
    </div>
  );
}

function aggregateLine(points: { t: number; v: number }[], minutes: number) {
  if (minutes <= 1) return points;
  const size = minutes * 60_000;
  const out: { t: number; v: number }[] = [];
  for (const p of points) {
    const start = Math.floor(p.t / size) * size;
    const last = out[out.length - 1];
    if (last && last.t === start) last.v = p.v;
    else out.push({ t: start, v: p.v });
  }
  return out;
}

function coachTip(last: number, vw: number | undefined, spread: number, cursor: number, engine: PaperEngine): string {
  const minutes = Math.floor(cursor / TICKS_PER_BAR);
  if (engine.state.lockedReason) return "You're done for today. Use the rest of the replay to watch and take notes. That's practice too.";
  if (minutes < 5) return "The first minutes are the wildest: wide swings and spreads. Many traders wait for the opening range (first 5 to 15 minutes) to form before acting.";
  if (spread / last > 0.002) return `The spread is ${spread.toFixed(2)}, which is wide for this price. Market orders will cost you more here.`;
  if (vw) {
    const d = (last - vw) / vw;
    if (d > 0.015) return `Price is ${(d * 100).toFixed(1)}% above VWAP. Buying here means chasing: your stop would be far away. Pullbacks toward VWAP often give better entries.`;
    if (d < -0.015) return `Price is ${(Math.abs(d) * 100).toFixed(1)}% below VWAP. Sellers are in control today. Buying here is a bet on a reversal, which needs proof first.`;
    return "Price is near VWAP, the average price paid today. Watch whether it holds above or gets rejected; that's where a lot of intraday decisions happen.";
  }
  return "Wait for a setup you can name, then write the stop before you enter.";
}

function Stat({ k, v, cls = "" }: { k: string; v: string; cls?: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted">{k}</span>
      <span className={cls}>{v}</span>
    </div>
  );
}

function Quote({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`h-8 px-3 rounded-full text-sm ${on ? "bg-chip-active text-chip-active-text" : "bg-chip text-text"}`}
    >
      {children}
    </button>
  );
}
