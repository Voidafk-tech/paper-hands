"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { PaperEngine, initialState } from "@/engine/engine";
import { barsToTicks } from "@/engine/market";
import { DEFAULT_SETTINGS, type EngineState, type Settings, type Tick } from "@/engine/types";
import { loadSession, revealLabel, symbolFor, type LoadedSession, type SessionSpec } from "./scenarios";

export type Theme = "dark" | "light";
export type Speed = 1 | 5 | 30 | 120;

export interface SessionMeta {
  session: number;
  label: string;
  title: string;
  endedAt: number;
}

interface PersistedState {
  engine: EngineState;
  journal: Record<string, { note: string }>;
  sessions: Record<number, SessionMeta>;
  theme: Theme;
  /** Best quiz score per lesson. */
  lessons: Record<string, { score: number; total: number; at: number }>;
  /** The replay in progress, so a page reload can pick it up again. */
  active?: { spec: SessionSpec; cursor: number };
}

interface ReplayState {
  loaded?: LoadedSession;
  ticks: Tick[];
  cursor: number;
  playing: boolean;
  speed: Speed;
  status: "idle" | "loading" | "ready" | "ended" | "error";
  error?: string;
  /** Bumped on every engine change, so components re-render. */
  version: number;
}

interface Actions {
  withEngine: (fn: (e: PaperEngine, tick: Tick) => void) => void;
  start: (spec: SessionSpec) => Promise<void>;
  resume: () => Promise<void>;
  advance: (ticks: number) => void;
  setPlaying: (p: boolean) => void;
  setSpeed: (s: Speed) => void;
  endSession: () => void;
  quitSession: () => void;
  setNote: (tradeId: string, note: string) => void;
  setTheme: (t: Theme) => void;
  resetAccount: (settings: Settings) => void;
  updateSettings: (change: Partial<Settings>) => void;
  saveQuiz: (slug: string, score: number, total: number) => void;
}

export type Store = PersistedState & ReplayState & Actions;

/** localStorage writes are throttled, because the replay changes state many times a second. */
function throttledStorage(ms = 1500): StateStorage {
  let pending: { name: string; value: string } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (pending) localStorage.setItem(pending.name, pending.value);
    pending = undefined;
    timer = undefined;
  };
  if (typeof window !== "undefined") window.addEventListener("beforeunload", flush);
  return {
    getItem: (name) => localStorage.getItem(name),
    setItem: (name, value) => {
      pending = { name, value };
      if (!timer) timer = setTimeout(flush, ms);
    },
    removeItem: (name) => localStorage.removeItem(name),
  };
}

export const useStore = create<Store>()(
  persist(
    (set, get) => {
      const commit = (e: PaperEngine, extra: Partial<Store> = {}) =>
        set((s) => ({ engine: { ...e.state }, version: s.version + 1, ...extra }));

      return {
        engine: initialState(DEFAULT_SETTINGS),
        journal: {},
        sessions: {},
        theme: "dark",
        lessons: {},
        ticks: [],
        cursor: -1,
        playing: false,
        speed: 5,
        status: "idle",
        version: 0,

        withEngine: (fn) => {
          const { ticks, cursor, engine } = get();
          const tick = ticks[cursor];
          if (!tick) return;
          const e = new PaperEngine(engine);
          fn(e, tick);
          commit(e);
        },

        start: async (spec) => {
          set({ status: "loading", error: undefined, playing: false });
          try {
            const loaded = await loadSession(spec);
            const ticks = barsToTicks(loaded.bars);
            const e = new PaperEngine(get().engine);
            // Show the first bar, so there is a price to trade from.
            for (let i = 0; i < 6 && i < ticks.length; i++) e.onTick(symbolFor(spec), ticks[i]);
            commit(e, { loaded, ticks, cursor: Math.min(5, ticks.length - 1), status: "ready", active: { spec, cursor: 5 } });
          } catch (err) {
            set({ status: "error", error: err instanceof Error ? err.message : "Couldn't start the session." });
          }
        },

        resume: async () => {
          const { active } = get();
          if (!active || get().loaded) return;
          set({ status: "loading" });
          try {
            const loaded = await loadSession(active.spec);
            const ticks = barsToTicks(loaded.bars);
            set({ loaded, ticks, cursor: Math.min(active.cursor, ticks.length - 1), status: "ready" });
          } catch (err) {
            set({ status: "error", error: err instanceof Error ? err.message : "Couldn't resume the session." });
          }
        },

        advance: (n) => {
          const { ticks, cursor, loaded, engine, status } = get();
          if (!loaded || status !== "ready") return;
          const e = new PaperEngine(engine);
          const symbol = symbolFor(loaded.spec);
          const end = Math.min(ticks.length - 1, cursor + n);
          for (let i = cursor + 1; i <= end; i++) e.onTick(symbol, ticks[i]);
          commit(e, { cursor: end, active: { spec: loaded.spec, cursor: end } });
          if (end >= ticks.length - 1) get().endSession();
        },

        setPlaying: (playing) => set({ playing }),
        setSpeed: (speed) => set({ speed }),

        endSession: () => {
          const { loaded, engine, ticks, cursor, sessions } = get();
          if (!loaded) return;
          const e = new PaperEngine(engine);
          const session = e.state.session;
          const last = ticks[cursor];
          if (last) e.flattenAtClose(symbolFor(loaded.spec), last);
          e.endSession(last?.t ?? Date.now());
          const meta: SessionMeta = { session, label: revealLabel(loaded.spec), title: loaded.title, endedAt: Date.now() };
          commit(e, { status: "ended", playing: false, active: undefined, sessions: { ...sessions, [session]: meta } });
        },

        quitSession: () => set({ loaded: undefined, ticks: [], cursor: -1, status: "idle", playing: false, active: undefined }),

        setNote: (tradeId, note) => set((s) => ({ journal: { ...s.journal, [tradeId]: { note } } })),
        setTheme: (theme) => set({ theme }),
        saveQuiz: (slug, score, total) =>
          set((s) => {
            const prev = s.lessons[slug];
            if (prev && prev.score >= score) return {};
            return { lessons: { ...s.lessons, [slug]: { score, total, at: Date.now() } } };
          }),
        updateSettings: (change) =>
          set((s) => ({ engine: { ...s.engine, settings: { ...s.engine.settings, ...change } }, version: s.version + 1 })),
        resetAccount: (settings) =>
          set((s) => ({
            engine: initialState(settings),
            journal: {},
            sessions: {},
            active: undefined,
            loaded: undefined,
            ticks: [],
            cursor: -1,
            status: "idle",
            playing: false,
            version: s.version + 1,
          })),
      };
    },
    {
      name: "paper-hands",
      version: 2,
      storage: createJSONStorage(() => throttledStorage()),
      partialize: (s) => ({ engine: s.engine, journal: s.journal, sessions: s.sessions, theme: s.theme, lessons: s.lessons, active: s.active }),
      migrate: (persisted, version) => {
        const p = persisted as Partial<PersistedState>;
        // v2: FINRA retired the pattern day trader rule in June 2026, so it's now opt-in.
        if (version < 2 && p.engine) p.engine = { ...p.engine, pdtFlagged: false, settings: { ...p.engine.settings, pdtEnabled: false } };
        return { ...p, lessons: p.lessons ?? {} } as PersistedState;
      },
    },
  ),
);

export function currentTick(s: Store): Tick | undefined {
  return s.ticks[s.cursor];
}
