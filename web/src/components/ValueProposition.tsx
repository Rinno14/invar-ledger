"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, EyeOff, Lock, Scale, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import type { EngineTab } from "@/components/EngineRoom";

interface ValueItem {
  code: string;
  tabLabel: string;
  headline: string;
  benefit: string;
  mechanismLabel: string;
  engineTab: EngineTab;
  icon: typeof Lock;
  receiptTitle: string;
  receiptCode: string;
  bigStat: string;
  bigStatSub: string;
  beforeLabel: string;
  beforeVal: string;
  afterLabel: string;
  afterVal: string;
  accentCls: string;
}

const VALUE_ITEMS: ValueItem[] = [
  {
    code: "01",
    tabLabel: "PAYOUTS",
    headline: "Zero duplicate or overbilled payouts",
    benefit:
      "Catches split-shipment double-billing to the cent without touching already-paid bills.",
    mechanismLabel: "GAAP Flow Lock",
    engineTab: 2,
    icon: Lock,
    receiptTitle: "DISPUTE CERTIFICATE · INV-C",
    receiptCode: "IIS-PROVEN",
    bigStat: "$4,656.00",
    bigStatSub: "double-bill trapped on PO #99",
    beforeLabel: "Unfrozen solver",
    beforeVal: "80 paid-ledger rewrites",
    afterLabel: "InvarLedger lock",
    afterVal: "0 rewrites · 100% blame",
    accentCls: "text-verified",
  },
  {
    code: "02",
    tabLabel: "CODES",
    headline: "Instant match on mystery vendor codes",
    benefit:
      "Decodes renamed part numbers and hidden carton packs even with zero shared words.",
    mechanismLabel: "Physics Pack Math",
    engineTab: 1,
    icon: Scale,
    receiptTitle: "PACK INFERENCE · #XJ-900",
    receiptCode: "α_text = 0.01",
    bigStat: "k* = 12",
    bigStatSub: "decoded via $465.60 & 30 kg net",
    beforeLabel: "Text RAG F1",
    beforeVal: "32.6% exact SKU + pack",
    afterLabel: "Multi-invariant F1",
    afterVal: "98.3% exact SKU + pack",
    accentCls: "text-verified",
  },
  {
    code: "03",
    tabLabel: "CATALOG",
    headline: "100% clean ERP product catalog",
    benefit:
      "Stops brand-new look-alike parts from silently overwriting existing SKUs.",
    mechanismLabel: "Open-Set Escape",
    engineTab: 1,
    icon: ShieldCheck,
    receiptTitle: "CATALOG GUARD · #XJ-999",
    receiptCode: "1 − τ = 0.38",
    bigStat: "0.0%",
    bigStatSub: "new-SKU false-map overwrites",
    beforeLabel: "Cosine matcher",
    beforeVal: "60.0% catalog corruption",
    afterLabel: "Hungarian escape",
    afterVal: "0.0% · routed to NEW_SKU",
    accentCls: "text-verified",
  },
  {
    code: "04",
    tabLabel: "VISION",
    headline: "Handwritten fraud blocked without fatigue",
    benefit:
      "Reads messy driver notes independently without people-pleasing, escalating only unreadable ink.",
    mechanismLabel: "Blind-Beam Vision",
    engineTab: 3,
    icon: EyeOff,
    receiptTitle: "BLIND ROI · TRK-1 REMARK",
    receiptCode: "NO CLAIM LEAK",
    bigStat: "35 ≠ 38",
    bigStatSub: "fraud caught at p = 0.91",
    beforeLabel: "Primed VLM",
    beforeVal: "65.0% fraud rubber-stamped",
    afterLabel: "Blind-beam gate",
    afterVal: "0.0% fraud · real live AI",
    accentCls: "text-verified",
  },
];

