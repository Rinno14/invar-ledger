"use client";

import { useEffect, useState } from "react";

const CHAPTERS = [
  { code: "00", label: "ANATOMY", href: "#anatomy", id: "anatomy" },
  { code: "01", label: "VALUE", href: "#value", id: "value" },
  { code: "02", label: "PINCH", href: "#philosophy", id: "philosophy" },
  { code: "03", label: "ENGINE", href: "#engine-room", id: "engine-room" },
  { code: "04", label: "PROOF", href: "#outcomes", id: "outcomes" },
] as const;

const VERNIER_TICKS = Array.from({ length: 21 }, (_, i) => i);

export default function ArchivalMarginRuler() {
  const [progress, setProgress] = useState(0);
  const [activeIdx, setActiveIdx] = useState(0);
  const [darkSurface, setDarkSurface] = useState(false);

  useEffect(() => {
    const update = () => {
      const scrollY = window.scrollY;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setProgress(Math.min(1, Math.max(0, scrollY / maxScroll)));

      const mid = window.innerHeight * 0.42;
      let idx = 0;
      if (scrollY + window.innerHeight >= document.documentElement.scrollHeight - 24) {
        idx = CHAPTERS.length - 1;
      } else {
        for (let i = 1; i < CHAPTERS.length; i++) {
          const el = document.getElementById(CHAPTERS[i].id);
          if (el && el.getBoundingClientRect().top <= mid) {
            idx = i;
          }
        }
      }
      setActiveIdx(idx);

      const engine = document.getElementById("engine-room");
      if (engine) {
        const r = engine.getBoundingClientRect();
        setDarkSurface(r.top <= window.innerHeight * 0.5 && r.bottom >= window.innerHeight * 0.5);
      } else {
        setDarkSurface(false);
      }
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const surfaceCls = darkSurface
    ? "border-hairline/90 bg-[#13151A]/85 text-fg2"
    : "border-paperBorder/90 bg-white/85 text-metaInk";
  const tickColor = darkSurface ? "bg-fg2/40" : "bg-ink/25";
  const majorTickColor = darkSurface ? "bg-fg2/80" : "bg-ink/60";
  const pctText = String(Math.round(progress * 100)).padStart(3, "0");

  return (
    <>
      {/* Left Fixed Chapter Margin Ruler (Desktop xl+ only, zero vertical height added) */}
      <nav
        aria-label="Chapter scroll ruler"
        className={`fixed left-2.5 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-center rounded-full border px-1.5 py-3 shadow-sm backdrop-blur-md transition-colors duration-300 xl:flex 2xl:left-5 ${surfaceCls}`}
      >
        <div className="relative flex flex-col items-center gap-3.5">
          {/* Vertical graduated track */}
          <span
            aria-hidden
            className={`absolute bottom-1 top-1 left-1/2 w-px -translate-x-1/2 ${
              darkSurface ? "bg-hairline" : "bg-paperBorder"
            }`}
          />
          {/* Emerald progress fill */}
          <span
            aria-hidden
            className="absolute left-1/2 top-1 w-[2px] -translate-x-1/2 rounded-full bg-verified transition-all duration-100"
            style={{ height: `calc(${progress * 100}% - 4px)` }}
          />
          {CHAPTERS.map((ch, idx) => {
            const active = idx === activeIdx;
            return (
              <a
                key={ch.code}
                href={ch.href}
                aria-label={`Jump to chapter ${ch.code}: ${ch.label}`}
                aria-current={active ? "location" : undefined}
                className="group relative z-10 flex h-5 items-center justify-center"
              >
                <span
                  className={`grid h-5 w-5 place-items-center rounded-full font-mono text-[8.5px] font-bold transition-all ${
                    active
                      ? darkSurface
                        ? "bg-emeraldSig text-obsidian shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                        : "bg-ink text-paper shadow-sm"
                      : darkSurface
                        ? "bg-[#1B1E26] text-fg2 hover:bg-fg hover:text-obsidian"
                        : "bg-paper text-metaInk hover:bg-ink hover:text-paper"
                  }`}
                >
                  {ch.code}
                </span>
                <span
                  className={`pointer-events-none absolute left-7 whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[9.5px] font-bold tracking-[0.12em] opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 ${
                    darkSurface
                      ? "border-hairline bg-[#13151A] text-fg"
                      : "border-paperBorder bg-white text-ink"
                  }`}
                >
                  CH.{ch.code} · {ch.label}
                </span>
              </a>
            );
          })}
        </div>
      </nav>

      {/* Right Fixed Vernier Telemetry Tick Ruler (Desktop xl+ only) */}
      <aside
        aria-hidden
        className={`pointer-events-none fixed right-2.5 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-center rounded-full border px-2 py-3 shadow-sm backdrop-blur-md transition-colors duration-300 xl:flex 2xl:right-5 ${surfaceCls}`}
      >
        <span className="mb-2 font-mono text-[8.5px] font-bold tracking-[0.12em] text-verified">
          {darkSurface ? "LAB" : "DOC"}
        </span>
        <div className="relative flex flex-col items-end gap-[5px] py-0.5">
          {VERNIER_TICKS.map((t) => {
            const major = t % 5 === 0;
            return (
              <span
                key={t}
                className={`block h-px transition-colors ${
                  major ? `w-3.5 ${majorTickColor}` : `w-2 ${tickColor}`
                }`}
              />
            );
          })}
          {/* Sliding Vernier cursor notch */}
          <span
            className="absolute -left-1 h-[3px] w-5 rounded-full bg-emeraldSig shadow-[0_0_8px_rgba(16,185,129,0.65)] transition-all duration-75"
            style={{ top: `calc(${progress * 100}% - 1.5px)` }}
          />
        </div>
        <span
          className={`mt-2 font-mono text-[9px] font-bold tabular-nums ${
            darkSurface ? "text-fg" : "text-ink"
          }`}
        >
          {pctText}%
        </span>
      </aside>
    </>
  );
}
