import type { DayArchetype } from "@/data/synthetic";

/**
 * The lesson track. Each lesson teaches the terms and the theory, works one
 * example with real numbers, checks understanding with a short quiz, and ends
 * with practice days that drill the idea.
 */

export interface Term {
  term: string;
  def: string;
}

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  why: string;
}

export interface Lesson {
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  part: "Foundations" | "Reading the chart" | "Setups" | "The trader";
  sections: { heading: string; body: string[] }[];
  example?: { title: string; lines: string[] };
  terms: Term[];
  quiz: QuizQuestion[];
  drills: DayArchetype[];
}

export const LESSONS: Lesson[] = [
  {
    slug: "market-basics",
    title: "How a market works",
    part: "Foundations",
    minutes: 8,
    summary: "Bid, ask and spread. Who is on the other side of your trade, and why a market order never gets the last price.",
    sections: [
      {
        heading: "Every trade has two sides",
        body: [
          "A stock exchange is a meeting place for buyers and sellers. Buyers post the price they are willing to pay (bids). Sellers post the price they are willing to accept (asks, also called offers). A trade happens only when a buyer and a seller agree on a price.",
          "The highest bid and the lowest ask are called the inside market, or the quote. The gap between them is the spread. On a busy stock like Apple the spread is usually one cent. On a thin or fast-moving stock it can be 10 cents or more.",
        ],
      },
      {
        heading: "The last price is history",
        body: [
          "The big number on the screen is the last price: where the most recent trade happened. It is not a price you can trade at. If you buy right now with a market order you pay the ask, and if you sell you get the bid. That is why a trade that is bought and sold instantly loses the spread.",
          "Who sells to you when you buy? Usually a market maker: a firm that posts bids and asks all day and earns the spread. Sometimes it's another trader whose limit order was waiting.",
        ],
      },
      {
        heading: "Level 2 and liquidity",
        body: [
          "Level 2 shows the orders waiting behind the best bid and ask, with the number of shares at each price. It tells you how much you can buy or sell before the price moves against you. That depth is called liquidity.",
          "If you buy more shares than are offered at the best ask, your order eats through the next prices too. Your average price ends up worse than the quote. This is slippage, and Paper Hands models it on every market order.",
          "Level 2 only shows displayed orders. Large traders often hide their size or split it into small pieces, so treat the sizes as a clue, not a promise.",
        ],
      },
    ],
    example: {
      title: "Buying 500 shares with a market order",
      lines: [
        "The quote is 41.61 bid, 41.62 ask. The ask shows 200 shares, then 41.63 has 300.",
        "Your 500 shares fill as 200 at 41.62 and 300 at 41.63.",
        "Average price: (200 × 41.62 + 300 × 41.63) ÷ 500 = 41.626.",
        "If you sold right away at the 41.61 bid, you'd lose about $8 before fees, even though the price didn't move.",
      ],
    },
    terms: [
      { term: "Bid", def: "The highest price a buyer is currently willing to pay. You sell at the bid with a market order." },
      { term: "Ask (offer)", def: "The lowest price a seller is currently willing to accept. You buy at the ask with a market order." },
      { term: "Spread", def: "The gap between the bid and the ask. It's a cost every time you trade with a market order." },
      { term: "Last price", def: "The price of the most recent trade. Not necessarily a price you can trade at now." },
      { term: "Market maker", def: "A firm that posts both bids and asks all day, earning the spread in exchange for always being there to trade." },
      { term: "Level 2", def: "The order book: the bids and asks waiting at each price behind the best ones, with share counts." },
      { term: "Liquidity", def: "How easily you can trade a size without moving the price. More shares waiting near the price means more liquidity." },
      { term: "Slippage", def: "The difference between the price you expected and the price you got, from spreads, thin depth or fast moves." },
      { term: "Tape (time and sales)", def: "The live list of trades as they print: time, price and size." },
    ],
    quiz: [
      {
        q: "The quote is 20.10 bid, 20.14 ask. You buy 100 shares with a market order. Roughly what do you pay?",
        options: ["20.10", "20.12", "20.14", "Whatever the last price was"],
        answer: 2,
        why: "A market buy takes the lowest ask. The last price doesn't matter.",
      },
      {
        q: "Why does a buy-then-instant-sell lose money even if the price doesn't move?",
        options: ["Commissions", "You buy at the ask and sell at the bid, so you pay the spread", "The exchange keeps a deposit", "It doesn't lose money"],
        answer: 1,
        why: "Crossing the spread twice is a real cost. Wider spreads make it bigger.",
      },
      {
        q: "What does a thin Level 2 (few shares at each price) warn you about?",
        options: ["The stock will go up", "Your order may move the price and slip", "The stock is halted", "Nothing useful"],
        answer: 1,
        why: "Little depth means your order eats through several prices and your average gets worse.",
      },
    ],
    drills: ["range", "opening_range_breakout"],
  },
  {
    slug: "candles",
    title: "Reading candles and volume",
    part: "Foundations",
    minutes: 7,
    summary: "What each candle says about buyers and sellers, and why volume confirms a move.",
    sections: [
      {
        heading: "One candle, four prices",
        body: [
          "A candle summarises the trading in one period, such as one minute. It shows four prices: the open, the high, the low and the close (OHLC). The thick body runs from the open to the close. The thin wicks show how far price reached beyond that.",
          "A green candle closed above its open, so buyers won that minute. A red candle closed below its open. The 1m, 5m and 15m buttons change the period each candle covers. Bigger periods hide noise but react more slowly.",
        ],
      },
      {
        heading: "What the shapes say",
        body: [
          "A long body with small wicks means one side was in control the whole time. A long lower wick means sellers pushed price down but buyers pushed it back up: a sign of support. A long upper wick is the opposite: buyers tried and failed.",
          "A tiny body with wicks on both sides (a doji) means a standoff. After a long move, standoffs can be the first sign the move is tiring.",
        ],
      },
      {
        heading: "Volume is the vote",
        body: [
          "Volume is the number of shares traded. A move on high volume has many participants behind it, so it's more likely to continue. A move on low volume can reverse easily.",
          "Volume has a daily rhythm: heavy at the open, light at lunch, heavier into the close. Compare volume with what's normal for that time of day. Relative volume (today versus the usual for this time) is what traders mean by \"volume is in\".",
        ],
      },
    ],
    example: {
      title: "A breakout candle",
      lines: [
        "For 20 minutes a stock has topped out at 50.00. Each 1-minute candle trades about 15,000 shares.",
        "A candle opens at 49.95, closes at 50.30 near its high, and trades 60,000 shares.",
        "A big green body, a close near the high and 4 times normal volume all point the same way: buyers broke the level with conviction.",
        "The same move on 10,000 shares would be much less convincing.",
      ],
    },
    terms: [
      { term: "OHLC", def: "Open, high, low, close: the four prices every candle shows." },
      { term: "Body", def: "The thick part of a candle, from the open to the close." },
      { term: "Wick (shadow)", def: "The thin lines above and below the body, showing the high and low." },
      { term: "Doji", def: "A candle with a tiny body: the open and close were nearly the same. Indecision." },
      { term: "Timeframe", def: "How long each candle covers, such as 1 minute or 5 minutes." },
      { term: "Volume", def: "The number of shares traded in a period." },
      { term: "Relative volume", def: "Volume compared with the normal amount for that stock at that time of day." },
    ],
    quiz: [
      {
        q: "A 5-minute candle opens at 10.00, trades down to 9.60, and closes at 9.98. What does the long lower wick suggest?",
        options: ["Sellers are in full control", "Buyers stepped in and pushed price back up", "The stock was halted", "Volume was zero"],
        answer: 1,
        why: "Price went down and was bought back up before the close. That's buying pressure at the lows.",
      },
      {
        q: "Which breakout is more trustworthy?",
        options: ["A breakout on half the normal volume", "A breakout on three times the normal volume", "They're the same", "Neither, volume doesn't matter"],
        answer: 1,
        why: "Volume shows participation. More participants behind a move makes it more likely to hold.",
      },
      {
        q: "Why compare volume with the same time of day?",
        options: ["Volume is always highest at lunch", "Volume is naturally heavy at the open and light at lunch", "Exchanges require it", "It isn't necessary"],
        answer: 1,
        why: "Open-hour volume is always high. What matters is whether it's higher than usual for that time.",
      },
    ],
    drills: ["bull_flag", "v_bottom"],
  },
  {
    slug: "orders",
    title: "Order types, and when each one hurts you",
    part: "Foundations",
    minutes: 9,
    summary: "Market, limit, stop, stop limit and bracket. Why stops slip in fast markets and limits sometimes never fill.",
    sections: [
      {
        heading: "Market and limit",
        body: [
          "A market order says \"fill me now at whatever the price is\". It always fills during market hours, but you don't control the price. In a fast or thin market, that price can be far from what you saw.",
          "A limit order says \"fill me at this price or better\". You control the price, but a fill isn't guaranteed. A buy limit below the market only fills if sellers come down to it. In Paper Hands, as in real markets, price usually has to trade through your limit, not just touch it, because others were in the queue before you.",
        ],
      },
      {
        heading: "Stops",
        body: [
          "A stop (stop market) order waits until price reaches your stop price, then becomes a market order. Traders use a sell stop below their entry to cap a loss. Because it becomes a market order, it can fill below the stop in a fast drop or after a gap. That's stop slippage.",
          "A stop limit becomes a limit order instead. It won't fill at a terrible price, but in a fast drop it may not fill at all, leaving you in a losing trade. For protecting a position, most day traders prefer stop market orders and accept the slippage.",
        ],
      },
      {
        heading: "Brackets, time in force and extended hours",
        body: [
          "A bracket is an entry with a stop loss and a take profit attached. When one exits, the other is cancelled. That pair is called one-cancels-other (OCO). A bracket forces you to plan the exit before you enter, which is the main reason to use one.",
          "Day orders expire at the close. Good-till-cancelled (GTC) orders stay open across days, for up to 90 days at Wealthsimple. Outside regular hours (9:30 to 4:00 ET) Wealthsimple accepts limit orders only, because quotes are thin and spreads are wide.",
          "Wealthsimple doesn't offer trailing stops or short selling, so Paper Hands doesn't either.",
        ],
      },
    ],
    example: {
      title: "A stop in a fast market",
      lines: [
        "You own 200 shares at 30.00 with a sell stop at 29.50. You're risking $100.",
        "Bad news hits. The bid drops 29.60, 29.40, 29.10 in a few seconds.",
        "Your stop triggers at 29.50 and becomes a market sell, which fills at the bid of 29.40 and then 29.35.",
        "Your loss is about $130, not $100. A stop limit at 29.45 might not have filled at all, and the stock kept falling.",
      ],
    },
    terms: [
      { term: "Market order", def: "Fill immediately at the best available price. Certain fill, uncertain price." },
      { term: "Limit order", def: "Fill only at your price or better. Certain price, uncertain fill." },
      { term: "Stop (stop market)", def: "Becomes a market order once price reaches the stop price. Used to cap losses." },
      { term: "Stop limit", def: "Becomes a limit order once price reaches the stop price. May not fill in a fast move." },
      { term: "Bracket order", def: "An entry with a stop loss and a take profit attached. When one exits, the other cancels." },
      { term: "OCO", def: "One-cancels-other: two linked orders where filling one cancels the other." },
      { term: "Partial fill", def: "Only part of your order filled because there weren't enough shares at your price." },
      { term: "Time in force", def: "How long an order stays open: day (until the close) or GTC (until cancelled, up to 90 days)." },
      { term: "Extended hours", def: "Trading before 9:30 or after 4:00 ET. Thin quotes and wide spreads, limit orders only." },
    ],
    quiz: [
      {
        q: "You want to buy only if the price comes down to 15.00. Which order?",
        options: ["Market buy", "Buy limit at 15.00", "Buy stop at 15.00", "Sell stop at 15.00"],
        answer: 1,
        why: "A buy limit below the market waits for sellers to come down to your price.",
      },
      {
        q: "What's the risk of a stop limit as your protective stop?",
        options: ["It fills too fast", "In a gap or fast drop it may never fill", "It costs more commission", "It cancels your entry"],
        answer: 1,
        why: "If price jumps past your limit, the order sits unfilled while the loss grows.",
      },
      {
        q: "Your bracket's take profit fills. What happens to the stop loss?",
        options: ["It stays open", "It's cancelled automatically", "It converts to a market order", "It doubles your position"],
        answer: 1,
        why: "That's the one-cancels-other link. Otherwise the stop could open a new trade later.",
      },
    ],
    drills: ["news_spike", "opening_range_breakout"],
  },
  {
    slug: "risk",
    title: "Risk first: sizing, stops and R",
    part: "Foundations",
    minutes: 9,
    summary: "Position sizing from your stop, the 1% rule, and thinking in R instead of dollars.",
    sections: [
      {
        heading: "Decide the stop before the size",
        body: [
          "Most new traders pick a number of shares, then think about the stop. Professionals do the opposite. First find where the trade idea is wrong (the stop). Then size the position so that being wrong costs a fixed, small amount.",
          "The formula: shares = money you're willing to lose ÷ (entry − stop). A wide stop means fewer shares. A tight stop allows more shares for the same risk.",
        ],
      },
      {
        heading: "The 1% rule and R",
        body: [
          "A common rule is to risk no more than 1% of the account on one trade. With a $25,000 account that's $250. Ten losses in a row, which will happen, cost about 10%, not the whole account.",
          "That fixed risk amount is called 1R. A trade that makes $500 when you risked $250 is a +2R win. Measuring in R lets you compare trades of different sizes and see whether your winners are bigger than your losers.",
        ],
      },
      {
        heading: "Expectancy",
        body: [
          "Expectancy is the average R you make per trade: (win rate × average win) − (loss rate × average loss). You can win only 40% of the time and still make money if your average win is 2R and your average loss is 1R: 0.4 × 2 − 0.6 × 1 = +0.2R per trade.",
          "It works the other way too. Winning 70% of the time loses money if the average win is 0.3R and the average loss is 1R. Your journal shows your real numbers.",
          "A daily loss limit protects you from your worst days. Paper Hands stops new trades once you're down your limit for the day.",
        ],
      },
    ],
    example: {
      title: "Sizing a trade",
      lines: [
        "Account: $25,000. Risk per trade: 1% = $250.",
        "Entry 41.62, stop 41.19. Risk per share: $0.43.",
        "Shares: 250 ÷ 0.43 = 581 shares (about $24,200 of stock, so check your buying power and position limit too).",
        "Target 42.48 is $0.86 above entry, which is 2R. If it hits, you make about $500 before fees.",
      ],
    },
    terms: [
      { term: "Stop loss", def: "The price where your trade idea is proven wrong and you exit." },
      { term: "Position size", def: "How many shares you buy. Set from your risk amount and stop distance." },
      { term: "R", def: "Your planned risk on a trade. Results are measured in multiples of it: +2R, −1R." },
      { term: "Reward to risk", def: "How far the target is compared with the stop. 2:1 means the target is twice as far as the stop." },
      { term: "Win rate", def: "The share of trades that make money." },
      { term: "Expectancy", def: "Average R per trade. Positive expectancy is the whole game." },
      { term: "Drawdown", def: "How far the account has fallen from its peak." },
      { term: "Daily loss limit", def: "A loss amount for the day after which you stop trading." },
    ],
    quiz: [
      {
        q: "You risk $200 per trade. Entry 10.00, stop 9.80. How many shares?",
        options: ["200", "500", "1,000", "2,000"],
        answer: 2,
        why: "$200 ÷ $0.20 risk per share = 1,000 shares.",
      },
      {
        q: "Win rate 40%, average win 2R, average loss 1R. What's the expectancy?",
        options: ["−0.2R", "0R", "+0.2R", "+0.8R"],
        answer: 2,
        why: "0.4 × 2 − 0.6 × 1 = 0.8 − 0.6 = +0.2R per trade.",
      },
      {
        q: "Your stop needs to be twice as far away as usual. What should you do?",
        options: ["Keep the same size", "Halve the share count", "Double the share count", "Skip the stop"],
        answer: 1,
        why: "Twice the distance means half the shares to keep the same dollar risk.",
      },
    ],
    drills: ["trend_up", "halt"],
  },
  {
    slug: "costs-rules",
    title: "Costs, accounts and rules",
    part: "Foundations",
    minutes: 7,
    summary: "FX fees, regulatory fees, settlement, cash versus margin, and what changed for pattern day traders in 2026.",
    sections: [
      {
        heading: "What a trade really costs",
        body: [
          "Wealthsimple charges $0 commission on stocks. But if you trade US stocks from a Canadian-dollar account, every buy and every sell is converted at a 1.5% fee on the standard plan. A round trip costs about 3% of the position. On a day trade aiming for 1%, that fee is three times the profit.",
          "That's why active traders of US stocks use a USD account: you convert once and trade in US dollars after that. Paper Hands lets you try both in Settings so you can see the difference in your recaps.",
          "US regulators also charge two tiny fees on sales: the SEC fee and FINRA's trading activity fee. They're cents on most trades, but they show up on every sell.",
        ],
      },
      {
        heading: "Settlement, cash and margin",
        body: [
          "Stock trades in Canada and the US settle one business day after the trade (T+1). Wealthsimple lets you reuse the proceeds of a sale right away, so you can day trade in a cash account.",
          "A margin account lets you borrow from the broker to buy more than your cash. That magnifies gains and losses and charges interest on what you borrow. Paper Hands is a cash account for now.",
        ],
      },
      {
        heading: "The pattern day trader rule is gone",
        body: [
          "For years, US brokers flagged anyone making 4 or more day trades in 5 business days in a margin account, and required $25,000 in the account. FINRA replaced that rule with new intraday margin standards that took effect on June 4, 2026, with firms allowed to phase in until October 2027.",
          "Wealthsimple is a Canadian broker and its help centre doesn't set a day-trade count. It does say it monitors trading and may block activity it considers inappropriate. Paper Hands keeps the old rule as an optional setting if you want to practise with that discipline.",
          "One Canadian tax note: frequent trading can be treated as business income, even inside a TFSA. Talk to a tax professional before day trading with real money in a registered account.",
        ],
      },
    ],
    example: {
      title: "The FX fee on a day trade",
      lines: [
        "From a CAD account you buy US$10,000 of stock: the 1.5% FX fee is about US$150 (about CA$205 at 1.37).",
        "You sell an hour later for US$10,100, a 1% gain. The FX fee on the sale is another US$151.",
        "Price made you US$100. Fees cost you about US$300. You lost money on a winning trade.",
        "From a USD account, the same trade keeps the US$100, minus a few cents of regulatory fees.",
      ],
    },
    terms: [
      { term: "FX fee", def: "The cost of converting between Canadian and US dollars. 1.5% each way on Wealthsimple's standard plan." },
      { term: "USD account", def: "An account held in US dollars, so US trades don't need conversion." },
      { term: "SEC fee", def: "A small US regulatory fee on stock sales, set per million dollars sold." },
      { term: "FINRA TAF", def: "FINRA's trading activity fee: a fraction of a cent per share sold, capped per trade." },
      { term: "Settlement (T+1)", def: "When the cash and shares actually change hands: one business day after the trade." },
      { term: "Cash account", def: "You can only buy with money you have." },
      { term: "Margin", def: "Borrowing from your broker to trade. Magnifies results and charges interest." },
      { term: "Pattern day trader (PDT)", def: "The old US rule requiring $25,000 for 4+ day trades in 5 days in a margin account. Replaced in June 2026." },
    ],
    quiz: [
      {
        q: "Why do active US-stock traders in Canada use a USD account?",
        options: ["Lower taxes", "To avoid paying the FX fee on every buy and sell", "It's required by law", "Faster charts"],
        answer: 1,
        why: "A CAD account pays about 1.5% on every buy and every sell. That wipes out most small day trades.",
      },
      {
        q: "What does T+1 mean?",
        options: ["You can only trade once a day", "Trades settle one business day later", "A 1% fee", "Trading starts at 1 PM"],
        answer: 1,
        why: "Settlement is when ownership and cash officially change hands, one business day after the trade.",
      },
      {
        q: "What happened to the $25,000 pattern day trader minimum?",
        options: ["It rose to $50,000", "FINRA replaced it with intraday margin rules in 2026", "It now applies in Canada", "Nothing"],
        answer: 1,
        why: "The new FINRA intraday margin rule took effect June 4, 2026 and replaced the day-trade count and $25,000 minimum.",
      },
    ],
    drills: ["gap_fill"],
  },
  {
    slug: "levels",
    title: "Support, resistance and the opening range",
    part: "Reading the chart",
    minutes: 8,
    summary: "The levels traders watch, and the first 5 to 15 minutes that set up the day.",
    sections: [
      {
        heading: "Why levels work",
        body: [
          "Support is a price where buyers have shown up before, so price tends to bounce there. Resistance is where sellers have shown up before. Levels work partly because so many traders watch the same ones and put orders there.",
          "The levels day traders watch most: yesterday's high, low and close, the pre-market high and low, the opening range, round numbers like 50.00, and VWAP.",
        ],
      },
      {
        heading: "The opening range",
        body: [
          "The first 5 to 15 minutes after 9:30 are the most active of the day. The high and low of that period form the opening range. A break above the range high on strong volume often starts the morning's move. A break below the low is the bearish version.",
          "The classic opening range breakout (ORB) trade: buy just above the range high, stop back inside the range (often the midpoint or the low), and target at least twice the risk.",
        ],
      },
      {
        heading: "Breakouts that fail",
        body: [
          "Many breakouts fail. Price pokes above the level, triggers buy orders, then falls back inside. Those trapped buyers then sell, which pushes price down faster. This is called a bull trap or failed breakout.",
          "Two rules help: wait for a candle to close above the level instead of buying the first tick through it, and get out if price falls back inside the range. When a broken resistance holds as support on a retest, that's often the best entry.",
        ],
      },
    ],
    example: {
      title: "An opening range breakout",
      lines: [
        "From 9:30 to 9:45 a stock trades between 24.80 and 25.20. Opening range high: 25.20.",
        "At 9:52 a 1-minute candle closes at 25.28 on double the volume. You buy at 25.29.",
        "Stop at the range midpoint, 25.00: risk 0.29 a share. Target 25.87 for 2R.",
        "If price closes back below 25.20, the breakout failed and you exit early, for less than 1R.",
      ],
    },
    terms: [
      { term: "Support", def: "A price where buyers have stepped in before, so falls tend to stop there." },
      { term: "Resistance", def: "A price where sellers have stepped in before, so rises tend to stall there." },
      { term: "Opening range", def: "The high and low of the first 5, 15 or 30 minutes of the session." },
      { term: "ORB", def: "Opening range breakout: trading the break of the opening range's high or low." },
      { term: "Breakout", def: "Price moving through a level that had held it back." },
      { term: "Retest", def: "Price coming back to a level it just broke to see if it holds from the other side." },
      { term: "Bull trap", def: "A breakout that quickly reverses and traps the buyers." },
      { term: "Pre-market high", def: "The highest price traded before 9:30. A common level for gap stocks." },
    ],
    quiz: [
      {
        q: "The opening range is 30.00 to 30.50. Price ticks to 30.52 then closes the minute at 30.40. What happened?",
        options: ["A confirmed breakout", "A failed poke above the range", "A gap up", "A halt"],
        answer: 1,
        why: "It traded through but couldn't close above the level. That's a warning sign, not a confirmation.",
      },
      {
        q: "Where does a typical ORB long put its stop?",
        options: ["Far below the day's low", "Back inside the range, often the midpoint or the low", "Above the entry", "No stop"],
        answer: 1,
        why: "If price falls back inside the range, the breakout idea is wrong.",
      },
      {
        q: "A broken resistance level holds on a retest. What has it become?",
        options: ["A new resistance", "Support", "Irrelevant", "A halt level"],
        answer: 1,
        why: "Old resistance often turns into support once broken. Retests are popular entries.",
      },
    ],
    drills: ["opening_range_breakout", "failed_breakout", "double_bottom"],
  },
  {
    slug: "vwap",
    title: "VWAP and moving averages",
    part: "Reading the chart",
    minutes: 7,
    summary: "The average price paid today, and why so many intraday decisions happen around it.",
    sections: [
      {
        heading: "What VWAP is",
        body: [
          "VWAP is the volume-weighted average price: the average price of every share traded today, weighted by how many shares traded at each price. It resets every morning.",
          "Big funds measure their own buying against VWAP, so they like to buy at or below it. That makes it one of the most watched intraday levels. Above VWAP, the average buyer today is making money. Below it, they're losing.",
        ],
      },
      {
        heading: "Trading around VWAP",
        body: [
          "On a strong day price stays above VWAP, and pullbacks to it get bought. Entering near VWAP gives a natural stop just below it. Buying far above VWAP means a long way to fall if the move pauses.",
          "A VWAP reclaim is when price falls below VWAP and then gets back above it and holds. After a morning sell-off, that's often the first sign buyers are back.",
        ],
      },
      {
        heading: "Moving averages",
        body: [
          "A moving average is the average closing price of the last N candles. The simple moving average (SMA) weights each candle equally. The exponential moving average (EMA) weights recent candles more, so it reacts faster.",
          "Day traders often use the 9 EMA on 1-minute or 5-minute charts as a short-term trend guide: in a strong trend, pullbacks hold near it. Longer averages like the 20 or 50 show the bigger trend. They are lagging: they describe what already happened.",
        ],
      },
    ],
    example: {
      title: "A VWAP pullback",
      lines: [
        "The stock opens at 60.00 and runs to 61.20. VWAP is rising and sits at 60.55.",
        "Price pulls back on falling volume and the 10:20 candle's low is 60.58, just above VWAP. The next candle is green.",
        "Buy 60.70 with a stop at 60.45, just under VWAP. Risk 0.25.",
        "Target the high of the day at 61.20 (2R).",
      ],
    },
    terms: [
      { term: "VWAP", def: "Volume-weighted average price: the average price paid for every share today." },
      { term: "VWAP reclaim", def: "Price moving back above VWAP after being below it, and holding." },
      { term: "SMA", def: "Simple moving average: the plain average of the last N closes." },
      { term: "EMA", def: "Exponential moving average: an average that weights recent closes more." },
      { term: "Lagging indicator", def: "A tool calculated from past prices. It confirms moves rather than predicting them." },
      { term: "Pullback", def: "A temporary move against the trend, often to a level like VWAP or the 9 EMA." },
    ],
    quiz: [
      {
        q: "Price is well above VWAP all morning. Where's the lower-risk long entry?",
        options: ["At the high of the day", "On a pullback near VWAP that holds", "After it falls far below VWAP", "At the close"],
        answer: 1,
        why: "Near VWAP the stop is close and clear. At the highs, the nearest logical stop is far away.",
      },
      {
        q: "Why does VWAP matter to so many traders?",
        options: ["Exchanges set it", "Large funds use it as a benchmark for their own buying and selling", "It predicts earnings", "It's the opening price"],
        answer: 1,
        why: "Funds want to beat VWAP, so their orders cluster around it.",
      },
      {
        q: "What's the difference between an EMA and an SMA?",
        options: ["None", "The EMA weights recent prices more, so it reacts faster", "The SMA uses volume", "The EMA only uses opens"],
        answer: 1,
        why: "Exponential weighting makes the EMA turn sooner when price changes.",
      },
    ],
    drills: ["vwap_pullbacks", "trend_up", "red_to_green"],
  },
  {
    slug: "indicators",
    title: "RSI and MACD: momentum, not magic",
    part: "Reading the chart",
    minutes: 6,
    summary: "The two momentum indicators on Wealthsimple's charts, what they measure, and how traders misuse them.",
    sections: [
      {
        heading: "RSI",
        body: [
          "The relative strength index (RSI) compares the size of recent up moves with recent down moves, usually over 14 candles, on a scale of 0 to 100. Above 70 is called overbought and below 30 oversold.",
          "Overbought doesn't mean \"about to fall\". In a strong trend RSI can stay above 70 for an hour. It's more useful for spotting divergence: price makes a new high but RSI makes a lower high, so the push had less force behind it.",
        ],
      },
      {
        heading: "MACD",
        body: [
          "MACD (moving average convergence divergence) is the 12-period EMA minus the 26-period EMA. A 9-period EMA of that line is the signal line, and the gap between them is drawn as a histogram.",
          "When MACD crosses above its signal line, short-term momentum is turning up. When the histogram shrinks, momentum is fading. Like all moving-average tools, it lags, so crosses often come after much of the move.",
        ],
      },
      {
        heading: "How to use them",
        body: [
          "Use indicators to confirm what price and volume are already telling you, never as the only reason to trade. A setup at a key level with volume, plus momentum agreeing, is stronger than any indicator signal alone.",
        ],
      },
    ],
    example: {
      title: "A bearish divergence",
      lines: [
        "At 10:05 a stock hits 32.00 and RSI reads 78.",
        "At 10:40 it makes a new high at 32.15 but RSI only reaches 64.",
        "Price went higher, but with less force. That's a warning to tighten stops or take some profit, not a signal to bet on a fall.",
      ],
    },
    terms: [
      { term: "Momentum", def: "How fast price is moving and how strongly." },
      { term: "RSI", def: "Relative strength index: a 0 to 100 measure of recent up moves versus down moves." },
      { term: "Overbought / oversold", def: "RSI above 70 / below 30. Describes a strong move, not a guaranteed reversal." },
      { term: "MACD", def: "The 12 EMA minus the 26 EMA, with a 9 EMA signal line. Tracks momentum shifts." },
      { term: "Divergence", def: "Price and an indicator disagreeing, such as a higher price high with a lower RSI high." },
    ],
    quiz: [
      {
        q: "RSI is 82 during a strong morning trend. What does that tell you?",
        options: ["Sell now, it must fall", "The move is strong. It can stay overbought for a while", "The stock is halted", "Volume is low"],
        answer: 1,
        why: "Overbought readings are common in strong trends. They're not a sell signal on their own.",
      },
      {
        q: "Price makes a higher high but RSI makes a lower high. What's that called?",
        options: ["A breakout", "A bearish divergence", "A gap", "A bracket"],
        answer: 1,
        why: "Price and momentum disagree. The push had less force behind it.",
      },
    ],
    drills: ["blow_off_top", "bull_flag"],
  },
  {
    slug: "gaps",
    title: "Gaps: go, fade, fill and red to green",
    part: "Setups",
    minutes: 8,
    summary: "Why stocks open far from yesterday's close, and the four ways the day can play out.",
    sections: [
      {
        heading: "What a gap is",
        body: [
          "A gap is when a stock opens well above or below yesterday's close. It happens because news came out while the market was closed (earnings, a deal, an upgrade or downgrade), or because the whole market moved overnight.",
          "The catalyst matters most. Earnings beats with raised guidance tend to hold. Vague headlines, social media hype and sympathy moves tend to fade.",
        ],
      },
      {
        heading: "Four ways it plays out",
        body: [
          "Gap and go: the gap keeps going in its direction, usually with a strong catalyst and heavy volume. The entry is the first pullback that holds, not the opening print.",
          "Gap and fade: early buyers take profits and the gap shrinks all day. Long trades fail once price loses VWAP.",
          "Gap fill: price travels all the way back to yesterday's close, which acts as a magnet and then often as a level.",
          "Red to green: a stock that gapped down crosses above yesterday's close. Sellers who shorted the gap have to buy back, adding fuel.",
        ],
      },
      {
        heading: "Pre-market clues",
        body: [
          "Before 9:30, look at the pre-market high and low, how much volume traded, and whether the gap held or faded overnight. Gaps that held their pre-market highs on heavy volume are more likely to go.",
        ],
      },
    ],
    example: {
      title: "Red to green",
      lines: [
        "Yesterday's close: 18.00. The stock opens at 17.30, down 3.9%.",
        "It bases at 17.10 for 30 minutes, then climbs and crosses 18.00 at 10:40 on rising volume.",
        "It pulls back to 18.04 and holds. Buy 18.08 with a stop at 17.85. Risk 0.23.",
        "Target 18.55 (2R), near the morning's pre-market high.",
      ],
    },
    terms: [
      { term: "Gap", def: "A difference between yesterday's close and today's open." },
      { term: "Catalyst", def: "The news or event behind a move: earnings, a deal, an upgrade, a product launch." },
      { term: "Gap and go", def: "A gap that keeps moving in its direction after the open." },
      { term: "Gap fade", def: "A gap that shrinks as the day goes on." },
      { term: "Gap fill", def: "Price returning all the way to yesterday's close." },
      { term: "Red to green", def: "A stock that was down on the day moving above yesterday's close." },
      { term: "Pre-market", def: "Trading before 9:30 ET, from as early as 4:00 AM. Thin and volatile." },
    ],
    quiz: [
      {
        q: "Which gap is more likely to hold?",
        options: ["A 6% gap on a big earnings beat with raised guidance", "A 6% gap on a vague social media rumour", "They're equally likely", "Neither ever holds"],
        answer: 0,
        why: "A real, lasting catalyst brings in buyers who keep buying. Rumours fade.",
      },
      {
        q: "What makes a red-to-green move?",
        options: ["The stock closes red", "A stock down on the day moves above yesterday's close", "The spread turns green", "A halt"],
        answer: 1,
        why: "Crossing yesterday's close flips the stock from down to up on the day.",
      },
      {
        q: "On a gap-and-go day, where's the better entry?",
        options: ["The very first trade at 9:30", "The first pullback that holds after the opening push", "At the close", "Before the open with a market order"],
        answer: 1,
        why: "The pullback gives a clear stop. The opening print is the most volatile moment of the day.",
      },
    ],
    drills: ["gap_and_go", "gap_and_fade", "gap_fill", "red_to_green"],
  },
  {
    slug: "trend",
    title: "Trend days, flags and power hour",
    part: "Setups",
    minutes: 7,
    summary: "Riding a move instead of fighting it, and spotting the pause before the next leg.",
    sections: [
      {
        heading: "What a trend is",
        body: [
          "An uptrend is a series of higher highs and higher lows. A downtrend is lower highs and lower lows. On a trend day price stays on one side of VWAP almost the whole session.",
          "Because Paper Hands, like Wealthsimple, doesn't allow short selling, you only profit from up moves. On a downtrend day the right trade is often no trade.",
        ],
      },
      {
        heading: "Flags",
        body: [
          "A bull flag forms after a sharp move up (the pole). Price then drifts sideways or slightly down in a tight range on lighter volume (the flag). That pause lets the stock catch its breath. A break above the flag's high on rising volume often starts the next leg.",
          "The flag's low gives a tight, logical stop. If the flag drops too deep (more than half the pole) or volume is heavy on the way down, it's not a flag.",
        ],
      },
      {
        heading: "Power hour",
        body: [
          "The last hour (3:00 to 4:00 ET) often brings a second wave of volume as funds finish their orders and day traders close positions. Breaks of the day's high or low after 3 PM can move quickly. Remember that day trades must be closed by the end of the session.",
        ],
      },
    ],
    example: {
      title: "A bull flag",
      lines: [
        "From 9:30 to 9:45 the stock runs from 12.00 to 12.60 on heavy volume (the pole).",
        "For 25 minutes it drifts between 12.40 and 12.55 on half the volume (the flag).",
        "At 10:12 it breaks 12.55 on a volume surge. Buy 12.57, stop 12.38 under the flag. Risk 0.19.",
        "A common target is the pole's length added to the breakout: about 13.15.",
      ],
    },
    terms: [
      { term: "Uptrend", def: "A series of higher highs and higher lows." },
      { term: "Downtrend", def: "A series of lower highs and lower lows." },
      { term: "Trend day", def: "A day that moves mostly in one direction, staying on one side of VWAP." },
      { term: "Bull flag", def: "A sharp rise followed by a tight, low-volume pause, before the next leg up." },
      { term: "Consolidation", def: "Price moving sideways in a tight range while the market decides." },
      { term: "Power hour", def: "The last trading hour, 3:00 to 4:00 ET, when volume often picks up." },
      { term: "Short selling", def: "Selling borrowed shares to profit from a fall. Not offered on Wealthsimple." },
    ],
    quiz: [
      {
        q: "What makes a bull flag?",
        options: ["A slow climb on falling volume", "A sharp rise, then a tight, low-volume pause", "A gap down", "A halt"],
        answer: 1,
        why: "The pole is the strong move. The flag is the quiet pause before the next leg.",
      },
      {
        q: "The stock makes lower highs and lower lows below VWAP all day. What's a sensible plan in a long-only account?",
        options: ["Buy every dip", "Stand aside, or only a small, quick bounce trade", "Double your size", "Short it"],
        answer: 1,
        why: "Buying dips in a downtrend fights the market. Not trading is a valid choice.",
      },
    ],
    drills: ["bull_flag", "power_hour", "sell_off", "vwap_pullbacks"],
  },
  {
    slug: "reversals",
    title: "Reversals and traps",
    part: "Setups",
    minutes: 8,
    summary: "V bottoms, double bottoms, dead cat bounces and blow-off tops: when a move is ending, and when it only looks like it.",
    sections: [
      {
        heading: "Don't catch a falling knife",
        body: [
          "Buying a stock while it's falling fast, hoping it has hit the bottom, is called catching a falling knife. Stocks that fall hard often keep falling. Wait for proof that sellers are done: a higher low, a move back above VWAP, or a break of a lower high.",
          "A capitulation (or selling climax) is a final burst of panic selling on huge volume, often with a long lower wick. It can mark the low, but only the next few candles confirm it.",
        ],
      },
      {
        heading: "Bottoms",
        body: [
          "A V bottom is a sharp drop followed by an equally sharp recovery. The entry is the first higher low after the turn, not the low itself.",
          "A double bottom is two tests of the same low with a bounce between them. If sellers can't push below the low the second time, buyers often take control. The break above the bounce high confirms it.",
        ],
      },
      {
        heading: "Traps at the top",
        body: [
          "A dead cat bounce is a sharp bounce inside a strong downtrend, often after bad news, that fails and rolls over to new lows. Bounces into VWAP from far below often stall there.",
          "A blow-off top is the opposite: a stock that's already up a lot goes vertical, with candles getting bigger and volume exploding, then reverses hard. Buying late in a vertical move gives the worst reward to risk of any entry.",
        ],
      },
    ],
    example: {
      title: "A double bottom",
      lines: [
        "The stock falls to 44.10 by 10:00, bounces to 44.80, then falls back to 44.15 at 11:00 on lighter volume.",
        "Lighter volume on the second test means sellers are tiring.",
        "Buy 44.30 as it turns up, stop 44.00 under both lows. Risk 0.30.",
        "Add confidence (or size) only when it breaks 44.80, the bounce high.",
      ],
    },
    terms: [
      { term: "Reversal", def: "A change in the direction of the trend." },
      { term: "Falling knife", def: "A stock dropping fast. Buying it before it stabilises is risky." },
      { term: "Capitulation", def: "A final burst of panic selling on very high volume, sometimes marking a low." },
      { term: "V bottom", def: "A sharp drop followed by a sharp recovery." },
      { term: "Double bottom", def: "Two tests of the same low that hold, often followed by a move up." },
      { term: "Higher low", def: "A pullback that stops above the previous low. The first sign of a possible uptrend." },
      { term: "Dead cat bounce", def: "A short-lived bounce in a falling stock that fails and makes new lows." },
      { term: "Blow-off top", def: "A vertical, high-volume run that ends in a sharp reversal." },
      { term: "Parabolic", def: "A move that keeps accelerating, with each candle bigger than the last." },
    ],
    quiz: [
      {
        q: "A stock has dropped 5% in 15 minutes on no news. When's the safer time to buy?",
        options: ["Right now, it must be the low", "After a higher low and a move back above VWAP", "Never buy anything that fell", "At the close"],
        answer: 1,
        why: "Proof that sellers are done comes after the low, not at it.",
      },
      {
        q: "A stock gapped down 9% on bad news, bounced 5%, and is stalling at VWAP. What's the risk?",
        options: ["It's a dead cat bounce and can roll over to new lows", "It will be halted", "None, it has reversed", "The spread will close"],
        answer: 0,
        why: "Bounces after bad-news gaps often fail at VWAP. Take profits quickly if you're in.",
      },
      {
        q: "Why is buying the vertical part of a blow-off top so dangerous?",
        options: ["The fees are higher", "The logical stop is far away and reversals are violent", "It's not allowed", "Volume is too low"],
        answer: 1,
        why: "Late entries in parabolic moves have a huge distance to the stop and little room to the top.",
      },
    ],
    drills: ["v_bottom", "double_bottom", "dead_cat_bounce", "blow_off_top"],
  },
  {
    slug: "news",
    title: "News, volatility and halts",
    part: "Setups",
    minutes: 8,
    summary: "Why spreads widen and stops slip when news hits, how trading halts work, and how to size for it.",
    sections: [
      {
        heading: "Volatility changes everything",
        body: [
          "Volatility is how much and how fast price moves. When news hits, market makers widen their spreads and pull their size from Level 2, so there's less liquidity exactly when everyone wants to trade. Market orders and stops slip much more than usual.",
          "In volatile conditions, trade smaller, prefer limit orders for entries, and widen your stop only if you reduce size to keep the same dollar risk.",
        ],
      },
      {
        heading: "Trading halts",
        body: [
          "US stocks have price bands under the limit up, limit down (LULD) rules. For large stocks the band is usually 5% from the average price of the last 5 minutes. For most others it's 10%, and 20% for stocks under $3. The bands are doubled in the first 15 minutes and the last 25 minutes of the day.",
          "If price can't trade back inside the band within 15 seconds, the stock is paused for at least 5 minutes. It then reopens with an auction, often far from the last price. Your stop can't fill during a halt, so it fills wherever the stock reopens.",
          "Exchanges can also halt a stock pending news. And if the whole S&P 500 falls 7%, 13% or 20%, market-wide circuit breakers stop all trading.",
        ],
      },
      {
        heading: "Low-float stocks and squeezes",
        body: [
          "The float is the number of shares available to trade. Low-float stocks (often under 20 million shares) can move 20% or more in minutes on news, because a small amount of buying overwhelms the few shares for sale.",
          "A short squeeze happens when traders who bet against a stock are forced to buy it back as it rises, pushing it higher still. These are the most exciting and the most dangerous days. Size so that a halt against you won't hurt your account.",
        ],
      },
    ],
    example: {
      title: "A halt through your stop",
      lines: [
        "You own 1,000 shares of a $6 biotech at 6.00 with a stop at 5.85. Planned risk: $150.",
        "Trial results come out. The stock drops 10% in seconds and is halted at 5.40.",
        "Five minutes later it reopens at 4.80. Your stop fills at 4.78.",
        "Loss: $1,220, more than 8 times your plan. With 200 shares, the same day costs $244.",
      ],
    },
    terms: [
      { term: "Volatility", def: "How much and how quickly price moves." },
      { term: "Trading halt", def: "A pause in trading in one stock, for news or because price moved too fast." },
      { term: "LULD", def: "Limit up, limit down: the rules that pause a stock for 5 minutes when it moves past its price band." },
      { term: "Circuit breaker", def: "A market-wide halt when the S&P 500 falls 7%, 13% or 20% in a day." },
      { term: "Float", def: "The number of shares available for the public to trade." },
      { term: "Low float", def: "A small number of tradable shares, which makes big, fast moves more likely." },
      { term: "Short squeeze", def: "A fast rise as short sellers are forced to buy back shares." },
      { term: "Gap risk", def: "The risk that price jumps past your stop, so it fills much worse than planned." },
    ],
    quiz: [
      {
        q: "Your stock is halted and reopens 12% below your stop. Where does your stop fill?",
        options: ["At your stop price", "Near the reopening price", "It's cancelled", "At yesterday's close"],
        answer: 1,
        why: "A stop becomes a market order. During a halt nothing trades, so it fills at the reopening price.",
      },
      {
        q: "News hits and the spread widens from 1 cent to 15 cents. What's the sensible change?",
        options: ["Use bigger market orders", "Trade smaller and use limit orders", "Remove your stop", "Nothing"],
        answer: 1,
        why: "Wide spreads and thin depth make market orders expensive. Smaller size limits the damage.",
      },
      {
        q: "What best protects you from gap risk?",
        options: ["A tighter stop", "Smaller position size", "A stop limit", "Watching more closely"],
        answer: 1,
        why: "A stop can't protect you from a gap. Only size limits how much a gap can cost.",
      },
    ],
    drills: ["news_spike", "halt", "earnings_gap_down", "low_float_squeeze"],
  },
  {
    slug: "psychology",
    title: "Trading psychology and when not to trade",
    part: "The trader",
    minutes: 7,
    summary: "Revenge trading, overtrading, FOMO and cutting winners short. Your recaps will show you which ones you do.",
    sections: [
      {
        heading: "The usual mistakes",
        body: [
          "FOMO (fear of missing out) makes you chase a stock that's already moved, with a far stop. Revenge trading is jumping back in right after a loss to win it back, usually bigger and without a plan. Both turn small losses into big ones.",
          "Overtrading is taking trades that aren't your setups because you're bored or want action. Choppy, low-volume periods, especially around lunch, are where most overtrading losses happen.",
          "Cutting winners short and letting losers run is the most common pattern of all. It feels good to lock in a win and bad to take a loss, so people do the opposite of what makes money.",
        ],
      },
      {
        heading: "Rules that help",
        body: [
          "Write the plan before the entry: setup, stop, target. Move a stop only in the direction of your trade, never further away. Stop for the day after hitting your daily loss limit or your maximum number of trades.",
          "Most days are range days. Being flat during chop is a position. Many professional day traders make most of their money in the first hour and the last hour.",
        ],
      },
      {
        heading: "Use your journal",
        body: [
          "Paper Hands grades every trade on process, not profit: did you have a plan, a stop, the right size, and did you follow your exit? A losing trade that followed the plan is a good trade. A winning trade that broke the rules is a bad habit being rewarded.",
        ],
      },
    ],
    example: {
      title: "How revenge trading compounds",
      lines: [
        "Trade 1: planned stop hit, −1R (−$250). That's fine and normal.",
        "Trade 2, two minutes later, double size, no stop written: −2.5R (−$625).",
        "Trade 3, chasing to win it back: −1.8R (−$450).",
        "One normal loss became −$1,325, more than 5% of the account. A daily loss limit of 3% would have stopped it after trade 2.",
      ],
    },
    terms: [
      { term: "FOMO", def: "Fear of missing out: chasing a move that has already happened." },
      { term: "Revenge trading", def: "Trading to win back a loss right away, usually bigger and without a plan." },
      { term: "Overtrading", def: "Taking trades outside your plan out of boredom or the urge to act." },
      { term: "Tilt", def: "An emotional state where you stop following your rules." },
      { term: "Chop", def: "Sideways, directionless price action where breakouts keep failing." },
      { term: "Process grade", def: "Judging a trade by whether you followed the plan, not by whether it made money." },
    ],
    quiz: [
      {
        q: "You lose 1R on a planned trade. What's the best next step?",
        options: ["Immediately trade again with double size", "Log it and wait for your next real setup", "Move your stops wider", "Turn off your daily loss limit"],
        answer: 1,
        why: "A planned 1R loss is a normal cost of trading. The damage comes from what you do next.",
      },
      {
        q: "It's 12:30 and price has been chopping in a 20-cent range for an hour. What does the playbook say?",
        options: ["Trade every break", "Stay flat, or only trade a clear break with volume", "Double size to make it worth it", "Use market orders"],
        answer: 1,
        why: "Lunch chop produces lots of false signals. Doing nothing is a position.",
      },
      {
        q: "A trade with no stop happened to make +3R. How should you grade it?",
        options: ["A great trade", "A rule break that got lucky", "It doesn't matter", "A reason to drop stops"],
        answer: 1,
        why: "Rewarding rule breaks builds habits that eventually cause a large loss.",
      },
    ],
    drills: ["range", "lunch_chop", "failed_breakout"],
  },
  {
    slug: "playbook",
    title: "Building your playbook",
    part: "The trader",
    minutes: 5,
    summary: "Use your journal stats to keep the setups that work for you and drop the rest.",
    sections: [
      {
        heading: "A playbook is a short list",
        body: [
          "A playbook is the handful of setups you trade, written down: what the setup looks like, where you enter, where the stop goes, where you take profit, and when you don't take it. Most consistent traders trade two or three setups very well.",
          "Every trade in Paper Hands is tagged with a setup. After 30 or more trades per setup, the journal shows your win rate, average R and expectancy for each one.",
        ],
      },
      {
        heading: "Keep, fix or drop",
        body: [
          "Keep setups with positive expectancy. Look closely at ones with a good win rate but small wins: you may be exiting too early. Drop setups that are negative after a fair sample.",
          "Then practise the keepers on purpose. Pick practice days that drill them, and use blind replays to test whether you can spot them without knowing what's coming.",
        ],
      },
      {
        heading: "When to go live",
        body: [
          "A reasonable bar before risking real money: at least 100 paper trades, positive expectancy across them, a process grade of B or better on most trades, and no days that broke your loss limit. Even then, start with a small fraction of your planned size.",
        ],
      },
    ],
    terms: [
      { term: "Playbook", def: "Your written list of setups with exact entry, stop, target and skip rules." },
      { term: "Setup", def: "A repeatable pattern you trade, such as an opening range breakout or a VWAP pullback." },
      { term: "Sample size", def: "How many trades your stats are based on. Small samples are mostly luck." },
      { term: "Edge", def: "A setup with positive expectancy over many trades." },
    ],
    quiz: [
      {
        q: "A setup wins 65% of the time but averages −0.1R. What's likely happening?",
        options: ["It's a great setup", "Winners are cut too short compared with the losers", "Not enough fees", "The stats are wrong"],
        answer: 1,
        why: "A high win rate with negative expectancy usually means small wins and full-size losses.",
      },
      {
        q: "How many trades before trusting a setup's stats?",
        options: ["3", "10", "30 or more", "1"],
        answer: 2,
        why: "Below about 30 trades, luck dominates the numbers.",
      },
    ],
    drills: [],
  },
];

export const LESSON_PARTS: Lesson["part"][] = ["Foundations", "Reading the chart", "Setups", "The trader"];

export function lessonBySlug(slug: string): Lesson | undefined {
  return LESSONS.find((l) => l.slug === slug);
}

/** Every term from every lesson, alphabetically, with the lesson it's taught in. */
export function glossary(): (Term & { lesson: Lesson })[] {
  return LESSONS.flatMap((lesson) => lesson.terms.map((t) => ({ ...t, lesson }))).sort((a, b) => a.term.localeCompare(b.term));
}
