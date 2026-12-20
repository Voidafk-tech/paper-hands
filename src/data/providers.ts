import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Bar } from "@/engine/types";
import { sessionOpenUtc } from "./synthetic";

/**
 * Historical one-minute bars for replay. Runs on the server only, so API keys
 * never reach the browser. Finished days are cached on disk, so each day is
 * downloaded once.
 */

export type DataSource = "yahoo" | "twelvedata";

const CACHE_DIR = path.join(process.cwd(), "data-cache");

const SYMBOL_RE = /^[A-Z][A-Z0-9.\-]{0,9}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validSymbol(s: string) {
  return SYMBOL_RE.test(s);
}
export function validDate(d: string) {
  return DATE_RE.test(d) && !Number.isNaN(Date.parse(d));
}

function inRegularSession(bars: Bar[], date: string): Bar[] {
  const open = sessionOpenUtc(date);
  const close = open + 390 * 60_000;
  return bars
    .filter((b) => b.t >= open && b.t < close)
    .filter((b) => [b.o, b.h, b.l, b.c].every((x) => Number.isFinite(x) && x > 0))
    .sort((a, b) => a.t - b.t);
}

async function fetchYahoo(symbol: string, date: string): Promise<{ bars: Bar[]; prevClose?: number }> {
  const open = sessionOpenUtc(date);
  const p1 = Math.floor(open / 1000) - 60;
  const p2 = Math.floor((open + 391 * 60_000) / 1000);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${p1}&period2=${p2}&interval=1m&includePrePost=false`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (paper-hands)" }, cache: "no-store" });
  if (!res.ok) throw new Error(`Yahoo returned ${res.status}`);
  const json = await res.json();
  const r = json?.chart?.result?.[0];
  if (!r?.timestamp) return { bars: [] };
  const q = r.indicators?.quote?.[0] ?? {};
  const bars: Bar[] = [];
  r.timestamp.forEach((ts: number, i: number) => {
    const b = { t: ts * 1000, o: q.open?.[i], h: q.high?.[i], l: q.low?.[i], c: q.close?.[i], v: q.volume?.[i] ?? 0 };
    if (b.o == null || b.h == null || b.l == null || b.c == null) return;
    bars.push({ t: b.t, o: round2(b.o), h: round2(b.h), l: round2(b.l), c: round2(b.c), v: b.v ?? 0 });
  });
  const prevClose = Number(r.meta?.chartPreviousClose);
  return { bars, prevClose: Number.isFinite(prevClose) && prevClose > 0 ? prevClose : undefined };
}

async function fetchTwelveData(symbol: string, date: string): Promise<{ bars: Bar[]; prevClose?: number }> {
  const key = process.env.TWELVE_DATA_API_KEY;
  if (!key) throw new Error("Add TWELVE_DATA_API_KEY to .env.local to use Twelve Data.");
  const params = new URLSearchParams({
    symbol,
    interval: "1min",
    start_date: `${date} 09:30:00`,
    end_date: `${date} 16:00:00`,
    timezone: "America/New_York",
    order: "asc",
    outputsize: "5000",
    apikey: key,
  });
  const res = await fetch(`https://api.twelvedata.com/time_series?${params}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Twelve Data returned ${res.status}`);
  const json = await res.json();
  if (json.status === "error") throw new Error(json.message ?? "Twelve Data error");
  const open = sessionOpenUtc(date);
  const bars = (json.values ?? []).map((v: Record<string, string>) => {
    const [, hm] = v.datetime.split(" ");
    const [h, m] = hm.split(":").map(Number);
    const minutes = h * 60 + m - (9 * 60 + 30);
    return { t: open + minutes * 60_000, o: +v.open, h: +v.high, l: +v.low, c: +v.close, v: +(v.volume ?? 0) };
  });
  return { bars };
}

const round2 = (x: number) => Math.round(x * 100) / 100;

export interface DayData {
  bars: Bar[];
  prevClose?: number;
}

export async function loadBars(source: DataSource, symbol: string, date: string): Promise<DayData> {
  const file = path.join(CACHE_DIR, `${source}-${symbol}-${date}.json`);
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as DayData;
  } catch {
    // Not cached yet.
  }
  const raw = source === "yahoo" ? await fetchYahoo(symbol, date) : await fetchTwelveData(symbol, date);
  const data: DayData = { bars: inRegularSession(raw.bars, date), prevClose: raw.prevClose };
  const dayIsOver = Date.now() > sessionOpenUtc(date) + 7 * 3600_000;
  if (data.bars.length > 300 && dayIsOver) {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(file, JSON.stringify(data));
  }
  return data;
}
