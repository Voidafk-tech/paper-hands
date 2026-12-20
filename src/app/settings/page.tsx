"use client";

import { useState } from "react";
import { usdAccountConversionFeePct } from "@/engine/engine";
import { DEFAULT_SETTINGS, type Settings } from "@/engine/types";
import { useStore } from "@/lib/store";

export default function SettingsPage() {
  const current = useStore((s) => s.engine.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const resetAccount = useStore((s) => s.resetAccount);
  const [draft, setDraft] = useState<Settings>(current);
  const [confirming, setConfirming] = useState(false);
  const [saved, setSaved] = useState("");

  const num = (k: keyof Settings, scale = 1) => ({
    value: draft[k] === undefined ? "" : String(Number(draft[k]) * scale),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, [k]: e.target.value === "" ? 0 : Number(e.target.value) / scale }),
  });
  const input = "num h-11 rounded-xl border border-line bg-transparent px-3 text-text w-40";

  return (
    <div className="max-w-3xl w-full mx-auto px-5 py-8 flex flex-col gap-8">
      <div>
        <h1 className="font-serif text-4xl tracking-tight">Settings</h1>
        <p className="text-muted mt-1">Paper Hands copies a Wealthsimple self-directed account: $0 commission and 1.5% FX on US trades from a CAD account.</p>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-medium">Guardrails</h2>
        <p className="text-sm text-muted -mt-2">Personal limits, like a risk desk would set. Hitting one blocks new buys for the rest of the day. Set 0 to turn one off.</p>
        <label className="flex flex-wrap items-center justify-between gap-3">
          <span>Max loss per day (% of account)</span>
          <input type="number" step="0.5" min="0" className={input} {...num("maxDailyLossPct", 100)} />
        </label>
        <label className="flex flex-wrap items-center justify-between gap-3">
          <span>Max trades per day</span>
          <input type="number" min="0" className={input} {...num("maxTradesPerDay")} />
        </label>
        <label className="flex flex-wrap items-center justify-between gap-3">
          <span>Max position size (% of account)</span>
          <input type="number" step="5" min="0" className={input} {...num("maxPositionPct", 100)} />
        </label>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="size-4 mt-1" checked={draft.pdtEnabled} onChange={(e) => setDraft({ ...draft, pdtEnabled: e.target.checked })} />
          <span>
            Practise under the old pattern day trader rule (4+ day trades in 5 days needs US$25,000)
            <span className="block text-sm text-muted">
              FINRA replaced this US rule in June 2026 and Wealthsimple doesn&apos;t apply it. Turn it on if you want the extra discipline.
            </span>
          </span>
        </label>
        <button
          onClick={() => {
            updateSettings({ maxDailyLossPct: draft.maxDailyLossPct, maxTradesPerDay: draft.maxTradesPerDay, maxPositionPct: draft.maxPositionPct, pdtEnabled: draft.pdtEnabled });
            setSaved("Guardrails saved.");
          }}
          className="self-start h-11 px-5 rounded-full bg-btn text-btn-text font-medium"
        >
          Save guardrails
        </button>
        {saved && <p role="status" className="text-sm text-muted">{saved}</p>}
      </section>

      <section className="flex flex-col gap-4 border-t border-line pt-8">
        <h2 className="text-lg font-medium">Account</h2>
        <p className="text-sm text-muted -mt-2">Changing these starts a fresh paper account. Your trades, recaps and journal are cleared.</p>
        <label className="flex flex-wrap items-center justify-between gap-3">
          <span>Starting cash (CAD)</span>
          <input type="number" step="1000" min="1000" className={input} {...num("startingCashCad")} />
        </label>
        <label className="flex flex-wrap items-center justify-between gap-3">
          <span>Exchange rate (CAD per USD)</span>
          <input type="number" step="0.01" min="0.5" className={input} {...num("fxRate")} />
        </label>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="size-4 mt-1" checked={draft.useUsdAccount} onChange={(e) => setDraft({ ...draft, useUsdAccount: e.target.checked })} />
          <span>
            Trade US stocks from a USD account
            <span className="block text-sm text-muted">
              Like Wealthsimple&apos;s USD account: no FX fee on each trade. The CAD is converted once when the account is funded
              ({(usdAccountConversionFeePct(draft.startingCashCad) * 100).toFixed(1)}% at this amount). The real one costs $10 a month, which isn&apos;t simulated.
            </span>
          </span>
        </label>
        {confirming ? (
          <div className="flex flex-wrap gap-3 items-center">
            <span className="text-sm">This clears all trades, recaps and notes. Continue?</span>
            <button
              onClick={() => {
                resetAccount(draft);
                setConfirming(false);
                setSaved("New paper account started.");
              }}
              className="h-11 px-5 rounded-full bg-down text-white font-medium"
            >
              Start fresh account
            </button>
            <button onClick={() => setConfirming(false)} className="h-11 px-5 rounded-full border border-line">
              Keep current account
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            <button onClick={() => setConfirming(true)} className="h-11 px-5 rounded-full border border-text font-medium">
              Save and start a fresh account
            </button>
            <button onClick={() => setDraft(DEFAULT_SETTINGS)} className="h-11 px-5 rounded-full border border-line text-muted">
              Restore defaults
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
