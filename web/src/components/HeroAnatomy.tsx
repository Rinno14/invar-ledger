"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Lock, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import HandSketchNote from "@/components/HandSketchNote";

type Stack = "standard" | "invar";

const STAGE_W = 760;
const STAGE_H = 600;

function ScaledStage({ children }: { children: ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / STAGE_W)));
    ro.observe(el);
    setScale(Math.min(1, el.clientWidth / STAGE_W));
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={wrap} className="relative w-full max-w-full overflow-hidden" style={{ height: STAGE_H * scale }}>
      <div
        style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})`, transformOrigin: "top left" }}
        className="relative"
      >
        {children}
      </div>
    </div>
  );
}

function PaperDoc({
  className,
  style,
  title,
  sub,
  children,
  rotate = 0,
  floatDuration = 5.2,
  floatDelay = 0,
}: {
  className?: string;
  style?: React.CSSProperties;
  title: string;
  sub: string;
  children: ReactNode;
  rotate?: number;
  floatDuration?: number;
  floatDelay?: number;
}) {
  return (
    <motion.div
      animate={{ y: [0, -2.5, 0] }}
      transition={{ duration: floatDuration, delay: floatDelay, repeat: Infinity, ease: "easeInOut" }}
      className={`absolute rounded-lg border border-paperBorder bg-white p-4 shadow-paper ${className ?? ""}`}
      style={{ ...style, transform: `rotate(${rotate}deg)` }}
    >
      <div className="mb-2.5 flex items-baseline justify-between border-b border-dashed border-paperBorder pb-2">
        <span className="font-mono text-[11px] font-bold tracking-[0.14em] text-ink">{title}</span>
        <span className="font-mono text-[11px] text-metaInk">{sub}</span>
      </div>
      {children}
    </motion.div>
  );
}

function CalloutPill({
  id,
  tone,
  x,
  y,
  w,
  icon,
  title,
  shortLine,
  detail,
  expanded,
  onToggle,
}: {
  id: string;
  tone: "fail" | "ok";
  x: number;
  y: number;
  w: number;
  icon: ReactNode;
  title: string;
  shortLine: string;
  detail: string;
  expanded: boolean;
  onToggle: (id: string | null) => void;
}) {
  const fail = tone === "fail";
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.88, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ type: "spring", stiffness: 420, damping: 26 }}
      onMouseEnter={() => onToggle(id)}
      onMouseLeave={() => onToggle(null)}
      className={`absolute rounded-xl border-2 shadow-paper transition-shadow ${
        expanded ? "z-30 shadow-xl" : "z-20"
      } ${
        fail
          ? "border-failure bg-[#FEF2F2] text-[#7F1D1D]"
          : "border-verified bg-[#ECFDF5] text-[#064E3B]"
      }`}
      style={{ left: x, top: y, width: w }}
    >
      <button
        type="button"
        onClick={() => onToggle(expanded ? null : id)}
        aria-expanded={expanded}
        className="w-full p-3 text-left"
      >
        <div className="flex items-center justify-between gap-1.5">
          <span
            className={`flex items-center gap-1.5 text-[12.5px] font-extrabold ${
              fail ? "text-[#991B1B]" : "text-[#065F46]"
            }`}
          >
            {icon}
            {title}
          </span>
          <ChevronDown
            size={13}
            className={`shrink-0 transition-transform ${expanded ? "rotate-180" : ""} ${
              fail ? "text-[#991B1B]" : "text-[#065F46]"
            }`}
            aria-hidden
          />
        </div>
        <p className="mt-1 text-[12px] font-semibold leading-snug">{shortLine}</p>
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.p
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: "auto", marginTop: 8 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              transition={{ duration: 0.2 }}
              className={`overflow-hidden border-t pt-2 text-[11.5px] leading-relaxed ${
                fail ? "border-[#FCA5A5] text-[#7F1D1D]" : "border-[#6EE7B7] text-[#064E3B]"
              }`}
            >
              {detail}
            </motion.p>
          )}
        </AnimatePresence>
      </button>
    </motion.div>
  );
}

export default function HeroAnatomy() {
  const [stack, setStack] = useState<Stack>("standard");
  const [openCallout, setOpenCallout] = useState<string | null>(null);
  const invar = stack === "invar";
  const lineColor = invar ? "#0F766E" : "#B91C1C";

  return (
    <section id="anatomy" className="bg-paper-grain relative scroll-mt-28 overflow-x-clip px-4 pb-16 pt-36 sm:px-6 sm:pb-20 sm:pt-32">
      <div id="top" className="absolute top-0" />
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div className="min-w-0">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-paperBorder bg-white px-3 py-1 font-mono text-[11px] font-medium text-verified sm:mb-5 sm:text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-verified" /> 3-way reconciliation · open source
          </p>
          <h1 className="font-serif text-[2.25rem] leading-[1.06] tracking-tight text-ink sm:text-6xl sm:leading-[1.02]">
            Why AI fails at freight accounting—and how physics &amp; math fix it.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-slateInk sm:mt-6 sm:text-lg">
            Every shipment must agree across a <strong className="text-ink">Purchase Order</strong>, a{" "}
            <strong className="text-ink">Truck Receipt</strong>, and a <strong className="text-ink">Supplier Invoice</strong>
            —yet RAG and vision models guess when paperwork gets messy, silently corrupting your ledger.
          </p>
          <dl className="mt-7 grid max-w-md grid-cols-3 gap-3 border-t border-paperBorder pt-5 sm:mt-8 sm:gap-4 sm:pt-6">
            {[
              ["100%", "auto-approve precision"],
              ["0", "paid-ledger rewrites"],
              ["4.6 ms", "p95 solver CPU"],
            ].map(([v, l]) => (
              <div key={l} className="min-w-0">
                <dt className="font-mono text-xl font-bold text-ink sm:text-2xl">{v}</dt>
                <dd className="mt-1 text-[11px] leading-snug text-metaInk sm:text-xs">{l}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 max-w-sm text-xs text-metaInk sm:mt-5 sm:text-sm">
            Flip the switch <span className="lg:hidden">below</span>
            <span className="hidden lg:inline">on the right</span>. Tap or hover any callout pill to inspect the mechanism.
          </p>
        </div>

        <div className="min-w-0">
          <div className="mx-auto mb-1 flex w-full max-w-md justify-end pr-[7%] sm:pr-[16%]">
            {!invar ? (
              <HandSketchNote
                text="flip to lock all 3 docs!"
                tone="light"
                arrow="curve-down"
                tilt="-rotate-3"
                sizeClass="text-lg sm:text-[22px]"
                onClick={() => {
                  setStack("invar");
                  setOpenCallout(null);
                }}
                ariaLabel="Switch to InvarLedger Engine"
              />
            ) : (
              <span className="font-hand text-lg font-bold text-verified sm:text-[22px]">
                ✓ all 3 documents locked in 4.6 ms!
              </span>
            )}
          </div>
          <div
            role="tablist"
            aria-label="Choose the AI stack"
            className="relative mx-auto mb-5 grid w-full max-w-md grid-cols-2 rounded-full border border-paperBorder bg-white p-1 shadow-paper sm:p-1.5"
          >
            {(
              [
                ["standard", "Standard AI Stack"],
                ["invar", "InvarLedger Engine"],
              ] as const
            ).map(([id, label]) => {
              const active = stack === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setStack(id);
                    setOpenCallout(null);
                  }}
                  className={`relative z-10 whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-bold transition-colors sm:px-4 sm:py-2.5 sm:text-sm ${
                    active ? "text-white" : "text-slateInk hover:text-ink"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="hero-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className={`absolute inset-0 -z-10 rounded-full ${id === "standard" ? "bg-failure" : "bg-verified"}`}
                    />
                  )}
                  {label}
                </button>
              );
            })}
          </div>

          {/* Native Vertical Mobile Kinetic Stack (< 640px) — crisp, readable, zero shrinking */}
          <div className="space-y-0 sm:hidden">
            {/* 1. PO #99 */}
            <div className="rounded-xl border border-paperBorder bg-white p-4 shadow-paper">
              <div className="mb-2 flex items-baseline justify-between border-b border-dashed border-paperBorder pb-1.5 font-mono text-[11px]">
                <span className="font-bold tracking-[0.12em] text-ink">PURCHASE ORDER</span>
                <span className="text-metaInk">#PO-99</span>
              </div>
              <p className="font-mono text-[11px] text-metaInk">Vendor APEX · Plant TX-01</p>
              <p className="mt-1.5 text-sm font-bold text-ink">1,200 × 2-inch SS Flow Valve</p>
              <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[11px]">
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 ${
                    invar
                      ? "border-verified/50 bg-[#ECFDF5] font-bold text-[#065F46]"
                      : "border-paperBorder bg-paper text-slateInk"
                  }`}
                >
                  {invar && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-verified" aria-hidden />}
                  @ $40.00 / ea
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 ${
                    invar
                      ? "border-verified/50 bg-[#ECFDF5] font-bold text-[#065F46]"
                      : "border-paperBorder bg-paper text-slateInk"
                  }`}
                >
                  {invar && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-verified" aria-hidden />}
                  2.5 kg / ea
                </span>
              </div>
            </div>

            {/* Vertical Kinetic Connector 1 */}
            <div className="flex flex-col items-center py-1">
              <div className={`h-4 w-0.5 ${invar ? "bg-verified/60" : "bg-failure/60"}`} />
              <span
                className={`rounded-full border px-3 py-1 font-mono text-[10.5px] font-bold shadow-sm ${
                  invar
                    ? "border-verified bg-[#ECFDF5] text-[#065F46]"
                    : "border-failure bg-[#FEF2F2] text-[#991B1B]"
                }`}
              >
                {invar ? "12×2.5kg ✓ · LOCK · 600 EA FROZEN" : "cos = 0.00 ? · ✕ 120 EA STOLEN"}
              </span>
              <div className={`h-4 w-0.5 ${invar ? "bg-verified/60" : "bg-failure/60"}`} />
            </div>

            {/* 2. BoL TRK-1 */}
            <div className="rounded-xl border border-paperBorder bg-white p-4 shadow-paper">
              <div className="mb-2 flex items-baseline justify-between border-b border-dashed border-paperBorder pb-1.5 font-mono text-[11px]">
                <span className="font-bold tracking-[0.12em] text-ink">TRUCK BILL OF LADING</span>
                <span className="text-metaInk">TRK-1</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] text-metaInk">480 good · 24 damaged</p>
                <span className="inline-block shrink-0 rotate-[-3deg] rounded border border-failure bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold tracking-wider text-failure">
                  DAMAGED · RCVD
                </span>
              </div>
              <div className="relative mt-2.5 overflow-hidden rounded border border-paperBorder">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/crops/fraud_35_00.png"
                  alt='Handwritten remark reading "35 damaged"'
                  className="block w-full"
                />
                <motion.div
                  aria-hidden
                  animate={{ y: ["-25%", "320%", "-25%"] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                  className={`pointer-events-none absolute inset-x-0 top-0 h-6 ${
                    invar
                      ? "border-b-2 border-emeraldSig bg-gradient-to-t from-emeraldSig/30 to-transparent"
                      : "border-b-2 border-failure bg-gradient-to-t from-failure/25 to-transparent"
                  }`}
                />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="font-hand -rotate-2 text-[16px] font-bold leading-none text-[#C81E1E]">
                  vendor billed 38?!
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold ${
                    invar
                      ? "border border-verified/40 bg-[#ECFDF5] text-[#065F46]"
                      : "border border-failure/40 bg-[#FEF2F2] text-[#991B1B]"
                  }`}
                >
                  {invar ? "BLIND p=.91 → 35 ✓" : 'PRIMED "38?" → 38 ✕'}
                </span>
              </div>
            </div>

            {/* Vertical Kinetic Connector 2 */}
            <div className="flex flex-col items-center py-1">
              <div className={`h-4 w-0.5 ${invar ? "bg-verified/60" : "bg-failure/60"}`} />
              <span
                className={`rounded-full border px-3 py-1 font-mono text-[10.5px] font-bold shadow-sm ${
                  invar
                    ? "border-verified bg-[#ECFDF5] text-[#065F46]"
                    : "border-failure bg-[#FEF2F2] text-[#991B1B]"
                }`}
              >
                {invar ? 'blind: "35" ✓ (one-way firewall)' : '"Says 38?" ↗ (prompt leak)'}
              </span>
              <div className={`h-4 w-0.5 ${invar ? "bg-verified/60" : "bg-failure/60"}`} />
            </div>

            {/* 3. Supplier Invoices */}
            <div className="rounded-xl border border-paperBorder bg-white p-4 shadow-paper">
              <div className="mb-2 flex items-baseline justify-between border-b border-dashed border-paperBorder pb-1.5 font-mono text-[11px]">
                <span className="font-bold tracking-[0.12em] text-ink">SUPPLIER INVOICES</span>
                <span className="text-metaInk">APEX</span>
              </div>
              <ul className="space-y-1.5 font-mono text-[11px]">
                <li
                  className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 ${
                    invar ? "border-[#6EE7B7] bg-[#ECFDF5]" : "border-[#FCA5A5] bg-[#FEF2F2]"
                  }`}
                >
                  <span className="text-ink">
                    <b>INV-A</b> “#XJ-900” 50 ctn
                  </span>
                  <span className={`shrink-0 font-bold ${invar ? "text-[#065F46]" : "text-[#991B1B]"}`}>
                    {invar ? "🔒 FROZEN" : "REWRITTEN!"}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-2 rounded border border-paperBorder bg-paper px-2.5 py-1.5">
                  <span className="text-ink">
                    <b>INV-B</b> “#XJ-999” new part
                  </span>
                  <span className={`shrink-0 font-bold ${invar ? "text-verified" : "text-review"}`}>
                    {invar ? "NEW_SKU ✓" : "OPEN"}
                  </span>
                </li>
                <li
                  className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 ${
                    invar ? "border-verified bg-[#ECFDF5]" : "border-failure bg-[#FEF2F2]"
                  }`}
                >
                  <span className={invar ? "text-[#064E3B]" : "text-[#7F1D1D]"}>
                    <b>INV-C</b> “#XJ-900” 10 ctn
                  </span>
                  <span className={`shrink-0 font-bold ${invar ? "text-[#065F46]" : "text-[#991B1B]"}`}>
                    {invar ? "BLOCKED" : "DUPE"}
                  </span>
                </li>
              </ul>
            </div>

            {/* Compact Mobile Callout Chips */}
            <div className="grid gap-2 pt-3">
              {(invar
                ? [
                    { t: "Physics Lock", d: "Mass & carton price ratios lock 12-pack; #XJ-999 exits as NEW_SKU." },
                    { t: "GAAP Padlock", d: "Paid 600 ea frozen; $4,656 duplicate INV-C trapped with IIS proof." },
                    { t: "Blindfolded Vision", d: "Blind read catches ‘35’—blocks ‘38’ fraud without prompt leakage." },
                  ]
                : [
                    { t: "Text Search Blind", d: "Zero shared words; #XJ-999 silently overwrites catalog SKU." },
                    { t: "Illegal Ledger Rewrite", d: "Unfrozen solver rewrites already-PAID Invoice A history." },
                    { t: "AI People-Pleasing", d: "Primed prompt rubber-stamps ‘35’ as ‘38’ fraud." },
                  ]
              ).map((c) => (
                <div
                  key={c.t}
                  className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                    invar
                      ? "border-verified/60 bg-[#ECFDF5] text-[#064E3B]"
                      : "border-failure/60 bg-[#FEF2F2] text-[#7F1D1D]"
                  }`}
                >
                  <p className="font-extrabold">{c.t}</p>
                  <p className="mt-0.5 leading-snug">{c.d}</p>
                </div>
              ))}
              {invar && (
                <div className="mt-1 rounded-full bg-verified px-4 py-1.5 text-center font-mono text-[11px] font-bold text-white shadow-paper">
                  ✓ all 3 documents locked · 4.6 ms p95 symbolic CPU
                </div>
              )}
            </div>
          </div>

          {/* Desktop & Tablet Scaled 2D Kinetic Stage (>= 640px) */}
          <div className="hidden sm:block">
            <ScaledStage>
            <svg
              className="absolute inset-0 overflow-visible"
              width={STAGE_W}
              height={STAGE_H}
              viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
              aria-hidden
            >
              <defs>
                <filter id="hero-glow-ok" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="2.6" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="hero-glow-err" x="-40%" y="-40%" width="180%" height="180%">
                  <feGaussianBlur stdDeviation="2.6" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Double-Rail Comet Traces on All 3 Document Bridges */}
              {[
                { id: "top-rail", d: "M 250 116 L 504 116", dur: "1.9s", dash: "44 210", total: 254 },
                { id: "left-rail", d: "M 125 260 C 125 328, 170 350, 215 372", dur: "2.4s", dash: "38 190", total: 228 },
                { id: "right-rail", d: "M 632 288 C 632 340, 598 354, 545 374", dur: "2.2s", dash: "36 184", total: 220 },
              ].map((seg) => (
                <g key={seg.id}>
                  {/* Outer recessed conduit */}
                  <path
                    d={seg.d}
                    fill="none"
                    stroke={lineColor}
                    strokeOpacity={0.14}
                    strokeWidth={8}
                    strokeLinecap="round"
                  />
                  {/* Center hairline track */}
                  <path
                    d={seg.d}
                    fill="none"
                    stroke={lineColor}
                    strokeOpacity={0.45}
                    strokeWidth={1.6}
                    strokeDasharray="4 6"
                  />
                  {/* Sweeping comet beam */}
                  <path
                    d={seg.d}
                    fill="none"
                    stroke={invar ? "#10B981" : "#EF4444"}
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeDasharray={seg.dash}
                    filter={invar ? "url(#hero-glow-ok)" : "url(#hero-glow-err)"}
                  >
                    <animate
                      attributeName="stroke-dashoffset"
                      from={seg.total}
                      to={0}
                      dur={seg.dur}
                      repeatCount="indefinite"
                    />
                  </path>
                </g>
              ))}

              {/* TOP BRIDGE: Colliding Breach Orbs vs Synchronized Relay Pill */}
              {!invar ? (
                <g>
                  <circle r={4.5} fill="#EF4444" filter="url(#hero-glow-err)">
                    <animateMotion dur="1.6s" repeatCount="indefinite" path="M 250 116 L 368 116" />
                  </circle>
                  <circle r={4.5} fill="#F59E0B" filter="url(#hero-glow-err)">
                    <animateMotion dur="1.6s" repeatCount="indefinite" path="M 504 116 L 386 116" />
                  </circle>
                </g>
              ) : (
                <circle r={4.5} fill="#10B981" filter="url(#hero-glow-ok)">
                  <animateMotion dur="2.0s" repeatCount="indefinite" path="M 250 116 L 504 116" />
                </circle>
              )}

              {/* Center Mechanical Relay Pill at (377, 116) — clear above CalloutPill f2/o2 (y=162) */}
              <g transform="translate(377 116)">
                <motion.rect
                  x={-72}
                  y={-15}
                  width={144}
                  height={30}
                  rx={15}
                  fill="none"
                  stroke={invar ? "#0F766E" : "#B91C1C"}
                  strokeWidth={2}
                  animate={{ scale: [1, 1.12, 1], opacity: [0.55, 0, 0.55] }}
                  transition={{ duration: 2.0, repeat: Infinity, ease: "easeOut" }}
                  style={{ transformOrigin: "0px 0px" }}
                />
                <rect
                  x={-68}
                  y={-13}
                  width={136}
                  height={26}
                  rx={13}
                  fill={invar ? "#ECFDF5" : "#FEF2F2"}
                  stroke={invar ? "#0F766E" : "#B91C1C"}
                  strokeWidth={1.8}
                />
                <text
                  x={0}
                  y={4}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={800}
                  letterSpacing="0.06em"
                  fill={invar ? "#065F46" : "#991B1B"}
                  fontFamily="var(--font-mono)"
                >
                  {invar ? "LOCK · 600 EA FROZEN" : "✕ 120 EA STOLEN"}
                </text>
              </g>

              {/* LEFT BRIDGE: Horizontal Gliding Data Payload Capsule (Bounce on Fail vs Dock on Lock) */}
              <g key={`left-cap-${stack}`}>
                <animateMotion
                  dur={invar ? "3.2s" : "3.4s"}
                  repeatCount="indefinite"
                  path={
                    invar
                      ? "M 125 260 C 125 328, 170 350, 215 372"
                      : "M 125 260 C 125 320, 162 342, 198 362 C 162 342, 125 320, 125 260"
                  }
                />
                <rect
                  x={-48}
                  y={-11}
                  width={96}
                  height={22}
                  rx={11}
                  fill={invar ? "#0F766E" : "#B91C1C"}
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
                <text
                  x={0}
                  y={3.5}
                  textAnchor="middle"
                  fontSize={9.5}
                  fontWeight={700}
                  fill="#FFFFFF"
                  fontFamily="var(--font-mono)"
                >
                  {invar ? "12×2.5kg ✓" : "cos = 0.00 ?"}
                </text>
              </g>

              {/* Emerald arrival docking ring at INV-A side */}
              {invar && (
                <motion.circle
                  cx={215}
                  cy={372}
                  r={7}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth={2}
                  animate={{ r: [5, 16, 5], opacity: [0.85, 0, 0.85] }}
                  transition={{ duration: 2.0, repeat: Infinity, ease: "easeOut" }}
                />
              )}

              {/* RIGHT BRIDGE: Upward Prompt-Leak Capsule (!invar) vs One-Way Downward Blind Read (invar) */}
              <g key={`right-cap-${stack}`}>
                <animateMotion
                  dur="3.0s"
                  repeatCount="indefinite"
                  path={
                    invar
                      ? "M 632 288 C 632 340, 598 354, 545 374"
                      : "M 545 374 C 598 354, 632 340, 632 288"
                  }
                />
                <rect
                  x={-50}
                  y={-11}
                  width={100}
                  height={22}
                  rx={11}
                  fill={invar ? "#0F766E" : "#B91C1C"}
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
                <text
                  x={0}
                  y={3.5}
                  textAnchor="middle"
                  fontSize={9.5}
                  fontWeight={700}
                  fill="#FFFFFF"
                  fontFamily="var(--font-mono)"
                >
                  {invar ? 'blind: "35" ✓' : '"Says 38?" ↗'}
                </text>
              </g>

              {/* Downward echo dot on Standard AI showing primed rubber-stamp */}
              {!invar && (
                <circle r={4} fill="#F59E0B">
                  <animateMotion dur="1.9s" repeatCount="indefinite" path="M 632 288 C 632 340, 598 354, 545 374" />
                </circle>
              )}

              {/* Emerald docking ring on right link */}
              {invar && (
                <motion.circle
                  cx={545}
                  cy={374}
                  r={7}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth={2}
                  animate={{ r: [5, 16, 5], opacity: [0.85, 0, 0.85] }}
                  transition={{ duration: 2.1, repeat: Infinity, ease: "easeOut" }}
                />
              )}
            </svg>

            {/* Purchase Order */}
            <PaperDoc
              style={{ left: 0, top: 18, width: 250, height: 242 }}
              title="PURCHASE ORDER"
              sub="#PO-99"
              rotate={-1.1}
              floatDuration={4.8}
              floatDelay={0}
            >
              <p className="font-mono text-[11px] text-metaInk">Vendor APEX · Plant TX-01</p>
              <p className="mt-3 text-[15px] font-bold leading-snug text-ink">1,200 × 2-inch SS Flow Valve</p>
              <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[11.5px]">
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 transition-colors ${
                    invar
                      ? "border-verified/50 bg-[#ECFDF5] font-bold text-[#065F46]"
                      : "border-paperBorder bg-paper text-slateInk"
                  }`}
                >
                  {invar && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-verified" aria-hidden />}
                  @ $40.00 / ea
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 transition-colors ${
                    invar
                      ? "border-verified/50 bg-[#ECFDF5] font-bold text-[#065F46]"
                      : "border-paperBorder bg-paper text-slateInk"
                  }`}
                >
                  {invar && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-verified" aria-hidden />}
                  2.5 kg / ea
                </span>
              </div>
              <div className="mt-4 flex justify-between border-t border-paperBorder pt-2 font-mono text-[12px] text-ink">
                <span>TOTAL</span>
                <span className="font-bold">$48,000.00</span>
              </div>
            </PaperDoc>

            {/* Truck Bill of Lading — stamp collision resolved + corner reticle + laser scan wash */}
            <PaperDoc
              style={{ left: 504, top: 18, width: 256, height: 270 }}
              title="TRUCK BILL OF LADING"
              sub="TRK-1"
              rotate={1.2}
              floatDuration={5.4}
              floatDelay={0.5}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[11px] text-metaInk">480 good · 24 damaged</p>
                <span
                  className="inline-block shrink-0 rotate-[-4deg] rounded border border-failure bg-[#FEF2F2] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold tracking-wider text-failure"
                  aria-label="Damaged stamp"
                >
                  DAMAGED · RCVD
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-1.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-metaInk">Driver remark</p>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                    invar
                      ? "border border-verified/40 bg-[#ECFDF5] text-[#065F46]"
                      : "border border-failure/40 bg-[#FEF2F2] text-[#991B1B]"
                  }`}
                >
                  {invar ? "BLIND p=.91 → 35 ✓" : 'PRIMED "38?" → 38 ✕'}
                </span>
              </div>
              <div className="relative mt-1.5 overflow-hidden rounded border border-paperBorder">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/crops/fraud_35_00.png"
                  alt='Handwritten remark reading "35 damaged"'
                  className="block w-full"
                />
                {/* Corner Reticle Brackets */}
                {[
                  "left-1 top-1 border-l-2 border-t-2",
                  "right-1 top-1 border-r-2 border-t-2",
                  "bottom-1 left-1 border-b-2 border-l-2",
                  "bottom-1 right-1 border-b-2 border-r-2",
                ].map((c) => (
                  <span
                    key={c}
                    aria-hidden
                    className={`pointer-events-none absolute h-2.5 w-2.5 ${
                      invar ? "border-verified" : "border-failure"
                    } ${c}`}
                  />
                ))}
                {/* Translucent laser scanner wash band */}
                <motion.div
                  aria-hidden
                  animate={{ y: ["-25%", "320%", "-25%"] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                  className={`pointer-events-none absolute inset-x-0 top-0 h-6 ${
                    invar
                      ? "border-b-2 border-emeraldSig bg-gradient-to-t from-emeraldSig/30 to-transparent"
                      : "border-b-2 border-failure bg-gradient-to-t from-failure/25 to-transparent"
                  }`}
                />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <span className="font-hand -rotate-2 text-[15px] font-bold leading-none text-[#C81E1E]">
                  vendor billed 38?!
                </span>
                <p className="text-right font-mono text-[11px] text-slateInk">reads: “35 damaged”</p>
              </div>
            </PaperDoc>

            {/* Supplier Invoices */}
            <PaperDoc
              style={{ left: 215, top: 326, width: 330, height: 258 }}
              title="SUPPLIER INVOICES"
              sub="APEX"
              rotate={-0.5}
              floatDuration={5.9}
              floatDelay={1.0}
            >
              <ul className="space-y-2 font-mono text-[11.5px]">
                <li
                  className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 transition-colors ${
                    invar
                      ? "border-[#6EE7B7] bg-[#ECFDF5]"
                      : "border-[#FCA5A5] bg-[#FEF2F2]"
                  }`}
                >
                  <span className="text-ink">
                    <b>INV-A</b> “#XJ-900” <span className="text-metaInk">50 ctn @ $465.60</span>
                  </span>
                  <motion.span
                    key={`inva-${stack}`}
                    initial={{ scale: 1.2, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 420, damping: 20 }}
                    className={`shrink-0 font-bold ${invar ? "text-[#065F46]" : "text-[#991B1B]"}`}
                  >
                    {invar ? "🔒 FROZEN" : "REWRITTEN!"}
                  </motion.span>
                </li>
                <li className="flex items-center justify-between gap-2 rounded border border-paperBorder bg-paper px-2.5 py-1.5">
                  <span className="text-ink">
                    <b>INV-B</b> “#XJ-999” <span className="text-metaInk">sneaky new part</span>
                  </span>
                  <motion.span
                    key={`invb-${stack}`}
                    initial={{ scale: 1.2, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 420, damping: 20 }}
                    className={`shrink-0 font-bold ${invar ? "text-verified" : "text-review"}`}
                  >
                    {invar ? "NEW_SKU ✓" : "OPEN"}
                  </motion.span>
                </li>
                <li
                  className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 transition-colors ${
                    invar ? "border-verified bg-[#ECFDF5]" : "border-failure bg-[#FEF2F2]"
                  }`}
                >
                  <span className={invar ? "text-[#064E3B]" : "text-[#7F1D1D]"}>
                    <b>INV-C</b> “#XJ-900” <span>10 ctn (duplicate)</span>
                  </span>
                  <motion.span
                    key={`invc-${stack}`}
                    initial={{ scale: 1.2, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 420, damping: 20 }}
                    className={`shrink-0 font-bold ${invar ? "text-[#065F46]" : "text-[#991B1B]"}`}
                  >
                    {invar ? "BLOCKED" : "DUPE"}
                  </motion.span>
                </li>
              </ul>
              <p className="mt-3 font-mono text-[11px] text-metaInk">No pack size printed. No SKU. Just a code.</p>
            </PaperDoc>

            <AnimatePresence mode="popLayout">
              {!invar ? (
                <>
                  <CalloutPill
                    key="f1"
                    id="f1"
                    tone="fail"
                    x={0}
                    y={410}
                    w={202}
                    icon={<ShieldAlert size={14} />}
                    title="Text Search Blind"
                    shortLine="Zero shared words; #XJ-999 overwrites catalog."
                    detail="“Part #XJ-900” shares 0 words with “2-inch SS Flow Valve”, while look-alike “#XJ-999” silently overwrites an existing ERP SKU."
                    expanded={openCallout === "f1"}
                    onToggle={setOpenCallout}
                  />
                  <CalloutPill
                    key="f2"
                    id="f2"
                    tone="fail"
                    x={262}
                    y={162}
                    w={232}
                    icon={<ShieldAlert size={14} />}
                    title="Illegal Ledger Rewrite"
                    shortLine="Solver rewrites already-PAID Invoice A history."
                    detail="When duplicate Invoice C arrives, an unfrozen global solver shifts settled Truck 2 receipts away from PAID Invoice A and blames the wrong bill."
                    expanded={openCallout === "f2"}
                    onToggle={setOpenCallout}
                  />
                  <CalloutPill
                    key="f3"
                    id="f3"
                    tone="fail"
                    x={556}
                    y={410}
                    w={204}
                    icon={<ShieldAlert size={14} />}
                    title="AI People-Pleasing"
                    shortLine="Primed prompt rubber-stamps ‘35’ as ‘38’."
                    detail="Asking a VLM “Does this say 38?” leaks the vendor’s claim into the prompt, causing confirmation bias to approve overbilling."
                    expanded={openCallout === "f3"}
                    onToggle={setOpenCallout}
                  />
                </>
              ) : (
                <>
                  <CalloutPill
                    key="o1"
                    id="o1"
                    tone="ok"
                    x={0}
                    y={410}
                    w={202}
                    icon={<Lock size={14} />}
                    title="Physics Lock"
                    shortLine="Mass & carton price ratios lock 12-pack."
                    detail="$465.60 ÷ 12 = $38.80 (3% bulk) and 30.0 kg net = 12 × 2.5 kg. Only a 12-pack satisfies physical conservation—#XJ-999 exits as NEW_SKU."
                    expanded={openCallout === "o1"}
                    onToggle={setOpenCallout}
                  />
                  <CalloutPill
                    key="o2"
                    id="o2"
                    tone="ok"
                    x={262}
                    y={162}
                    w={232}
                    icon={<Lock size={14} />}
                    title="GAAP Padlock"
                    shortLine="Paid 600 ea frozen; $4,656 dupe trapped."
                    detail="Settled Invoice A capacity is subtracted before solving. Invoice C’s 120 unbacked units are isolated with a formal CP-SAT IIS proof."
                    expanded={openCallout === "o2"}
                    onToggle={setOpenCallout}
                  />
                  <CalloutPill
                    key="o3"
                    id="o3"
                    tone="ok"
                    x={556}
                    y={410}
                    w={204}
                    icon={<Lock size={14} />}
                    title="Blindfolded Vision"
                    shortLine="Blind read catches ‘35’—blocks ‘38’ fraud."
                    detail="read_roi_blind() physically omits 38 from its arguments. The blind top-K beam reads 35 (p = 0.91), confirming a 3-unit overbill."
                    expanded={openCallout === "o3"}
                    onToggle={setOpenCallout}
                  />
                </>
              )}
            </AnimatePresence>

            <div className="pointer-events-none absolute inset-x-0 top-[286px] z-10 flex justify-center">
              <AnimatePresence>
                {invar && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    className="whitespace-nowrap rounded-full bg-verified px-4 py-1.5 font-mono text-xs font-bold text-white shadow-paper"
                  >
                    ✓ all 3 documents locked · 4.6 ms p95 symbolic CPU
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            </ScaledStage>
          </div>
        </div>
      </div>
    </section>
  );
}
