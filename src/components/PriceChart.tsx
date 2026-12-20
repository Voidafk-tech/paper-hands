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

export function PriceChart({ bars, vwap, ema, style, showVolume, lines, theme, onPriceClick }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const main = useRef<ISeriesApi<SeriesType> | null>(null);
  const volume = useRef<ISeriesApi<"Histogram"> | null>(null);
  const vwapSeries = useRef<ISeriesApi<"Line"> | null>(null);
  const emaSeries = useRef<ISeriesApi<"Line"> | null>(null);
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
  }, [style, theme]);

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
    if (!fitted.current && bars.length && chart.current) {
      // Keep the newest bar near the right edge, like a live chart. The chart
      // keeps this offset as bars arrive, unless you scroll back in time.
      chart.current.timeScale().applyOptions({ barSpacing: 9, rightOffset: 8 });
      chart.current.timeScale().scrollToRealTime();
      fitted.current = true;
    }
  }, [bars, vwap, ema, style, showVolume, theme]);

  // Order lines: entry, stop, target and working orders.
  useEffect(() => {
    const s = main.current;
    if (!s) return;
    priceLines.current.forEach((l) => s.removePriceLine(l));
    const colour = { entry: css("--text"), stop: css("--down"), target: css("--up"), order: css("--muted") };
    priceLines.current = lines.map((l) =>
      s.createPriceLine({
        price: l.price,
        color: colour[l.kind],
        lineWidth: 1,
        lineStyle: l.kind === "entry" ? LineStyle.Solid : LineStyle.Dashed,
        axisLabelVisible: true,
        title: l.title,
      }),
    );
  }, [lines, style, theme]);

  return <div ref={el} className="w-full h-full" role="img" aria-label="Price chart. Click a price to put it in the order ticket." />;
}
