import { NextResponse } from "next/server";
import { loadBars, validDate, validSymbol, type DataSource } from "@/data/providers";

export const runtime = "nodejs";

/** GET /api/bars?symbol=AAPL&date=2026-12-18&source=yahoo → one regular session of 1-minute bars. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const symbol = (url.searchParams.get("symbol") ?? "").toUpperCase();
  const date = url.searchParams.get("date") ?? "";
  const source = (url.searchParams.get("source") ?? "yahoo") as DataSource;
  if (!validSymbol(symbol) || !validDate(date) || !["yahoo", "twelvedata"].includes(source)) {
    return NextResponse.json({ error: "Use a ticker like AAPL and a date like 2026-12-18." }, { status: 400 });
  }
  try {
    const data = await loadBars(source, symbol, date);
    return NextResponse.json({ symbol, date, source, ...data });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Couldn't load data." }, { status: 502 });
  }
}
