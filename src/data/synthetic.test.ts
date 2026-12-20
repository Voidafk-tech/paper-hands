import { describe, expect, it } from "vitest";
import { SCENARIOS, SCENARIO_IDS, simulateScenario } from "./synthetic";
import { LESSONS, lessonBySlug } from "@/lib/lessons";

describe("practice scenarios", () => {
  it.each(SCENARIO_IDS)("%s builds a valid trading day that follows its pattern", (id) => {
    for (const seed of [1, 42, 99_999]) {
      const { bars, prevClose } = simulateScenario(id, seed);
      const def = SCENARIOS[id];
      expect(bars.length).toBe(390 - ("halt" in def ? def.halt.minutes : 0));
      for (const b of bars) {
        expect(b.h).toBeGreaterThanOrEqual(Math.max(b.o, b.c));
        expect(b.l).toBeLessThanOrEqual(Math.min(b.o, b.c));
        expect(b.l).toBeGreaterThan(0);
        expect(b.v).toBeGreaterThan(0);
      }
      // The open gap and the day's net move land near the design.
      const gap = ((bars[0].o - prevClose) / prevClose) * 100;
      expect(Math.abs(gap - def.gapPct)).toBeLessThanOrEqual(Math.abs(def.gapPct) * 0.2 + 0.05);
      const endPct = ((bars[bars.length - 1].c - bars[0].o) / bars[0].o) * 100;
      const designed = def.path[def.path.length - 1][1];
      expect(Math.abs(endPct - designed)).toBeLessThan(Math.abs(designed) * 0.3 + 2.5 * (("noise" in def && def.noise) || 1));
    }
  });

  it("pauses trading during a halt and reopens with a gap", () => {
    const { bars } = simulateScenario("halt", 7);
    const gapIdx = bars.findIndex((b, i) => i > 0 && b.t - bars[i - 1].t > 60_000);
    expect(gapIdx).toBeGreaterThan(0);
    expect(bars[gapIdx].t - bars[gapIdx - 1].t).toBe(6 * 60_000);
    expect(Math.abs(bars[gapIdx].o - bars[gapIdx - 1].c) / bars[gapIdx - 1].c).toBeGreaterThan(0.01);
  });

  it("is deterministic for a seed", () => {
    expect(simulateScenario("bull_flag", 5)).toEqual(simulateScenario("bull_flag", 5));
  });

  it("links every scenario and drill to a real lesson", () => {
    for (const id of SCENARIO_IDS) expect(lessonBySlug(SCENARIOS[id].lesson)).toBeDefined();
    for (const l of LESSONS) {
      for (const d of l.drills) expect(SCENARIOS[d]).toBeDefined();
      for (const q of l.quiz) expect(q.answer).toBeLessThan(q.options.length);
    }
  });
});
