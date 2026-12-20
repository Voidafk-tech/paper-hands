import Link from "next/link";

const LESSONS = [
  ["How a market works", "Bid, ask and spread. Who is on the other side of your trade, and why a market order never gets the last price."],
  ["Reading candles and volume", "What each candle says about buyers and sellers, and why volume confirms a move."],
  ["Order types, and when each one hurts you", "Market, limit, stop, stop limit and bracket. Why stops slip in fast markets and limits sometimes never fill."],
  ["Risk first", "Position sizing from your stop, the 1% rule, and thinking in R instead of dollars."],
  ["Support, resistance and the opening range", "The levels traders watch, and the first 5 to 15 minutes that set up the day."],
  ["VWAP and moving averages", "The average price paid today, and why so many intraday decisions happen around it."],
  ["Common setups", "Breakouts, pullbacks, failed breakouts and gap and go, each drilled on replays."],
  ["News, earnings and halts", "Why spreads widen and stops slip when news hits, and how to size for it."],
  ["Trading psychology", "Revenge trading, overtrading, and cutting winners short. Your recaps will show you which ones you do."],
  ["Building your playbook", "Use your journal stats to keep the setups that work for you and drop the rest."],
];

export default function LessonsPage() {
  return (
    <div className="max-w-3xl w-full mx-auto px-5 py-8 flex flex-col gap-6">
      <div>
        <h1 className="font-serif text-4xl tracking-tight">Lessons</h1>
        <p className="text-muted mt-1">
          The full lesson track, each ending in a replay drill, is the next milestone. Until then, every fill, review and recap explains
          what happened, and the practice days in <Link href="/" className="underline">Trade</Link> drill one pattern each.
        </p>
      </div>
      <ol className="flex flex-col divide-y divide-line border-y border-line">
        {LESSONS.map(([title, body], i) => (
          <li key={title} className="py-4 flex gap-4">
            <span className="num font-serif text-2xl text-muted w-8 shrink-0">{i + 1}</span>
            <div>
              <div className="font-medium">{title}</div>
              <p className="text-sm text-muted mt-1">{body}</p>
            </div>
            <span className="ml-auto text-xs text-muted shrink-0 pt-1">Coming soon</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
