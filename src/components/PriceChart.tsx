"use client";

import { useEffect, useRef } from "react";
import {
  CandlestickSeries,
  ColorType,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type SeriesType,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Bar } from "@/engine/types";
import { nyTime } from "@/lib/format";

export interface ChartLine {
  price: number;
  title: string;
  kind: "entry" | "stop" | "target" | "order";
}

interface Props {
  bars: Bar[];
  vwap?: { t: number; v: number }[];
  ema?: { t: number; v: number }[];
  sma?: { t: number; v: number }[];
  /** A lower pane: RSI or MACD. */
  osc?: { kind: "rsi"; points: { t: number; v: number }[] } | { kind: "macd"; points: { t: number; macd: number; signal: number; hist: number }[] };
  style: "candles" | "line";
  showVolume: boolean;
  lines: ChartLine[];
  theme: string;
  onPriceClick?: (price: number) => void;
}

const sec = (t: number) => Math.floor(t / 1000) as UTCTimestamp;

function css(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function PriceChart({ bars, vwap, ema, sma, osc, style, showVolume, lines, theme, onPriceClick }: Props) {
  const oscKind = osc?.kind;
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const main = useRef<ISeriesApi<SeriesType> | null>(null);
  const volume = useRef<ISeriesApi<"Histogram"> | null>(null);
  const vwapSeries = useRef<ISeriesApi<"Line"> | null>(null);
  const emaSeries = useRef<ISeriesApi<"Line"> | null>(null);
  const smaSeries = useRef<ISeriesApi<"Line"> | null>(null);
  const oscA = useRef<ISeriesApi<"Line"> | null>(null);
  const oscB = useRef<ISeriesApi<"Line"> | null>(null);
  const oscHist = useRef<ISeriesApi<"Histogram"> | null>(null);
  const priceLines = useRef<IPriceLine[]>([]);
  const clickRef = useRef(onPriceClick);
  clickRef.current = onPriceClick;
  const fitted = useRef(false);

  // Create the chart once per style and theme.
  useEffect(() => {
    if (!el.current) return;
    const text = css("--muted");
    const line = css("--line");
    const up = css("--up");
    const down = css("--down");
    const c = createChart(el.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: text, fontFamily: "inherit", attributionLogo: true },
      grid: { vertLines: { color: line }, horzLines: { color: line } },
      rightPriceScale: { borderColor: line },
      timeScale: {
        borderColor: line,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        tickMarkFormatter: (time: number) => nyTime(time * 1000),
      },
      localization: { timeFormatter: (time: number) => nyTime(time * 1000) },
      crosshair: { mode: 0 },
    });
    main.current =
      style === "candles"
        ? c.addSeries(CandlestickSeries, { upColor: up, downColor: down, borderVisible: false, wickUpColor: up, wickDownColor: down })
        : c.addSeries(LineSeries, { color: css("--text"), lineWidth: 2 });
    volume.current = c.addSeries(HistogramSeries, { priceScaleId: "vol", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false });
    c.priceScale("vol").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    main.current.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.22 } });
    vwapSeries.current = c.addSeries(LineSeries, { color: "#5b8def", lineWidth: 2, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, title: "VWAP" });
    emaSeries.current = c.addSeries(LineSeries, { color: css("--faint"), lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, title: "EMA 9" });
    smaSeries.current = c.addSeries(LineSeries, { color: "#c58b2b", lineWidth: 1, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, title: "SMA 20" });
    oscA.current = oscB.current = oscHist.current = null;
    if (oscKind) {
      const plain = { lastValueVisible: true, priceLineVisible: false, crosshairMarkerVisible: false } as const;
      if (oscKind === "rsi") {
        oscA.current = c.addSeries(
          LineSeries,
          { ...plain, color: "#8e6cd8", lineWidth: 2, title: "RSI 14", autoscaleInfoProvider: () => ({ priceRange: { minValue: 0, maxValue: 100 } }) },
          1,
        );
        for (const level of [70, 30]) oscA.current.createPriceLine({ price: level, color: line, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false, title: "" });
      } else {
        oscHist.current = c.addSeries(HistogramSeries, { lastValueVisible: false, priceLineVisible: false }, 1);
        oscA.current = c.addSeries(LineSeries, { ...plain, color: "#5b8def", lineWidth: 2, title: "MACD" }, 1);
        oscB.current = c.addSeries(LineSeries, { ...plain, color: "#c58b2b", lineWidth: 1, title: "Signal" }, 1);
      }
      c.panes()[1]?.setHeight(110);
    }
    c.subscribeClick((p) => {
      if (!p.point || !main.current) return;
      const price = main.current.coordinateToPrice(p.point.y);
      if (price !== null && clickRef.current) clickRef.current(Math.round(price * 100) / 100);
    });
    chart.current = c;
    fitted.current = false;
    priceLines.current = [];
    return () => {
      c.remove();
      chart.current = null;
    };
  }, [style, theme, oscKind]);

  // Push data.
  useEffect(() => {
    if (!main.current || !volume.current) return;
    const up = css("--up");
    const down = css("--down");
    if (style === "candles") {
      main.current.setData(bars.map((b) => ({ time: sec(b.t), open: b.o, high: b.h, low: b.l, close: b.c })));
    } else {
      main.current.setData(bars.map((b) => ({ time: sec(b.t), value: b.c })));
    }
    volume.current.setData(
      showVolume ? bars.map((b) => ({ time: sec(b.t), value: b.v, color: (b.c >= b.o ? up : down) + "55" })) : [],
    );
    vwapSeries.current?.setData((vwap ?? []).map((p) => ({ time: sec(p.t), value: p.v })));
    emaSeries.current?.setData((ema ?? []).map((p) => ({ time: sec(p.t), value: p.v })));
    smaSeries.current?.setData((sma ?? []).map((p) => ({ time: sec(p.t), value: p.v })));
    if (osc?.kind === "rsi") oscA.current?.setData(osc.points.map((p) => ({ time: sec(p.t), value: p.v })));
    if (osc?.kind === "macd") {
      oscA.current?.setData(osc.points.map((p) => ({ time: sec(p.t), value: p.macd })));
      oscB.current?.setData(osc.points.map((p) => ({ time: sec(p.t), value: p.signal })));
      oscHist.current?.setData(osc.points.map((p) => ({ time: sec(p.t), value: p.hist, color: (p.hist >= 0 ? up : down) + "88" })));
    }
    if (!fitted.current && bars.length && chart.current) {
      // Keep the newest bar near the right edge, like a live chart. The chart
      // keeps this offset as bars arrive, unless you scroll back in time.
      chart.current.timeScale().applyOptions({ barSpacing: 9, rightOffset: 8 });
      chart.current.timeScale().scrollToRealTime();
      fitted.current = true;
    }
  }, [bars, vwap, ema, sma, osc, style, showVolume, theme]);

  // Order lines: entry, stop, target and working orders.
  useEffect(() => {
    const s = main.current;
    if (!s) return;
    priceLines.current.forEach((l) => s.removePriceLine(l));
    const colour = { entry: css("--text"), stop: css("--down"), target: css("--up"), order: css("--muted") };
    priceLines.current = lines
      .filter((l) => Number.isFinite(l.price))
      .map((l) =>
        s.createPriceLine({
          price: l.price,
          color: colour[l.kind],
          lineWidth: 1,
          lineStyle: l.kind === "entry" ? LineStyle.Solid : LineStyle.Dashed,
          axisLabelVisible: true,
          title: l.title,
        }),
      );
  }, [lines, style, theme, oscKind]);

  return <div ref={el} className="w-full h-full" role="img" aria-label="Price chart. Click a price to put it in the order ticket." />;
}
