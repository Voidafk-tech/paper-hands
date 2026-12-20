"use client";

import { useState } from "react";
import { modelBook, type PriceVolume } from "@/engine/book";
import type { Order, Tick } from "@/engine/types";

interface Props {
  tick: Tick;
  volumeAt: Map<number, PriceVolume>;
  orders: Order[];
  avgPrice?: number;
  onPriceClick: (p: number) => void;
}

interface Row {
  price: number;
  bid?: number;
  ask?: number;
}

const cents = (p: number) => Math.round(p * 100);
const short = (n: number) => (n >= 10_000 ? `${(n / 1000).toFixed(0)}k` : n >= 1_000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n)));

/**
 * Price ladder in the style of a Pro trading screen: bid size, price, ask
 * size, and the volume that has traded at each price so far today.
 */
export function OrderLadder({ tick, volumeAt, orders, avgPrice, onPriceClick }: Props) {
  const [showInfo, setShowInfo] = useState(false);
  const book = modelBook(tick);

  const rows: Row[] = [];
  for (const a of [...book.asks].reverse()) rows.push({ price: a.price, ask: a.size });
  // Prices inside a wide spread have no quotes. Show up to four of them.
  for (let c = cents(tick.ask) - 1, n = 0; c > cents(tick.bid) && n < 4; c--, n++) rows.push({ price: c / 100 });
  for (const b of book.bids) rows.push({ price: b.price, bid: b.size });

  const maxSize = Math.max(...rows.map((r) => r.bid ?? r.ask ?? 0), 1);
  const vols = rows.map((r) => volumeAt.get(cents(r.price)));
  const maxVol = Math.max(...vols.map((v) => (v ? v.buy + v.sell : 0)), 1);
  const totalBid = book.bids.reduce((a, l) => a + l.size, 0);
  const totalAsk = book.asks.reduce((a, l) => a + l.size, 0);
  const myOrders = new Map<number, string>();
  for (const o of orders) {
    const p = o.type === "stop" || (o.type === "stop_limit" && !o.triggered) ? o.stopPrice : o.limitPrice;
    if (p === undefined) continue;
    const label = `${o.side === "buy" ? "B" : "S"}${o.qty - o.filledQty}`;
    myOrders.set(cents(p), myOrders.has(cents(p)) ? `${myOrders.get(cents(p))} ${label}` : label);
  }

  return (
    <div className="flex flex-col h-full text-xs">
      <div className="flex items-center justify-between px-3 py-2 border-b border-line">
        <span className="font-medium text-sm">Level 2</span>
        <button onClick={() => setShowInfo(!showInfo)} aria-expanded={showInfo} className="text-muted underline">
          {showInfo ? "Hide" : "How it works"}
        </button>
      </div>
      {showInfo && (
        <p className="px-3 py-2 text-muted leading-snug border-b border-line">
          Volume is real: shares traded at each price today, split into buying and selling by where each minute closed. Bid and ask sizes
          are modelled from that volume, because free data has no order book. Market orders fill against these same sizes. Click a
          price to put it in the order ticket.
        </p>
      )}
      <div className="num grid grid-cols-[1fr_64px_1fr_1.2fr] px-3 py-1.5 text-muted border-b border-line">
        <span>Bid</span>
        <span className="text-center">Price</span>
        <span className="text-right">Ask</span>
        <span className="text-right">Volume</span>
      </div>
      <ul className="num flex-1 overflow-y-auto">
        {rows.map((r, i) => {
          const v = vols[i];
          const vt = v ? v.buy + v.sell : 0;
          const isLast = cents(r.price) === cents(tick.price);
          const mine = myOrders.get(cents(r.price));
          const isAvg = avgPrice !== undefined && cents(r.price) === cents(avgPrice);
          return (
            <li key={r.price}>
              <button
                onClick={() => onPriceClick(r.price)}
                className={`w-full grid grid-cols-[1fr_64px_1fr_1.2fr] items-center px-3 h-[18px] hover:bg-chip ${isLast ? "bg-chip" : ""}`}
                aria-label={`${r.price.toFixed(2)}: ${r.bid ? `bid ${r.bid}` : r.ask ? `ask ${r.ask}` : "no quote"}, ${Math.round(vt)} traded. Use this price.`}
              >
                <span className="relative h-full flex items-center">
                  {r.bid !== undefined && (
                    <>
                      <span className="absolute inset-y-0.5 right-0 bg-up-soft rounded-sm" style={{ width: `${(r.bid / maxSize) * 100}%` }} />
                      <span className="relative text-up">{short(r.bid)}</span>
                    </>
                  )}
                  {mine && <span className="relative ml-auto mr-1 px-1 rounded bg-btn text-btn-text text-[10px] leading-4">{mine}</span>}
                </span>
                <span className={`text-center ${isLast ? "font-semibold text-text" : r.bid || r.ask ? "text-text" : "text-faint"}`}>
                  {r.price.toFixed(2)}
                  {isAvg ? " •" : ""}
                </span>
                <span className="relative h-full flex items-center justify-end">
                  {r.ask !== undefined && (
                    <>
                      <span className="absolute inset-y-0.5 left-0 bg-down-soft rounded-sm" style={{ width: `${(r.ask / maxSize) * 100}%` }} />
                      <span className="relative text-down">{short(r.ask)}</span>
                    </>
                  )}
                </span>
                <span className="flex items-center justify-end gap-1.5">
                  {vt > 0 && (
                    <span className="flex h-2 rounded-sm overflow-hidden" style={{ width: `${Math.max(4, (vt / maxVol) * 44)}px` }} aria-hidden="true">
                      <span className="bg-up" style={{ width: `${(v!.buy / vt) * 100}%` }} />
                      <span className="bg-down flex-1" />
                    </span>
                  )}
                  <span className="text-muted w-9 text-right">{vt > 0 ? short(vt) : ""}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="px-3 py-2 border-t border-line">
        <div className="num flex justify-between text-muted mb-1">
          <span>Bids {short(totalBid)}</span>
          <span>Asks {short(totalAsk)}</span>
        </div>
        <div className="h-1.5 rounded-full overflow-hidden flex" aria-label={`${Math.round((totalBid / (totalBid + totalAsk)) * 100)}% of displayed size is on the bid`}>
          <span className="bg-up" style={{ width: `${(totalBid / (totalBid + totalAsk)) * 100}%` }} />
          <span className="bg-down flex-1" />
        </div>
        <p className="text-muted mt-1.5">Sizes modelled · volume real</p>
      </div>
    </div>
  );
}
