"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import { PaperEngine } from "@/engine/engine";
import { money } from "@/lib/format";
import { Logo } from "./Logo";

const NAV = [
  { href: "/", label: "Trade" },
  { href: "/recaps", label: "Recaps" },
  { href: "/journal", label: "Journal" },
  { href: "/lessons", label: "Lessons" },
  { href: "/settings", label: "Settings" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const pathname = usePathname();
  const savedTheme = useStore((s) => s.theme);
  // The server can't see the saved theme, so match its default until the account loads.
  const theme = hydrated ? savedTheme : "dark";
  const setTheme = useStore((s) => s.setTheme);
  const engine = useStore((s) => s.engine);

  useEffect(() => {
    document.documentElement.dataset.theme = savedTheme;
  }, [savedTheme]);

  const equity = hydrated ? new PaperEngine(engine).equityCad() : undefined;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 h-auto min-h-14 py-2 border-b border-line bg-panel">
        <Link href="/" aria-label="Paper Hands home" className="no-underline">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex flex-wrap gap-1">
          {NAV.map((n) => {
            const active = n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`px-3 py-2 rounded-full text-sm ${active ? "bg-chip text-text font-medium" : "text-muted hover:text-text"}`}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex-1" />
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="h-9 px-3 rounded-full border border-line text-sm text-muted hover:text-text"
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? "Light mode" : "Dark mode"}
        </button>
        <div className="text-right leading-tight">
          <div className="text-[11px] text-muted">Paper account</div>
          <div className="num font-serif text-lg">{equity === undefined ? "—" : money(equity, "CAD")}</div>
        </div>
      </header>
      <main className="flex-1 flex flex-col">{hydrated ? children : <div className="p-8 text-muted">Loading your paper account…</div>}</main>
    </div>
  );
}
