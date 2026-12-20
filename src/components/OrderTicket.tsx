"use client";

import { useEffect, useMemo, useState } from "react";
import { PaperEngine } from "@/engine/engine";
import type { OrderRequest, Side, Tick } from "@/engine/types";
import { money, price as fmtPrice } from "@/lib/format";
import { useStore } from "@/lib/store";

type TicketType = "market" | "limit" | "stop" | "stop_limit" | "bracket";
type PriceField = "limit" | "stop" | "stopLoss" | "takeProfit";

const TYPES: { id: TicketType; label: string }[] = [
  { id: "market", label: "Market" },
  { id: "limit", label: "Limit" },
  { id: "stop", label: "Stop" },
  { id: "stop_limit", label: "Stop limit" },
  { id: "bracket", label: "Bracket" },
];

const SETUPS = ["Opening range breakout", "VWAP pullback", "Bull flag", "Gap and go", "Support bounce", "Reversal", "Other"];

const HELP: Record<TicketType, string> = {
  market: "Fills right away at the ask (buy) or bid (sell). Fast, but you don't control the price.",
  limit: "Fills only at your price or better. It may never fill.",
  stop: "Waits until price reaches your stop, then becomes a market order. Often used to get out.",
  stop_limit: "Waits for your stop, then becomes a limit order. Won't slip past your limit, but may not fill.",
  bracket: "Your entry plus a stop loss and take profit. When one exits, the other is cancelled.",
};

interface Props {
  symbol: string;
  tick: Tick;
  registerPriceSetter: (fn: (p: number) => void) => void;
}

