"use client";

import { Github } from "lucide-react";
import { useEffect, useState } from "react";

import { getHealth, type EngineSource, type Health } from "@/lib/api";

const LINKS = [
  { href: "#anatomy", label: "Anatomy" },
  { href: "#pinch", label: "Pinch Curve" },
  { href: "#layer1", label: "L1: Physics" },
  { href: "#layer2", label: "L2: GAAP Flow" },
  { href: "#layer3", label: "L3: Blind Vision" },
  { href: "#benchmarks", label: "Benchmarks" },
];

const GITHUB_URL = process.env.NEXT_PUBLIC_GITHUB_URL ?? "https://github.com";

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
      // If free-tier backend is waking from idle sleep, gently re-check so the pill turns green automatically
      timers.push(
        setTimeout(() => {
          void check();
        }, 12000),
      );
      timers.push(
        setTimeout(() => {
          void check();
        }, 26000),
      );
    });

    const onScroll = () => {
      const bridge = document.getElementById("bridge");
      const edge = bridge ? bridge.offsetTop + bridge.offsetHeight * 0.55 : Infinity;
      setDark(window.scrollY + 40 > edge);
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
    ? "bg-[#13151A]/90 border-hairline text-fg"
    : "bg-white/90 border-paperBorder text-ink shadow-paper";
  const link = dark ? "text-fg2 hover:text-fg" : "text-slateInk hover:text-ink";
  const pillLink = dark
    ? "border-hairline bg-obsidian/80 text-fg2 hover:border-emeraldSig/60 hover:text-fg"
    : "border-paperBorder bg-paper text-slateInk hover:border-verified hover:text-ink";

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:top-4 sm:px-4">
      <nav
        aria-label="Primary"
        className={`pointer-events-auto flex w-full max-w-5xl flex-col gap-2 rounded-2xl border px-4 py-2.5 backdrop-blur-md transition-colors duration-300 lg:flex-row lg:items-center lg:gap-4 lg:rounded-full lg:px-5 ${shell}`}
      >
        <div className="flex items-center gap-3 lg:contents">
          <a href="#top" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight">
            <span
              aria-hidden
              className={`grid h-6 w-6 place-items-center rounded-md font-mono text-xs font-bold ${
                dark ? "bg-emeraldSig text-obsidian" : "bg-ink text-paper"
              }`}
            >
              Δ
            </span>
            InvarLedger
          </a>

          {/* Desktop single-row links */}
          <div className="ml-2 hidden items-center gap-4 text-sm font-medium lg:flex">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className={`whitespace-nowrap transition-colors ${link}`}>
                {l.label}
              </a>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <span
              title={
                live
                  ? `${health?.h.solver_stack} · v${health?.h.version}`
                  : "FastAPI is offline or waking up. The embedded deterministic client engine is answering instantly."
              }
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] sm:gap-2 sm:px-3 sm:text-xs ${
                dark ? "border-hairline bg-obsidian text-fg" : "border-paperBorder bg-paper text-ink"
              }`}
            >
              <span
                aria-hidden
                className={`h-2 w-2 shrink-0 rounded-full ${live ? "bg-emeraldSig" : "bg-amberSig"} ${live ? "animate-pulse" : ""}`}
              />
              <span className="hidden sm:inline">
                {health === null ? "Checking engine…" : live ? "FastAPI + OR-Tools live" : "Client symbolic engine"}
              </span>
              <span className="sm:hidden">{health === null ? "…" : live ? "Live" : "Local"}</span>
            </span>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors sm:gap-2 sm:px-4 sm:text-sm ${
                dark ? "bg-fg text-obsidian hover:bg-white" : "bg-ink text-paper hover:bg-black"
              }`}
            >
              <Github size={14} aria-hidden /> GitHub
            </a>
          </div>
        </div>

        {/* Split-screen / tablet / mobile always-visible jump strip */}
        <div
          className={`no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t pt-2 lg:hidden ${
            dark ? "border-hairline" : "border-paperBorder"
          }`}
        >
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${pillLink}`}
            >
              {l.label}
            </a>
          ))}
        </div>
      </nav>
    </header>
  );
}
