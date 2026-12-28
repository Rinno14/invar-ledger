"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, CheckCircle2, ShieldAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { EngineTab } from "@/components/EngineRoom";
import { SHOWCASE_OUTCOMES, type ShowcaseOutcome } from "@/lib/metrics";

function OrbitCard({
  item,
  indexKey,
  hoveredKey,
  selectedId,
  onHover,
  onSelect,
}: {
  item: ShowcaseOutcome;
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
        const ry = ((x / r.width) - 0.5) * 9; // ±4.5°
        const rx = -((y / r.height) - 0.5) * 9;
        setTilt({ rx, ry, mx: x, my: y });
      }}
      onClick={() => onSelect(item)}
      aria-pressed={isSelected}
      className={`group relative flex h-[296px] w-[330px] shrink-0 select-none flex-col justify-between overflow-hidden rounded-2xl border bg-white p-6 text-left shadow-paper transition-[opacity,border-color,box-shadow] duration-300 sm:w-[360px] ${
        isSelected
          ? "border-verified ring-2 ring-verified/25"
          : isHovered
            ? "border-[#0F766E]/60 shadow-[0_22px_50px_-18px_rgba(20,20,19,0.28)]"
            : "border-paperBorder"
      } ${dimmed ? "opacity-70" : "opacity-100"}`}
      style={{
        transform: tilt
          ? `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(1.03)`
          : isHovered
            ? "perspective(900px) scale(1.03)"
            : "perspective(900px) scale(1)",
        transition: tilt
          ? "transform 80ms linear, opacity 260ms ease, border-color 260ms ease, box-shadow 260ms ease"
          : "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease, border-color 260ms ease, box-shadow 260ms ease",
        willChange: "transform",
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
        {/* 1. Human Outcome First */}
        <h3 className="font-serif text-[1.6rem] leading-[1.12] tracking-tight text-ink">{item.headline}</h3>

        {/* 2. Big Visual Delta Second */}
        <div className="mt-4 flex flex-wrap items-baseline gap-2.5 font-mono">
          <span className="text-lg font-medium text-metaInk line-through decoration-metaInk/60">
            {item.beforeDisplay}
          </span>
          <span aria-hidden className="text-base text-metaInk">
            →
          </span>
          <span className="text-3xl font-extrabold tracking-tight text-verified">{item.afterDisplay}</span>
          <span className="rounded-full border border-[#0F766E]/30 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#065F46]">
            {item.deltaPill}
          </span>
        </div>

        {/* 3. One-sentence plain explanation */}
        <p className="mt-3.5 text-sm leading-relaxed text-slateInk">{item.copy}</p>
      </div>

      {/* 4. Subtle Monospace Engineering Metric Pill strictly at bottom */}
      <div className="relative z-10 flex items-center justify-between gap-2 border-t border-paperBorder pt-3">
        <span className="truncate rounded-full bg-paper px-2.5 py-1 font-mono text-[10.5px] font-medium text-metaInk">
          {item.metricTag}
        </span>
        <span className="shrink-0 font-mono text-[11px] font-semibold text-verified opacity-80 transition group-hover:opacity-100">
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
  const trackRef = useRef<HTMLDivElement>(null);
  const singleSetRef = useRef<HTMLDivElement>(null);
  const offsetRef = useRef(0);
  const pausedRef = useRef(false);
  const dragRef = useRef<{ active: boolean; startX: number; startOffset: number; moved: boolean }>({
    active: false,
    startX: 0,
    startOffset: 0,
    moved: false,
  });

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<ShowcaseOutcome | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    pausedRef.current = hoveredKey !== null;
  }, [hoveredKey]);

  // Continuous GPU-accelerated translate3d loop with seamless wrap + drag/wheel continuity
  useEffect(() => {
    if (reducedMotion) return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const setWidth = singleSetRef.current?.offsetWidth ?? 0;
      if (setWidth > 0 && trackRef.current) {
        if (!pausedRef.current && !dragRef.current.active) {
          // Calm editorial pace (~36s per full 5-card cycle)
          const pxPerSec = setWidth / 36;
          offsetRef.current = (offsetRef.current + pxPerSec * dt) % setWidth;
        } else {
          offsetRef.current = ((offsetRef.current % setWidth) + setWidth) % setWidth;
        }
        trackRef.current.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
      }
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startOffset: offsetRef.current,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 6) dragRef.current.moved = true;
    const setWidth = singleSetRef.current?.offsetWidth ?? 1;
    offsetRef.current = (((dragRef.current.startOffset - dx) % setWidth) + setWidth) % setWidth;
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    const setWidth = singleSetRef.current?.offsetWidth ?? 1;
    offsetRef.current = (((offsetRef.current + e.deltaX) % setWidth) + setWidth) % setWidth;
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${-offsetRef.current}px, 0, 0)`;
    }
  };

  const handleCardSelect = (item: ShowcaseOutcome) => {
    if (dragRef.current.moved) return;
    setSelected((prev) => (prev?.id === item.id ? null : item));
  };

  return (
    <div className="mt-8">
      {/* Minimalist live status pill above the revolving track */}
      <div className="mx-auto mb-5 flex max-w-6xl items-center justify-between gap-3 px-6">
        <span className="inline-flex items-center gap-2 rounded-full border border-paperBorder bg-white px-3.5 py-1.5 font-mono text-xs text-slateInk shadow-paper">
          <span
            aria-hidden
            className={`h-2 w-2 rounded-full ${
              hoveredKey ? "bg-review" : "animate-pulse bg-verified"
            }`}
          />
          {hoveredKey
            ? "Paused · Inspecting card · Click to expand proof"
            : "Revolving · Hover any card to pause & inspect · Click to expand proof"}
        </span>
      </div>

      {/* Edge-faded continuous kinetic viewport */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        className={`relative overflow-hidden py-5 ${
          reducedMotion ? "overflow-x-auto px-6" : "cursor-grab active:cursor-grabbing"
        }`}
        style={
          reducedMotion
            ? undefined
            : {
                maskImage: "linear-gradient(to right, transparent, black 7%, black 93%, transparent)",
                WebkitMaskImage: "linear-gradient(to right, transparent, black 7%, black 93%, transparent)",
              }
        }
      >
        <div ref={trackRef} className="flex w-max items-stretch will-change-transform">
          <div ref={singleSetRef} className="flex shrink-0 gap-5 pr-5">
            {SHOWCASE_OUTCOMES.map((item) => (
              <OrbitCard
                key={`a-${item.id}`}
                indexKey={`a-${item.id}`}
                item={item}
                hoveredKey={hoveredKey}
                selectedId={selected?.id ?? null}
                onHover={setHoveredKey}
                onSelect={handleCardSelect}
              />
            ))}
          </div>
          {!reducedMotion && (
            <div className="flex shrink-0 gap-5 pr-5" aria-hidden>
              {SHOWCASE_OUTCOMES.map((item) => (
                <OrbitCard
                  key={`b-${item.id}`}
                  indexKey={`b-${item.id}`}
                  item={item}
                  hoveredKey={hoveredKey}
                  selectedId={selected?.id ?? null}
                  onHover={setHoveredKey}
                  onSelect={handleCardSelect}
                />
              ))}
            </div>
          )}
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