export default function ValueProposition({
  onJumpToEngine,
}: {
  onJumpToEngine: (tab: EngineTab) => void;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % VALUE_ITEMS.length);
    }, 4500);
    return () => clearInterval(id);
  }, [paused]);

  return (
    <section
      id="value"
      className="bg-paper-grain relative scroll-mt-28 px-4 pb-16 pt-6 sm:px-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mx-auto max-w-6xl">
        <div className="max-w-3xl">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-verified">
            Chapter 01 · Practical Value
          </p>
          <h2 className="mt-3 font-serif text-4xl leading-tight text-ink sm:text-5xl">
            What value does InvarLedger add?
          </h2>
          <p className="mt-3 text-lg leading-relaxed text-slateInk">
            Four plain-English guarantees for freight &amp; finance teams—each backed by a deterministic mechanism you can test below.
          </p>
        </div>

        {/* Option A: Editorial Index + 3D Fanned File-Folder / Rolodex Specimen Card Stack */}
        <div className="mt-9 grid items-center gap-10 lg:grid-cols-12">
          {/* Left: Concise 4-row interactive editorial index (all 4 points visible at once) */}
          <div className="divide-y divide-paperBorder rounded-2xl border border-paperBorder bg-white/90 shadow-paper lg:col-span-7">
            {VALUE_ITEMS.map((item, idx) => {
              const active = idx === activeIdx;
              const Icon = item.icon;
              return (
                <div
                  key={item.code}
                  role="button"
                  tabIndex={0}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onFocus={() => {
                    setPaused(true);
                    setActiveIdx(idx);
                  }}
                  onClick={() => setActiveIdx(idx)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveIdx(idx);
                    }
                  }}
                  aria-pressed={active}
                  className={`group relative flex cursor-pointer flex-col gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-6 ${
                    active ? "bg-[#F3FAF9]" : "hover:bg-paper/70"
                  }`}
                >
                  {/* Active left emerald rail */}
                  <span
                    aria-hidden
                    className={`absolute inset-y-2 left-0 w-[3px] rounded-r-full transition-all duration-200 ${
                      active ? "bg-verified opacity-100" : "bg-transparent opacity-0"
                    }`}
                  />

                  <div className="flex items-start gap-3.5 pr-2">
                    <span
                      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold transition-colors ${
                        active ? "bg-ink text-paper" : "bg-paper text-metaInk group-hover:text-ink"
                      }`}
                    >
                      {item.code}
                    </span>
                    <div>
                      <h3 className="flex items-center gap-1.5 text-[15.5px] font-extrabold leading-snug text-ink">
                        <Icon
                          size={15}
                          className={`shrink-0 ${active ? "text-verified" : "text-metaInk"}`}
                          aria-hidden
                        />
                        {item.headline}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-slateInk">{item.benefit}</p>
                    </div>
                  </div>

                  {/* 2–3 word clickable mechanism pill jumping straight to Engine Room tab */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onJumpToEngine(item.engineTab);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1 self-start whitespace-nowrap rounded-full border px-3 py-1.5 font-mono text-[11px] font-bold transition sm:self-center ${
                      active
                        ? "border-verified bg-verified text-white shadow-sm hover:bg-[#0D625B]"
                        : "border-paperBorder bg-paper text-ink hover:border-verified hover:text-verified"
                    }`}
                  >
                    {item.mechanismLabel}
                    <ArrowUpRight size={12} aria-hidden />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Right: 3D Fanned File-Folder / Rolodex Proof Card Stack */}
          <div className="min-w-0 lg:col-span-5">
            {/* Archival File-Folder Index Tabs (symmetric 2x2 on mobile, 4-across on sm+) */}
            <div
              className="mb-8 grid grid-cols-2 gap-1.5 sm:mb-10 sm:grid-cols-4"
              role="tablist"
              aria-label="Value proof dossier tabs"
            >
              {VALUE_ITEMS.map((item, idx) => {
                const active = idx === activeIdx;
                return (
                  <button
                    key={item.code}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveIdx(idx)}
                    className={`whitespace-nowrap rounded-lg border px-2 py-2 font-mono text-[10px] font-bold tracking-wider transition sm:rounded-b-none sm:rounded-t-lg sm:py-1.5 ${
                      active
                        ? "border-verified bg-verified text-white shadow-sm"
                        : "border-paperBorder bg-white/80 text-metaInk hover:border-ink/40 hover:text-ink"
                    }`}
                  >
                    {item.code} · {item.tabLabel}
                  </button>
                );
              })}
            </div>

            {/* 3D Z-Depth Rolodex Stack (front card in normal flow so CTA never overflows on mobile) */}
            <div className="relative w-full" style={{ perspective: "1100px" }}>
              {VALUE_ITEMS.map((item, idx) => {
                const depth = (idx - activeIdx + VALUE_ITEMS.length) % VALUE_ITEMS.length;
                const isFront = depth === 0;
                return (
                  <motion.div
                    key={item.code}
                    onClick={() => !isFront && setActiveIdx(idx)}
                    animate={{
                      y: -depth * 11,
                      scale: 1 - depth * 0.045,
                      opacity: isFront ? 1 : Math.max(0.38, 1 - depth * 0.22),
                      rotateX: depth * 2,
                    }}
                    transition={{ type: "spring", stiffness: 320, damping: 28 }}
                    style={{ zIndex: 30 - depth, transformOrigin: "top center" }}
                    className={`${
                      isFront ? "relative min-h-[290px]" : "pointer-events-none absolute inset-0"
                    } flex flex-col justify-between gap-4 rounded-2xl border bg-white p-5 shadow-paper sm:p-6 ${
                      isFront
                        ? "border-verified/60 shadow-[0_22px_50px_-20px_rgba(20,20,19,0.28)]"
                        : "cursor-pointer border-paperBorder"
                    }`}
                    aria-hidden={!isFront}
                  >
                    {/* Physical Receipt Header */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-paperBorder pb-3 font-mono text-[10.5px]">
                        <span className="font-bold tracking-[0.1em] text-ink">{item.receiptTitle}</span>
                        <span className="shrink-0 rounded bg-paper px-2 py-0.5 font-bold text-verified">
                          {item.receiptCode}
                        </span>
                      </div>

                      <div className="mt-4">
                        <p className={`font-mono text-3xl font-extrabold tracking-tight sm:text-4xl ${item.accentCls}`}>
                          {item.bigStat}
                        </p>
                        <p className="mt-1 text-sm font-medium text-slateInk">{item.bigStatSub}</p>
                      </div>

                      {/* Mini Before / After Receipt Strip */}
                      <div className="mt-4 space-y-2 rounded-xl border border-paperBorder bg-paper p-3 font-mono text-[11px] sm:text-[11.5px]">
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-metaInk">{item.beforeLabel}</span>
                          <span className="text-right font-semibold text-failure">{item.beforeVal}</span>
                        </div>
                        <div className="flex items-start justify-between gap-3 border-t border-paperBorder pt-2">
                          <span className="font-semibold text-ink">{item.afterLabel}</span>
                          <span className="text-right font-bold text-verified">{item.afterVal}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      tabIndex={isFront ? 0 : -1}
                      onClick={(e) => {
                        e.stopPropagation();
                        onJumpToEngine(item.engineTab);
                      }}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-ink px-3.5 py-2.5 text-center font-mono text-[11px] font-bold leading-snug text-paper transition hover:bg-black sm:px-4 sm:text-xs"
                    >
                      Test {item.mechanismLabel} in Engine Room (0{item.engineTab})
                      <ArrowUpRight size={13} className="shrink-0" aria-hidden />
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
