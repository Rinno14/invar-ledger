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
    getHealth().then((r) => alive && setHealth({ h: r.data, source: r.source }));
    const onScroll = () => {
      const bridge = document.getElementById("bridge");
      const edge = bridge ? bridge.offsetTop + bridge.offsetHeight * 0.55 : Infinity;
      setDark(window.scrollY + 40 > edge);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      alive = false;
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const live = health?.source === "api";
  const shell = dark
    ? "bg-[#13151A]/90 border-hairline text-fg"
    : "bg-white/90 border-paperBorder text-ink shadow-paper";
  const link = dark ? "text-fg2 hover:text-fg" : "text-slateInk hover:text-ink";

  return (
    <header className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <nav
        aria-label="Primary"
        className={`pointer-events-auto flex w-full max-w-5xl items-center gap-4 rounded-full border px-5 py-2.5 backdrop-blur-md transition-colors duration-300 ${shell}`}
      >
        <a href="#top" className="flex items-center gap-2 font-semibold tracking-tight">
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
        <div className="ml-2 hidden items-center gap-4 text-sm font-medium lg:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className={`transition-colors ${link}`}>
              {l.label}
            </a>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span
            title={
              live
                ? `${health?.h.solver_stack} · v${health?.h.version}`
                : "FastAPI is not reachable. The embedded deterministic client engine is answering instantly."
            }
            className={`hidden items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs sm:flex ${
              dark ? "border-hairline bg-obsidian text-fg" : "border-paperBorder bg-paper text-ink"
            }`}
          >
            <span
              aria-hidden
              className={`h-2 w-2 rounded-full ${live ? "bg-emeraldSig" : "bg-amberSig"} ${live ? "animate-pulse" : ""}`}
            />
            {health === null ? "Checking engine…" : live ? "FastAPI + OR-Tools live" : "Client symbolic engine"}
          </span>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              dark ? "bg-fg text-obsidian hover:bg-white" : "bg-ink text-paper hover:bg-black"
            }`}
          >
            <Github size={15} aria-hidden /> GitHub
          </a>
        </div>
      </nav>
    </header>
  );
}

