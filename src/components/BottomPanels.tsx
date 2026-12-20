"use client";

import { useState } from "react";
import { PaperEngine, describeOrder } from "@/engine/engine";
import type { Tick } from "@/engine/types";
import { money, nyTime, price, rMult, signedMoney, tone } from "@/lib/format";
import { useStore } from "@/lib/store";

type Tab = "positions" | "orders" | "fills" | "activity";

export function BottomPanels({ symbol, displaySymbol, tick }: { symbol: string; displaySymbol: string; tick: Tick }) {
  const engineState = useStore((s) => s.engine);
  const withEngine = useStore((s) => s.withEngine);
  const [tab, setTab] = useState<Tab>("positions");
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  const engine = new PaperEngine(engineState);
  const working = engine.workingOrders();
  const pos = engineState.positions[symbol];
  const trade = engine.openTrade(symbol);
  const fills = engineState.fills.filter((f) => f.symbol === symbol).slice().reverse();
  const events = engineState.events.slice(-80).reverse();

  const tabs: { id: Tab; label: string }[] = [
    { id: "positions", label: `Positions (${pos ? 1 : 0})` },
    { id: "orders", label: `Working orders (${working.length})` },
    { id: "fills", label: "Fills" },
    { id: "activity", label: "Activity" },
  ];

  const unreal = pos ? (tick.price - pos.avgPrice) * pos.qty : 0;
  const riskPerShare = trade?.initialStop !== undefined && pos ? pos.avgPrice - trade.initialStop : undefined;

  return (
    <section className="border-t border-line flex flex-col min-h-0">
      <div role="tablist" className="flex gap-6 px-4 border-b border-line overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`py-3 text-sm whitespace-nowrap border-b-2 -mb-px ${tab === t.id ? "border-text text-text font-medium" : "border-transparent text-muted"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="overflow-auto max-h-64 px-4">
        {tab === "positions" &&
          (pos ? (
            <table className="num w-full text-sm min-w-[640px]">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="font-normal py-2">Stock</th>
                  <th className="font-normal">Shares</th>
                  <th className="font-normal">Avg price</th>
                  <th className="font-normal">Last</th>
                  <th className="font-normal">Unrealized P&amp;L</th>
                  <th className="font-normal">R</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-line">
                  <td className="py-3">{displaySymbol} · Long</td>
                  <td>{pos.qty}</td>
                  <td>{price(pos.avgPrice)}</td>
                  <td>{price(tick.price)}</td>
                  <td className={tone(unreal)}>
                    {signedMoney(unreal, "USD")} ({((unreal / (pos.avgPrice * pos.qty)) * 100).toFixed(2)}%)
                  </td>
                  <td>{riskPerShare && riskPerShare > 0 ? rMult(unreal / (riskPerShare * pos.qty)) : "—"}</td>
                  <td className="text-right">
                    <button
                      onClick={() => withEngine((e, t) => e.closePosition(symbol, t))}
                      className="h-9 px-4 rounded-full border border-line hover:border-text"
                    >
                      Close at market
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          ) : (
            <p className="py-6 text-sm text-muted">No open position. Your first trade starts with a plan in the ticket.</p>
          ))}

        {tab === "orders" &&
          (working.length ? (
            <ul className="divide-y divide-line">
              {working.map((o) => (
                <li key={o.id} className="py-3 flex flex-wrap items-center gap-3 text-sm">
                  <span className="flex-1 min-w-48">
                    {describeOrder(o)}
                    {o.tif === "gtc" ? " · good till cancelled" : " · day"}
                    {o.filledQty > 0 ? ` · ${o.filledQty}/${o.qty} filled` : ""}
                    {o.type === "stop" || o.type === "stop_limit" ? (o.triggered ? " · triggered" : "") : ""}
                  </span>
                  {o.stopPrice !== undefined && !o.triggered &&
                    (editing?.id === o.id ? (
                      <form
                        className="flex gap-2"
                        onSubmit={(ev) => {
                          ev.preventDefault();
                          withEngine((e, t) => {
                            e.modifyOrder(o.id, { stopPrice: Number(editing.value) }, t);
                          });
                          setEditing(null);
                        }}
                      >
                        <label className="sr-only" htmlFor={`stop-${o.id}`}>
                          New stop price
                        </label>
                        <input
                          id={`stop-${o.id}`}
                          type="number"
                          step="0.01"
                          value={editing.value}
                          onChange={(ev) => setEditing({ id: o.id, value: ev.target.value })}
                          className="num h-9 w-24 rounded-lg border border-line bg-transparent px-2"
                        />
                        <button className="h-9 px-3 rounded-full bg-btn text-btn-text">Save</button>
                      </form>
                    ) : (
                      <button onClick={() => setEditing({ id: o.id, value: String(o.stopPrice) })} className="h-9 px-3 rounded-full border border-line">
                        Move stop
                      </button>
                    ))}
                  <button onClick={() => withEngine((e, t) => e.cancelOrder(o.id, t.t))} className="h-9 px-3 rounded-full border border-line">
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-sm text-muted">No working orders.</p>
          ))}

        {tab === "fills" &&
          (fills.length ? (
            <ul className="divide-y divide-line">
              {fills.map((f) => (
                <li key={f.id} className="py-3 text-sm flex flex-col gap-1">
                  <div className="num flex flex-wrap gap-x-4">
                    <span className="text-muted">{nyTime(f.t, true)}</span>
                    <span className={f.side === "buy" ? "text-up" : "text-down"}>{f.side === "buy" ? "Bought" : "Sold"}</span>
                    <span>
                      {f.qty} @ {price(f.price)}
                    </span>
                    <span className="text-muted">
                      Fees {money(f.fees.fx, "CAD")} FX{f.fees.regulatory ? ` + ${money(f.fees.regulatory, "USD")} reg.` : ""}
                    </span>
                  </div>
                  <p className="text-muted leading-snug">{f.note}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-sm text-muted">No fills yet. Every fill comes with a note on why it got that price.</p>
          ))}

        {tab === "activity" && (
          <ul className="divide-y divide-line">
            {events.map((ev, i) => (
              <li key={i} className="py-2.5 text-sm flex gap-4">
                <span className="num text-muted shrink-0">{ev.t ? nyTime(ev.t, true) : "—"}</span>
                <span className={ev.kind === "order_rejected" || ev.kind === "pdt" || ev.kind === "guardrail" ? "text-down" : ""}>{ev.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
