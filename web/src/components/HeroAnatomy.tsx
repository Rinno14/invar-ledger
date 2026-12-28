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
    <div ref={wrap} className="w-full" style={{ height: STAGE_H * scale }}>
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
    <section id="anatomy" className="bg-paper-grain relative scroll-mt-28 overflow-hidden px-6 pb-20 pt-32">
      <div id="top" className="absolute top-0" />
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-paperBorder bg-white px-3 py-1 font-mono text-xs font-medium text-verified">
            <span className="h-1.5 w-1.5 rounded-full bg-verified" /> 3-way reconciliation · open source
          </p>
          <h1 className="font-serif text-[2.9rem] leading-[1.02] tracking-tight text-ink sm:text-6xl">
            Why AI fails at freight accounting—and how physics &amp; math fix it.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slateInk">
            Every shipment must agree across a <strong className="text-ink">Purchase Order</strong>, a{" "}
            <strong className="text-ink">Truck Receipt</strong>, and a <strong className="text-ink">Supplier Invoice</strong>
            —yet RAG and vision models guess when paperwork gets messy, silently corrupting your ledger.
          </p>
          <dl className="mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-paperBorder pt-6">
            {[
              ["100%", "auto-approve precision"],
              ["0", "paid-ledger rewrites"],
              ["4.6 ms", "p95 solver CPU"],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="font-mono text-2xl font-bold text-ink">{v}</dt>
                <dd className="mt-1 text-xs leading-snug text-metaInk">{l}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-5 max-w-sm text-sm text-metaInk">
            Flip the switch on the right. Hover or click any callout pill to inspect the mechanism.
          </p>
        </div>

        <div>
          <div className="mx-auto mb-1 flex w-full max-w-md justify-end pr-[15%] sm:pr-[16%]">
            {!invar ? (
              <HandSketchNote
                text="flip to lock all 3 docs!"
                tone="light"
                arrow="curve-down"
                tilt="-rotate-3"
                sizeClass="text-xl sm:text-[22px]"
                onClick={() => {
                  setStack("invar");
                  setOpenCallout(null);
                }}
                ariaLabel="Switch to InvarLedger Engine"
              />
            ) : (
              <span className="font-hand text-xl font-bold text-verified sm:text-[22px]">
                ✓ all 3 documents locked in 4.6 ms!
              </span>
            )}
          </div>
          <div
            role="tablist"
            aria-label="Choose the AI stack"
            className="relative mx-auto mb-5 grid w-full max-w-md grid-cols-2 rounded-full border border-paperBorder bg-white p-1.5 shadow-paper"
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
                  className={`relative z-10 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold transition-colors ${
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

          <ScaledStage>
            <svg className="absolute inset-0" width={STAGE_W} height={STAGE_H} viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} aria-hidden>
              {[
                { d: "M250 140 L504 140", dur: "2.4s", r: 4.2, begin: "0s" },
                { d: "M125 262 C 125 326, 175 348, 222 370", dur: "2.9s", r: 4.0, begin: "0.4s" },
                { d: "M632 288 C 632 342, 598 354, 546 374", dur: "2.6s", r: 4.0, begin: "0.9s" },
              ].map((seg) => (
                <g key={seg.d}>
                  <path d={seg.d} fill="none" stroke={lineColor} strokeOpacity={0.2} strokeWidth={5.5} strokeLinecap="round" />
                  <path
                    d={seg.d}
                    fill="none"
                    stroke={lineColor}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    className="flow-dash"
                    strokeDasharray="6 8"
                    style={{ transition: "stroke 0.3s" }}
                  />
                  {/* Continuous kinetic telemetry packet */}
                  <circle r={seg.r} fill={invar ? "#10B981" : "#EF4444"}>
                    <animateMotion dur={seg.dur} begin={seg.begin} repeatCount="indefinite" path={seg.d} />
                  </circle>
                  <circle r={seg.r + 3.2} fill={invar ? "#6EE7B7" : "#FCA5A5"} fillOpacity={0.35}>
                    <animateMotion dur={seg.dur} begin={seg.begin} repeatCount="indefinite" path={seg.d} />
                  </circle>
                </g>
              ))}

              {/* Center Top Intersection Node: pulsing Breach X vs Locked Shield */}
              <g transform="translate(377 140)">
                <motion.circle
                  r={18}
                  fill="none"
                  stroke={invar ? "#0F766E" : "#B91C1C"}
                  strokeWidth={2}
                  animate={{ r: [13, 21, 13], opacity: [0.65, 0, 0.65] }}
                  transition={{ duration: 2.1, repeat: Infinity, ease: "easeOut" }}
                />
                <circle r={13} fill={invar ? "#ECFDF5" : "#FEF2F2"} stroke={invar ? "#0F766E" : "#B91C1C"} strokeWidth={2} />
                {invar ? (
                  <path
                    d="M -4.5 0.5 L -1.5 3.5 L 5 -3.5"
                    fill="none"
                    stroke="#0F766E"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : (
                  <path
                    d="M -4 -4 L 4 4 M 4 -4 L -4 4"
                    fill="none"
                    stroke="#B91C1C"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                  />
                )}
              </g>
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
              <p className="mt-1 font-mono text-[13px] text-slateInk">@ $40.00 / ea</p>
              <p className="font-mono text-[13px] text-slateInk">2.5 kg / ea</p>
              <div className="mt-4 flex justify-between border-t border-paperBorder pt-2 font-mono text-[12px] text-ink">
                <span>TOTAL</span>
                <span className="font-bold">$48,000.00</span>
              </div>
            </PaperDoc>

            {/* Truck Bill of Lading — stamp collision resolved + live optical scan beam */}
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
                <p className="font-mono text-[10px] uppercase tracking-wider text-metaInk">Driver remark (real crop)</p>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                    invar
                      ? "border border-verified/40 bg-[#ECFDF5] text-[#065F46]"
                      : "border border-failure/40 bg-[#FEF2F2] text-[#991B1B]"
                  }`}
                >
                  {invar ? "BLIND → 35 ✓" : "PRIMED → 38 ✕"}
                </span>
              </div>
              <div className="relative mt-1.5 overflow-hidden rounded border border-paperBorder">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/crops/fraud_35_00.png"
                  alt='Handwritten remark reading "35 damaged"'
                  className="block w-full"
                />
                {/* Animated optical inspection scan-line */}
                <motion.div
                  aria-hidden
                  animate={{ y: ["-10%", "105%", "-10%"] }}
                  transition={{ duration: 2.9, repeat: Infinity, ease: "easeInOut" }}
                  className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
                    invar
                      ? "bg-emeraldSig shadow-[0_0_10px_2px_rgba(16,185,129,0.75)]"
                      : "bg-failure shadow-[0_0_10px_2px_rgba(239,68,68,0.7)]"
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
                  {invar ? (
                    <span className="shrink-0 font-bold text-[#065F46]">🔒 FROZEN</span>
                  ) : (
                    <motion.span
                      animate={{ opacity: [1, 0.45, 1] }}
                      transition={{ duration: 1.4, repeat: Infinity }}
                      className="shrink-0 font-bold text-[#991B1B]"
                    >
                      REWRITTEN!
                    </motion.span>
                  )}
                </li>
                <li className="flex items-center justify-between gap-2 rounded border border-paperBorder bg-paper px-2.5 py-1.5">
                  <span className="text-ink">
                    <b>INV-B</b> “#XJ-999” <span className="text-metaInk">sneaky new part</span>
                  </span>
                  <span className={`shrink-0 font-bold ${invar ? "text-verified" : "text-review"}`}>
                    {invar ? "NEW_SKU ✓" : "OPEN"}
                  </span>
                </li>
                <li
                  className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 transition-colors ${
                    invar ? "border-verified bg-[#ECFDF5]" : "border-failure bg-[#FEF2F2]"
                  }`}
                >
                  <span className={invar ? "text-[#064E3B]" : "text-[#7F1D1D]"}>
                    <b>INV-C</b> “#XJ-900” <span>10 ctn (duplicate)</span>
                  </span>
                  {invar ? (
                    <span className="shrink-0 font-bold text-[#065F46]">BLOCKED</span>
                  ) : (
                    <motion.span
                      animate={{ opacity: [1, 0.45, 1] }}
                      transition={{ duration: 1.2, repeat: Infinity }}
                      className="shrink-0 font-bold text-[#991B1B]"
                    >
                      DUPE
                    </motion.span>
                  )}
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

            <AnimatePresence>
              {invar && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute left-1/2 top-[292px] z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-verified px-4 py-1.5 font-mono text-xs font-bold text-white shadow-paper"
                >
                  ✓ all 3 documents locked · 4.6 ms p95 symbolic CPU
                </motion.div>
              )}
            </AnimatePresence>
          </ScaledStage>
        </div>
      </div>
    </section>
  );
}
