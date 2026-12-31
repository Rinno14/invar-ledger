"use client";

import { Github } from "lucide-react";
import { useEffect, useState } from "react";

import { getHealth, type EngineSource, type Health } from "@/lib/api";
import { GITHUB_URL } from "@/lib/links";

const LINKS = [
  { href: "#anatomy", label: "Anatomy", shortLabel: "Anatomy" },
  { href: "#value", label: "Value", shortLabel: "Value" },
  { href: "#philosophy", label: "Philosophy", shortLabel: "Pinch" },
  { href: "#engine-room", label: "Engine Room", shortLabel: "Engine" },
  { href: "#outcomes", label: "Outcomes", shortLabel: "Outcomes" },
];

export default function Navbar() {
  const [dark, setDark] = useState(false);
  const [health, setHealth] = useState<{ h: Health; source: EngineSource } | null>(null);

  useEffect(() => {
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const check = () =>
      getHealth().then((r) => {
        if (!alive) return;
        setHealth({ h: r.data, source: r.source });
        return r.source;
      });

    check().then((src) => {
      if (!alive || src === "api") return;
      timers.push(setTimeout(() => void check(), 12000));
      timers.push(setTimeout(() => void check(), 26000));
    });

    const onScroll = () => {
      const engine = document.getElementById("engine-room");
      if (!engine) {
        setDark(false);
        return;
      }
      const rect = engine.getBoundingClientRect();
      // Light -> Dark inside #engine-room -> back to Light in Chapter 4 (#outcomes)
      setDark(rect.top <= 64 && rect.bottom >= 64);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const live = health?.source === "api";
  const shell = dark
    ? "bg-[#13151A]/90 border-hairline text-fg shadow-[0_8px_32px_rgba(0,0,0,0.45)]"
    : "bg-white/90 border-paperBorder text-ink shadow-paper";
  const link = dark ? "text-fg2 hover:text-fg" : "text-slateInk hover:text-ink";
  const pillLink = dark
    ? "border-hairline bg-obsidian/80 text-fg2 hover:border-emeraldSig/60 hover:text-fg"
    : "border-paperBorder bg-paper text-slateInk hover:border-verified hover:text-ink";

  const statusText =
    health === null ? "Checking…" : live ? "Live OR-Tools" : "Edge Engine";
  const statusTooltip =
    health === null
      ? "Checking FastAPI + OR-Tools solver backend"
      : live
        ? `${health.h.solver_stack} · FastAPI v${health.h.version}`
        : "Deterministic client-side symbolic engine active (0 ms) while cloud backend sleeps or is offline.";

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:top-4 sm:px-4">
      <nav
        aria-label="Primary"
        className={`pointer-events-auto flex w-full max-w-5xl flex-col gap-2 rounded-2xl border px-4 py-2.5 backdrop-blur-md transition-colors duration-300 md:flex-row md:items-center md:gap-4 md:rounded-full md:px-5 ${shell}`}
      >
        <div className="flex items-center gap-2 sm:gap-3 md:contents">
          <a href="#top" className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-semibold tracking-tight sm:gap-2 sm:text-base">
            <span
              aria-hidden
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-md font-mono text-xs font-bold ${
                dark ? "bg-emeraldSig text-obsidian" : "bg-ink text-paper"
              }`}
            >
              Δ
            </span>
            InvarLedger
          </a>

          {/* Single-row desktop & split-screen (>= md) links */}
          <div className="ml-2 hidden items-center gap-4 text-sm font-medium md:flex lg:gap-5">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className={`whitespace-nowrap transition-colors ${link}`}>
                {l.label}
              </a>
            ))}
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <span
              title={statusTooltip}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium sm:px-3 sm:text-xs ${
                dark ? "border-hairline bg-obsidian text-fg" : "border-paperBorder bg-paper text-ink"
              }`}
            >
              <span
                aria-hidden
                className={`h-2 w-2 shrink-0 rounded-full ${
                  live ? "animate-pulse bg-emeraldSig" : "bg-amberSig"
                }`}
              />
              {statusText}
            </span>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm ${
                dark ? "bg-fg text-obsidian hover:bg-white" : "bg-ink text-paper hover:bg-black"
              }`}
            >
              <Github size={13} aria-hidden /> GitHub
            </a>
          </div>
        </div>

        {/* Compact mobile / narrow split-screen (< md) always-visible jump strip (all 5 visible) */}
        <div
          className={`no-scrollbar flex items-center justify-between gap-1 overflow-x-auto border-t pt-2 md:hidden ${
            dark ? "border-hairline" : "border-paperBorder"
          }`}
        >
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors sm:px-3 sm:text-xs ${pillLink}`}
            >
              <span className="sm:hidden">{l.shortLabel}</span>
              <span className="hidden sm:inline">{l.label}</span>
            </a>
          ))}
        </div>
      </nav>
    </header>
  );
}
