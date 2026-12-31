"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, CheckCircle2, Pause, Play, ShieldAlert, X } from "lucide-react";
import { useState } from "react";

import type { EngineTab } from "@/components/EngineRoom";
import { SHOWCASE_OUTCOMES, type ShowcaseOutcome } from "@/lib/metrics";

const SHORT_LABELS: Record<string, string> = {
  "auto-approve-precision": "01 Auto-Pay",
  "catalog-overwrites": "02 Catalog",
  "paid-history-rewrites": "03 Paid GAAP",
  "sycophancy-fraud": "04 Blind Vision",
  "opaque-sku-physics": "05 Physics SKU",
};

function OrbitCard({
  item,
  specimenNum,
  indexKey,
  hoveredKey,
  selectedId,
  onHover,
  onSelect,
}: {
  item: ShowcaseOutcome;
  specimenNum: number;
  indexKey: string;
  hoveredKey: string | null;
  selectedId: string | null;
  onHover: (key: string | null) => void;
  onSelect: (item: ShowcaseOutcome) => void;
}) {
  const [tilt, setTilt] = useState<{ rx: number; ry: number; mx: number; my: number } | null>(null);
  const isHovered = hoveredKey === indexKey;
  const isSelected = selectedId === item.id;
  const dimmed = hoveredKey !== null && !isHovered;

  const baseBarW = Math.max(4, Math.min(100, item.basePct));
  const invarBarW = Math.max(4, Math.min(100, item.invarPct));

  return (
    <button
      type="button"
      onMouseEnter={() => onHover(indexKey)}
      onMouseLeave={() => {
        onHover(null);
        setTilt(null);
      }}
      onFocus={() => onHover(indexKey)}
      onBlur={() => onHover(null)}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - r.left;
        const y = e.clientY - r.top;
        const ry = (x / r.width - 0.5) * 8; // ±4°
        const rx = -(y / r.height - 0.5) * 8;
        setTilt({ rx, ry, mx: x, my: y });
      }}
      onClick={() => onSelect(item)}
      aria-pressed={isSelected}
      className={`group relative flex h-[320px] w-[286px] shrink-0 select-none flex-col justify-between overflow-hidden rounded-2xl border bg-white p-5 text-left shadow-paper transition-[opacity,border-color,box-shadow] duration-300 sm:w-[366px] sm:p-6 ${
        isSelected
          ? "border-verified ring-2 ring-verified/25"
          : isHovered
            ? "border-[#0F766E]/60 shadow-[0_22px_50px_-18px_rgba(20,20,19,0.28)]"
            : "border-paperBorder"
      } ${dimmed ? "opacity-72" : "opacity-100"}`}
      style={{
        transform: tilt
          ? `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(1.025)`
          : isHovered
            ? "scale(1.025)"
            : "scale(1)",
        transition: tilt
          ? "transform 80ms linear, opacity 260ms ease, border-color 260ms ease, box-shadow 260ms ease"
          : "transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease, border-color 260ms ease, box-shadow 260ms ease",
      }}
    >
      {/* Warm specular paper sheen following cursor */}
      {tilt && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(280px circle at ${tilt.mx}px ${tilt.my}px, rgba(15, 118, 110, 0.11), rgba(247, 246, 242, 0.25) 40%, transparent 72%)`,
          }}
        />
      )}

      <div className="relative z-10">
        {/* Archival Specimen Micro-Header */}
        <div className="mb-2.5 flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-metaInk">
          <span>SPECIMEN 0{specimenNum} / 05</span>
          <span className="rounded bg-paper px-1.5 py-0.5 text-ink">LAYER 0{item.engineTab}</span>
        </div>

        {/* 1. Human Outcome First */}
        <h3 className="font-serif text-[1.55rem] leading-[1.12] tracking-tight text-ink">{item.headline}</h3>

        {/* 2. Big Visual Delta Second */}
        <div className="mt-3.5 flex flex-wrap items-baseline gap-2.5 font-mono">
          <span className="text-base font-medium text-metaInk line-through decoration-metaInk/60">
            {item.beforeDisplay}
          </span>
          <span aria-hidden className="text-sm text-metaInk">
            →
          </span>
          <span className="text-3xl font-extrabold tracking-tight text-verified">{item.afterDisplay}</span>
          <span className="rounded-full border border-[#0F766E]/30 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#065F46]">
            {item.deltaPill}
          </span>
        </div>

        {/* Inline Mini Visual Sparkbar (Baseline vs InvarLedger) */}
        <div className="mt-3 space-y-1.5 rounded-lg border border-paperBorder/80 bg-paper/75 px-2.5 py-2">
          <div className="flex items-center gap-2">
            <span className="w-10 shrink-0 font-mono text-[9.5px] uppercase text-metaInk">Base</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E5E3DC]">
              <div className="h-full rounded-full bg-failure/75" style={{ width: `${baseBarW}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-10 shrink-0 font-mono text-[9.5px] font-bold uppercase text-verified">Invar</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E5E3DC]">
              <div className="h-full rounded-full bg-verified" style={{ width: `${invarBarW}%` }} />
            </div>
          </div>
        </div>

        {/* 3. One-sentence plain explanation */}
        <p className="mt-3 line-clamp-2 text-[13.5px] leading-relaxed text-slateInk">{item.copy}</p>
      </div>

      {/* 4. Subtle Monospace Engineering Metric Pill strictly at bottom */}
      <div className="relative z-10 flex items-center justify-between gap-2 border-t border-paperBorder pt-3">
        <span className="truncate rounded-full bg-paper px-2.5 py-1 font-mono text-[10.5px] font-medium text-metaInk">
          {item.metricTag}
        </span>
        <span className="shrink-0 font-mono text-[11px] font-semibold text-verified opacity-85 transition group-hover:opacity-100">
          {isSelected ? "Expanded" : "Inspect ↗"}
        </span>
      </div>
    </button>
  );
}