export function OrderTicket({ symbol, tick, registerPriceSetter }: Props) {
  const engineState = useStore((s) => s.engine);
  const withEngine = useStore((s) => s.withEngine);
  const [side, setSide] = useState<Side>("buy");
  const [type, setType] = useState<TicketType>("bracket");
  const [bracketEntry, setBracketEntry] = useState<"market" | "limit">("limit");
  const [qty, setQty] = useState("100");
  const [limit, setLimit] = useState("");
  const [stop, setStop] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [setup, setSetup] = useState(SETUPS[0]);
  const [thesis, setThesis] = useState("");
  const [focus, setFocus] = useState<PriceField>("limit");
  const [step, setStep] = useState<"edit" | "review">("edit");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const engine = useMemo(() => new PaperEngine(engineState), [engineState]);
  const position = engineState.positions[symbol];
  const settings = engineState.settings;

  // Clicking the chart fills whichever price box was used last.
  useEffect(() => {
    registerPriceSetter((p) => {
      const v = p.toFixed(2);
      setTouched((t) => ({ ...t, [focus]: true }));
      if (focus === "limit") setLimit(v);
      else if (focus === "stop") setStop(v);
      else if (focus === "stopLoss") setStopLoss(v);
      else setTakeProfit(v);
    });
  }, [focus, registerPriceSetter]);

  // Price boxes follow the market until you type in them, so defaults are never stale.
  const [touched, setTouched] = useState<Record<PriceField, boolean>>({ limit: false, stop: false, stopLoss: false, takeProfit: false });
  useEffect(() => {
    if (!touched.limit) setLimit((side === "buy" ? tick.bid : tick.ask).toFixed(2));
    if (!touched.stop) setStop((side === "buy" ? tick.price * 1.005 : tick.price * 0.99).toFixed(2));
    if (!touched.stopLoss) setStopLoss((tick.price * 0.99).toFixed(2));
    if (!touched.takeProfit) setTakeProfit((tick.price * 1.02).toFixed(2));
  }, [tick.price, tick.bid, tick.ask, side, touched]);
  useEffect(() => {
    setTouched({ limit: false, stop: false, stopLoss: false, takeProfit: false });
  }, [symbol]);

  const isBracket = type === "bracket" && side === "buy";
  const effectiveType = type === "bracket" ? (side === "buy" ? bracketEntry : "limit") : type;
  const n = (s: string) => (s.trim() === "" ? undefined : Number(s));

  const req: OrderRequest = {
    symbol,
    side,
    type: effectiveType,
    qty: Math.floor(Number(qty) || 0),
    limitPrice: effectiveType === "limit" || effectiveType === "stop_limit" ? n(limit) : undefined,
    stopPrice: effectiveType === "stop" || effectiveType === "stop_limit" ? n(stop) : undefined,
    bracket: isBracket && n(stopLoss) && n(takeProfit) ? { stopLoss: n(stopLoss)!, takeProfit: n(takeProfit)! } : undefined,
    plan: side === "buy" ? { setup, thesis: thesis || undefined, stop: n(stopLoss), target: n(takeProfit) } : undefined,
  };
  const preview = engine.preview(req, tick);

  const [sizeNote, setSizeNote] = useState("");
  const sizeForRisk = () => {
    const entry = preview.estPriceUsd;
    const sl = n(stopLoss);
    if (!sl || sl >= entry) {
      setSizeNote("Set a stop loss below your entry first.");
      return;
    }
    const riskUsd = (0.01 * engine.equityCad()) / settings.fxRate;
    const byRisk = Math.floor(riskUsd / (entry - sl));
    // Never suggest more than buying power or the position-size guardrail allows.
    const feeFactor = settings.useUsdAccount ? 1 : 1 + settings.fxFeePct;
    const byCash = Math.floor(engine.buyingPowerUsd() / (entry * feeFactor));
    const byLimit = settings.maxPositionPct
      ? Math.floor((settings.maxPositionPct * engine.equityCad()) / settings.fxRate / entry) - (position?.qty ?? 0)
      : Infinity;
    const q = Math.max(1, Math.min(byRisk, byCash, byLimit));
    setQty(String(q));
    setSizeNote(
      q < byRisk
        ? `1% risk would be ${byRisk} shares, but your ${q === byCash ? "buying power" : "position-size limit"} caps it at ${q}. A tighter stop lets you trade more shares for the same risk.`
        : `${q} shares risks about 1% of the account if your stop is hit.`,
    );
  };

  const place = () => {
    let placed: { ok: boolean; text: string } = { ok: false, text: "" };
    withEngine((e, t) => {
      const o = e.placeOrder(req, t);
      placed =
        o.status === "rejected"
          ? { ok: false, text: o.rejectReason ?? "Rejected." }
          : { ok: true, text: "Order sent. It can fill from the next tick. Fills and their explanations show under Fills." };
    });
    setResult(placed);
    setStep("edit");
    setTouched({ limit: false, stop: false, stopLoss: false, takeProfit: false });
  };

  const priceInput = (label: string, value: string, set: (v: string) => void, field: PriceField) => (
    <label className="flex flex-col gap-1.5 text-xs text-muted">
      {label}
      <input
        type="number"
        step="0.01"
        inputMode="decimal"
        value={value}
        onFocus={() => setFocus(field)}
        onChange={(e) => {
          setTouched((t) => ({ ...t, [field]: true }));
          set(e.target.value);
        }}
        className={`num h-11 rounded-xl border bg-transparent px-3 text-base text-text ${focus === field ? "border-text" : "border-line"}`}
      />
    </label>
  );

  if (step === "review") {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="font-serif text-2xl">
          {side === "buy" ? "Buy" : "Sell"} {req.qty} shares
        </h2>
        <dl className="num text-sm flex flex-col gap-2">
          <Row k="Order" v={`${TYPES.find((t) => t.id === type)?.label}${type === "bracket" ? ` (${bracketEntry} entry)` : ""}`} />
          <Row k="Estimated price" v={`US$${fmtPrice(preview.estPriceUsd)}`} />
          <Row k="Estimated value" v={money(preview.estValueUsd, "USD")} />
          {req.bracket && <Row k="Stop loss / take profit" v={`${fmtPrice(req.bracket.stopLoss)} / ${fmtPrice(req.bracket.takeProfit)}`} />}
          <Row k="FX fee" v={money(preview.fxFeeCad, "CAD")} />
          {side === "sell" && <Row k="Regulatory fees" v={money(preview.regulatoryFeesUsd, "USD")} />}
          <Row k="Commission" v="$0.00" />
        </dl>
        {preview.warnings.map((w) => (
          <p key={w} className="bg-warn text-warn-text rounded-xl px-3 py-2.5 text-sm leading-snug">
            {w}
          </p>
        ))}
        <button onClick={place} className={`h-12 rounded-full font-medium text-white ${side === "buy" ? "bg-up" : "bg-down"}`}>
          Place paper order
        </button>
        <button onClick={() => setStep("edit")} className="h-11 rounded-full border border-line">
          Edit order
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Side" className="grid grid-cols-2 bg-chip rounded-full p-1">
        {(["buy", "sell"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSide(s)}
            aria-pressed={side === s}
            className={`h-10 rounded-full font-medium capitalize ${side === s ? (s === "buy" ? "bg-up text-white" : "bg-down text-white") : "text-muted"}`}
          >
            {s}
          </button>
        ))}
      </div>

      <div>
        <div className="text-xs text-muted mb-2">Order type</div>
        <div className="flex flex-wrap gap-1.5">
          {TYPES.filter((t) => side === "buy" || t.id !== "bracket").map((t) => (
            <button
              key={t.id}
              onClick={() => setType(t.id)}
              aria-pressed={type === t.id}
              className={`h-9 px-3 rounded-full text-sm border ${type === t.id ? "bg-chip-active text-chip-active-text border-chip-active" : "border-line text-text"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted mt-2 leading-snug">{HELP[type === "bracket" && side === "sell" ? "limit" : type]}</p>
      </div>

      {isBracket && (
        <div role="group" aria-label="Bracket entry" className="flex gap-1.5 text-sm">
          {(["limit", "market"] as const).map((b) => (
            <button
              key={b}
              onClick={() => setBracketEntry(b)}
              aria-pressed={bracketEntry === b}
              className={`h-8 px-3 rounded-full border ${bracketEntry === b ? "border-text" : "border-line text-muted"}`}
            >
              {b === "limit" ? "Limit entry" : "Market entry"}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-xs text-muted">
          Shares
          <input
            type="number"
            min={1}
            step={1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="num h-11 rounded-xl border border-line bg-transparent px-3 text-base text-text"
          />
        </label>
        {(effectiveType === "limit" || effectiveType === "stop_limit") && priceInput("Limit price", limit, setLimit, "limit")}
        {(effectiveType === "stop" || effectiveType === "stop_limit") && priceInput("Stop price", stop, setStop, "stop")}
        {side === "buy" && priceInput(isBracket ? "Stop loss" : "Planned stop", stopLoss, setStopLoss, "stopLoss")}
        {side === "buy" && priceInput(isBracket ? "Take profit" : "Planned target", takeProfit, setTakeProfit, "takeProfit")}
      </div>
      {position && side === "sell" && (
        <button onClick={() => setQty(String(position.qty))} className="text-left text-sm underline text-muted">
          Sell all {position.qty} shares
        </button>
      )}

      {side === "buy" && (
        <>
          <label className="flex flex-col gap-1.5 text-xs text-muted">
            Setup
            <select value={setup} onChange={(e) => setSetup(e.target.value)} className="h-11 rounded-xl border border-line bg-panel px-3 text-sm text-text">
              {SETUPS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-muted">
            Why this trade? (optional)
            <input
              value={thesis}
              onChange={(e) => setThesis(e.target.value)}
              placeholder="Held VWAP twice, volume rising"
              className="h-11 rounded-xl border border-line bg-transparent px-3 text-sm text-text"
            />
          </label>
        </>
      )}

      {side === "buy" && (
        <div className="bg-surface rounded-2xl p-4 flex flex-col gap-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-muted">Risk check</span>
            <button onClick={sizeForRisk} className="text-xs underline text-muted hover:text-text">
              Size for 1% risk
            </button>
          </div>
          {sizeNote && <p className="text-xs text-muted leading-snug">{sizeNote}</p>}
          <Row k="You risk" v={preview.riskUsd !== undefined ? `${money(preview.riskUsd, "USD")} · ${((preview.riskPctOfEquity ?? 0) * 100).toFixed(1)}%` : "Set a stop"} />
          <Row k="Potential reward" v={preview.rewardUsd !== undefined ? money(preview.rewardUsd, "USD") : "Set a target"} />
          {preview.rewardToRisk !== undefined && (
            <>
              <div className="h-2 rounded-full bg-line flex overflow-hidden" aria-hidden="true">
                <div className="bg-down" style={{ width: `${100 / (1 + preview.rewardToRisk)}%` }} />
                <div className="bg-up flex-1" />
              </div>
              <div className="text-muted">Reward to risk {preview.rewardToRisk.toFixed(1)}R</div>
            </>
          )}
        </div>
      )}

      <dl className="num text-sm flex flex-col gap-1.5 text-muted">
        <Row k="Estimated value" v={money(preview.estValueUsd || 0, "USD")} />
        <Row k={settings.useUsdAccount ? "FX fee (USD account)" : "FX fee (1.5%, CAD account)"} v={money(preview.fxFeeCad, "CAD")} />
        <Row k="Buying power" v={money(engine.buyingPowerUsd(), "USD")} />
      </dl>

      {preview.errors.length > 0 && (
        <ul className="text-sm text-down flex flex-col gap-1">
          {preview.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <button
        disabled={preview.errors.length > 0}
        onClick={() => {
          setResult(null);
          setStep("review");
        }}
        className="h-12 rounded-full bg-btn text-btn-text font-medium disabled:opacity-40"
      >
        Review order
      </button>
      {result && (
        <p role="status" className={`text-sm rounded-xl px-3 py-2.5 ${result.ok ? "bg-note" : "bg-down-soft"}`}>
          {result.text}
        </p>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{k}</dt>
      <dd className="text-text text-right">{v}</dd>
    </div>
  );
}
