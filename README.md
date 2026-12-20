# Paper Hands

Learn day trading with fake money. Paper Hands replays real US trading days minute by minute and lets you trade them as if they were live, with the same order types, fees and rules as a Wealthsimple self-directed account. Every fill, trade and day comes with a plain-language explanation of what happened and what to try next.

It is a learning tool, not investment advice.

## Run it

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

No API keys are needed. Real replays use Yahoo Finance's free 1-minute bars, which cover roughly the last 30 days. Practice days use a built-in simulated market and work offline.

Optional: add a free [Twelve Data](https://twelvedata.com) key to `.env.local` as `TWELVE_DATA_API_KEY=...` to use it as a second data source.

## What's in this version

**Replay**
- Blind mode: a random liquid stock on a random recent day, with the name and date hidden until the close.
- Pick any ticker and day from the last month.
- 21 simulated practice days in five groups (opening, trend, reversal, range, news and volatility), from gap and go and opening range breakouts to dead cat bounces, volatility halts and low-float squeezes. Each run is different, and each ends with a debrief and a link to its lesson.
- Play, pause, step a minute, and 1x (real time), 5x, 30x or 120x speed. Space plays or pauses, the right arrow steps.

**Realistic trading engine** (`src/engine`, fully unit-tested)
- Wealthsimple's order types: market, limit, stop, stop limit and bracket (stop loss plus take profit, one cancels the other). No trailing stops, because Wealthsimple doesn't offer them.
- Market orders walk the Level 2 book level by level, so bigger orders get a worse average price.
- Resting limit orders only fill when price trades through them, not when it touches, and large orders fill partially based on volume.
- Stops trigger only during market hours and can slip past their price in a fast move.
- Orders can fill from the next tick, not the instant you click.
- Limit prices far from the market are rejected. Short selling is off.
- Fees: $0 commission, 1.5% FX each way when a CAD account trades US stocks, optional USD account, and US regulatory fees on sells.
- Optional practice under the old pattern day trader rule. FINRA replaced it with intraday margin rules on June 4, 2026, and Wealthsimple doesn't apply it, so it's off by default.
- Your own guardrails: daily loss limit, max trades per day, max position size.

**Level 2 ladder**
- Beside the chart, like Wealthsimple Pro: bid and ask size at each cent, plus how many shares really traded at each price today, split into buying and selling.
- Your working orders and average price are tagged on the ladder, and clicking a price fills the ticket.
- The volume column is real. The bid and ask sizes are modelled from recent volume, because free data has no order book. Your fills use the same modelled book, so what you see is what you get.

**Learning**
- 14 lessons in four parts (foundations, reading the chart, setups, the trader). Each has the theory, a worked example with real numbers, key terms, a quiz, and practice days that drill it. A glossary collects every term.
- A trade plan in the ticket (setup, stop, target) with a risk check and one-click sizing for 1% risk.
- A coach note that reacts to the chart (chasing above VWAP, wide spreads, the opening minutes).
- Trade reviews graded on process, not profit: plan, stop, size and exit, what happened (including how far price went for and against you), the fee lesson, and one tip.
- Daily recap with a focus for the next session, plus a multi-day R chart.
- Journal with notes, win rate, expectancy and results by setup.

**Chart**
- Candles or line, 1, 5 and 15 minute candles, VWAP, EMA 9, SMA 20, volume, and an RSI or MACD pane, matching the indicators on Wealthsimple's charts.

**Look**
- Light mode follows Wealthsimple's clean white web app; dark mode follows its black Pro trading screen. Original name, logo and colours.

## How the market is simulated

Minute bars don't include quotes, so each bar is replayed as six 10-second ticks along its most likely path (open, toward the nearer extreme, the other extreme, close). The bid and ask are modelled around that price with a spread of about 2 basis points, widened when volume is thin. This is the main approximation: there is no real order book. The Level 2 sizes come from a model in `src/engine/book.ts` (10 levels a side, sized from the tick's volume, with no look-ahead), and market orders fill against it.

## Project layout

```
src/engine      trading engine, fees, market model, trade reviews (no UI code)
src/data        data providers (Yahoo, Twelve Data) and the simulated market
src/lib         client store, scenarios, indicators, formatting
src/components  trading screen, chart, order ticket, panels, review cards
src/app         pages: trade, recaps, journal, lessons, settings, and /api/bars
```

## Scripts

- `npm test` runs the engine tests.
- `npm run typecheck` and `npm run lint` check the code.
- `npm run build` makes a production build.

## Next milestones

1. Famous days library (GameStop squeeze, COVID crash, earnings gaps) from a one-time historical download.
2. Live paper trading on real-time US quotes.
3. The 10-lesson track, each ending in a replay drill.
4. Canadian (TSX) stocks.
5. Hosting so it works on your phone.

Charts by [TradingView Lightweight Charts](https://www.tradingview.com/lightweight-charts/).