export default function KineticOutcomeOrbit({
  onJumpToEngine,
}: {
  onJumpToEngine: (tab: EngineTab) => void;
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<ShowcaseOutcome | null>(null);
  const [manualPaused, setManualPaused] = useState(false);

  const isPaused = manualPaused || hoveredKey !== null || selected !== null;

  const handleCardSelect = (item: ShowcaseOutcome) => {
    setSelected((prev) => (prev?.id === item.id ? null : item));
  };

  return (
    <div className="mt-8">
      {/* Explicit Pause/Resume Control Pill + 5 Quick-Select Specimen Pills */}
      <div className="mx-auto mb-5 flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6">
        <button
          type="button"
          onClick={() => setManualPaused((v) => !v)}
          aria-pressed={manualPaused}
          className="inline-flex items-center gap-2 rounded-full border border-paperBorder bg-white px-3.5 py-1.5 font-mono text-xs text-slateInk shadow-paper transition hover:border-verified hover:text-ink"
        >
          <span
            aria-hidden
            className={`h-2 w-2 rounded-full ${
              isPaused ? "bg-review" : "animate-pulse bg-verified"
            }`}
          />
          {manualPaused ? (
            <>
              <Play size={11} className="text-verified" aria-hidden /> Paused · Click to resume orbit
            </>
          ) : selected ? (
            <>Paused · Viewing expanded proof</>
          ) : hoveredKey ? (
            <>Paused · Hovering card · Click to inspect</>
          ) : (
            <>
              <Pause size={11} className="text-metaInk" aria-hidden /> Revolving · Hover card or click to pause
            </>
          )}
        </button>

        {/* Quick-jump specimen chips (tactile access without cheesy < > arrows) */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick inspect outcomes">
          {SHOWCASE_OUTCOMES.map((item) => {
            const active = selected?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleCardSelect(item)}
                className={`rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  active
                    ? "border-verified bg-verified text-white shadow-sm"
                    : "border-paperBorder bg-white text-slateInk hover:border-ink hover:text-ink"
                }`}
              >
                {SHORT_LABELS[item.id] ?? item.headline}
              </button>
            );
          })}
        </div>
      </div>

      {/* Safari-safe Pure-CSS GPU Seamless Revolving Viewport (zero mask-image blackout, zero scrollbar) */}
      <div className="orbit-viewport relative overflow-hidden py-5">
        {/* Archival paper gradient edge curtains (immune to Safari WebKit 3D-under-mask bug) */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 z-20 w-8 bg-gradient-to-r from-paper via-paper/85 to-transparent sm:w-20"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-8 bg-gradient-to-l from-paper via-paper/85 to-transparent sm:w-20"
        />

        <div
          className={`orbit-track flex w-max items-stretch ${
            manualPaused || selected !== null ? "orbit-paused" : ""
          }`}
        >
          <div className="flex shrink-0 gap-5 pr-5">
            {SHOWCASE_OUTCOMES.map((item, idx) => (
              <OrbitCard
                key={`a-${item.id}`}
                specimenNum={idx + 1}
                indexKey={`a-${item.id}`}
                item={item}
                hoveredKey={hoveredKey}
                selectedId={selected?.id ?? null}
                onHover={setHoveredKey}
                onSelect={handleCardSelect}
              />
            ))}
          </div>
          <div className="flex shrink-0 gap-5 pr-5" aria-hidden>
            {SHOWCASE_OUTCOMES.map((item, idx) => (
              <OrbitCard
                key={`b-${item.id}`}
                specimenNum={idx + 1}
                indexKey={`b-${item.id}`}
                item={item}
                hoveredKey={hoveredKey}
                selectedId={selected?.id ?? null}
                onHover={setHoveredKey}
                onSelect={handleCardSelect}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Click-to-Expand Interactive Spotlight Proof Drawer */}
      <div className="mx-auto max-w-6xl px-6">
        <AnimatePresence mode="wait">
          {selected && (
            <motion.div
              key={selected.id}
              initial={{ opacity: 0, y: 12, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -8, height: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="mt-4 rounded-2xl border border-paperBorder bg-white p-6 shadow-paper sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="inline-block rounded-full bg-paper px-3 py-1 font-mono text-[11px] font-semibold text-metaInk">
                      {selected.metricTag}
                    </span>
                    <h3 className="mt-2 font-serif text-3xl leading-tight text-ink">{selected.headline}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onJumpToEngine(selected.engineTab)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-bold text-paper transition hover:bg-black sm:text-sm"
                    >
                      Test this live in Engine Room ({selected.engineTabLabel}) ↑
                      <ArrowUpRight size={14} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      aria-label="Close expanded breakdown"
                      className="grid h-9 w-9 place-items-center rounded-full border border-paperBorder bg-paper text-slateInk transition hover:text-ink"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* Animated Baseline vs InvarLedger bar comparison */}
                <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
                  <div className="space-y-4 rounded-xl border border-paperBorder bg-paper p-5">
                    <p className="font-mono text-xs font-bold uppercase tracking-wider text-metaInk">
                      Steelmanned Baseline vs. InvarLedger
                    </p>
                    <div>
                      <div className="flex justify-between font-mono text-xs">
                        <span className="text-slateInk">Baseline</span>
                        <span className="font-bold text-failure">{selected.baseBarLabel}</span>
                      </div>
                      <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-[#E5E3DC]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(4, selected.basePct)}%` }}
                          transition={{ duration: 0.65, ease: "easeOut" }}
                          className="h-full rounded-full bg-failure/80"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between font-mono text-xs">
                        <span className="font-semibold text-ink">InvarLedger</span>
                        <span className="font-bold text-verified">{selected.invarBarLabel}</span>
                      </div>
                      <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-[#E5E3DC]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${selected.lowerIsBetter ? Math.max(3, selected.invarPct) : Math.max(4, selected.invarPct)}%`,
                          }}
                          transition={{ duration: 0.75, ease: "easeOut" }}
                          className="h-full rounded-full bg-verified"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Failure story vs Deterministic fix */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4">
                      <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#991B1B]">
                        <ShieldAlert size={14} aria-hidden /> Why standard AI breaks
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-[#7F1D1D]">{selected.failureStory}</p>
                    </div>
                    <div className="rounded-xl border border-[#6EE7B7] bg-[#ECFDF5] p-4">
                      <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#065F46]">
                        <CheckCircle2 size={14} aria-hidden /> Deterministic fix
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-[#064E3B]">{selected.fixStory}</p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
