import { describe, expect, it } from "vitest";
import type { Bar } from "@/engine/types";
import { macd, rsi, sma } from "./indicators";

const bars = (closes: number[]): Bar[] => closes.map((c, i) => ({ t: i * 60_000, o: c, h: c, l: c, c, v: 100 }));

describe("indicators", () => {
  it("averages the last N closes", () => {
    expect(sma(bars([1, 2, 3, 4, 5]), 3).map((p) => p.v)).toEqual([2, 3, 4]);
  });

  it("reads 100 when price only rises, and about 50 when moves balance", () => {
    expect(rsi(bars(Array.from({ length: 20 }, (_, i) => 10 + i)), 14).at(-1)!.v).toBe(100);
    const zigzag = bars(Array.from({ length: 40 }, (_, i) => (i % 2 ? 11 : 10)));
    expect(rsi(zigzag, 14).at(-1)!.v).toBeGreaterThan(40);
    expect(rsi(zigzag, 14).at(-1)!.v).toBeLessThan(60);
  });

  it("turns MACD positive in an uptrend", () => {
    const m = macd(bars(Array.from({ length: 60 }, (_, i) => 10 + i * 0.1)));
    expect(m.at(-1)!.macd).toBeGreaterThan(0);
    expect(m[0].macd).toBe(0);
  });
});
