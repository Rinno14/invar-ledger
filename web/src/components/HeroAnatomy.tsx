"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Lock, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { FLAGSHIP_LATENCY_MS } from "@/lib/fallback";

type Stack = "standard" | "invar";

const STAGE_W = 760;
const STAGE_H = 610;

/** Scales a fixed-size canvas to the available width so absolute layouts stay pixel-perfect. */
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
      <div style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})`, transformOrigin: "top left" }} className="relative">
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
}: {
  className?: string;
  style?: React.CSSProperties;
  title: string;
  sub: string;
  children: ReactNode;
  rotate?: number;
}) {
  return (
    <div
      className={`absolute rounded-md border border-paperBorder bg-white p-4 shadow-paper ${className ?? ""}`}
      style={{ ...style, transform: `rotate(${rotate}deg)` }}
    >
      <div className="mb-3 flex items-baseline justify-between border-b border-dashed border-paperBorder pb-2">
        <span className="font-mono text-[11px] font-bold tracking-[0.14em] text-ink">{title}</span>
        <span className="font-mono text-[11px] text-metaInk">{sub}</span>
      </div>
      {children}
    </div>
  );
}

function Callout({
  tone,
  x,
  y,
  w,
  icon,
  title,
  body,
}: {
  tone: "fail" | "ok";
  x: number;
  y: number;
  w: number;
  icon: ReactNode;
  title: string;
  body: ReactNode;
}) {
  const fail = tone === "fail";
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.82, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: "spring", stiffness: 420, damping: 24 }}
      className={`absolute rounded-lg border-2 p-3 shadow-paper ${
        fail ? "border-failure bg-[#FEF2F2] text-[#7F1D1D]" : "border-verified bg-[#ECFDF5] text-[#064E3B]"
      }`}
      style={{ left: x, top: y, width: w }}
    >
      <div className={`mb-1 flex items-center gap-1.5 text-[13px] font-extrabold ${fail ? "text-[#991B1B]" : "text-[#065F46]"}`}>
        {icon}
        {title}
      </div>
      <div className="text-[12px] leading-snug">{body}</div>
    </motion.div>
  );
}

export default function HeroAnatomy() {
  const [stack, setStack] = useState<Stack>("standard");
  const invar = stack === "invar";
  const lineColor = invar ? "#0F766E" : "#B91C1C";

  return (
    <section id="anatomy" className="relative overflow-hidden bg-paper px-6 pb-24 pt-32">
      <div id="top" className="absolute top-0" />
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-paperBorder bg-white px-3 py-1 font-mono text-xs font-medium text-verified">
            <span className="h-1.5 w-1.5 rounded-full bg-verified" /> 3-way reconciliation · open source
          </p>
          <h1 className="font-serif text-[2.9rem] leading-[1.02] tracking-tight text-ink sm:text-6xl">
            Why AI fails at freight accounting—and how physics &amp; math fix it.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slateInk">
            Every shipment must agree across a <strong className="text-ink">Purchase Order</strong>, a{" "}
            <strong className="text-ink">Truck Receipt</strong> and a <strong className="text-ink">Supplier Invoice</strong>
            , yet RAG and vision models quietly guess when the paperwork is messy, silently corrupting your ledger.
          </p>
          <dl className="mt-9 grid max-w-md grid-cols-3 gap-4 border-t border-paperBorder pt-6">
            {[
              ["100%", "auto-approve precision"],
              ["0", "paid-ledger rewrites"],
              [`${FLAGSHIP_LATENCY_MS.toFixed(1)} ms`, "symbolic CPU time"],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="font-mono text-2xl font-bold text-ink">{v}</dt>
                <dd className="mt-1 text-xs leading-snug text-metaInk">{l}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 max-w-sm text-sm text-metaInk">
            Flip the switch on the right. Same three documents, same messy reality, two very different outcomes.
          </p>
        </div>

        <div>
          <div
            role="tablist"
            aria-label="Choose the AI stack"
            className="relative mx-auto mb-6 grid w-full max-w-xl grid-cols-2 rounded-full border border-paperBorder bg-white p-1.5 shadow-paper"
          >
            {(
              [
                ["standard", "Standard AI Stack (RAG + VLM)"],
                ["invar", "InvarLedger (3-Layer Neuro-Symbolic)"],
              ] as const
            ).map(([id, label]) => {
              const active = stack === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStack(id)}
                  className={`relative z-10 rounded-full px-3 py-3 text-[13px] font-bold leading-tight transition-colors sm:text-sm ${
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
                "M250 140 L510 140",
                "M125 262 C 125 330, 175 350, 225 372",
                "M635 282 C 635 340, 600 352, 545 374",
              ].map((d, i) => (
                <g key={d}>
                  <path d={d} fill="none" stroke={lineColor} strokeOpacity={0.25} strokeWidth={5} strokeLinecap="round" />
                  <path
                    d={d}
                    fill="none"
                    stroke={lineColor}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    className={invar ? "" : "flow-dash"}
                    strokeDasharray={invar ? undefined : "6 8"}
                    style={{ transition: "stroke 0.3s" }}
                  />
                  {!invar && i === 0 && <text x={366} y={132} fontSize={20} fill="#B91C1C" fontWeight={800}>✕</text>}
                </g>
              ))}
            </svg>

            {/* Purchase Order */}
            <PaperDoc style={{ left: 0, top: 20, width: 250, height: 240 }} title="PURCHASE ORDER" sub="#PO-99" rotate={-1.2}>
              <p className="font-mono text-[11px] text-metaInk">Vendor APEX · Plant TX-01</p>
              <p className="mt-3 text-[15px] font-bold leading-snug text-ink">1,200 × 2-inch SS Flow Valve</p>
              <p className="mt-1 font-mono text-[13px] text-slateInk">@ $40.00 / ea</p>
              <p className="font-mono text-[13px] text-slateInk">2.5 kg / ea</p>
              <div className="mt-4 flex justify-between border-t border-paperBorder pt-2 font-mono text-[12px] text-ink">
                <span>TOTAL</span>
                <span className="font-bold">$48,000.00</span>
              </div>
            </PaperDoc>

            {/* Truck Bill of Lading */}
            <PaperDoc style={{ left: 510, top: 20, width: 250, height: 262 }} title="TRUCK BILL OF LADING" sub="TRK-1" rotate={1.4}>
              <p className="font-mono text-[11px] text-metaInk">480 good + 24 damaged</p>
              <div
                className="absolute right-3 top-9 rotate-[-9deg] rounded border-2 border-failure px-2 py-0.5 font-mono text-[11px] font-extrabold tracking-wider text-failure"
                aria-label="Damaged stamp"
              >
                DAMAGED · RCVD
              </div>
              <p className="mt-6 font-mono text-[10px] uppercase tracking-wider text-metaInk">Driver remark (real crop)</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/crops/fraud_35_00.png"
                alt='Handwritten remark reading "35 damaged"'
                className="mt-1 w-full rounded border border-paperBorder"
              />
              <p className="mt-1 text-right font-mono text-[11px] text-slateInk">reads: “35 damaged”</p>
            </PaperDoc>

            {/* Supplier invoice */}
            <PaperDoc style={{ left: 215, top: 330, width: 330, height: 262 }} title="SUPPLIER INVOICES" sub="APEX" rotate={-0.6}>
              <ul className="space-y-2.5 font-mono text-[12px]">
                <li className="flex justify-between gap-3 rounded border border-paperBorder bg-paper px-2.5 py-1.5">
                  <span className="text-ink">
                    <b>INV-A</b> “Part #XJ-900” <span className="text-metaInk">50 ctn @ $465.60/ctn</span>
                  </span>
                  <span className="shrink-0 font-bold text-verified">PAID</span>
                </li>
                <li className="flex justify-between gap-3 rounded border border-paperBorder bg-paper px-2.5 py-1.5">
                  <span className="text-ink">
                    <b>INV-B</b> “#XJ-999” <span className="text-metaInk">sneaky new part</span>
                  </span>
                  <span className="shrink-0 font-bold text-review">OPEN</span>
                </li>
                <li className="flex justify-between gap-3 rounded border border-failure bg-[#FEF2F2] px-2.5 py-1.5">
                  <span className="text-[#7F1D1D]">
                    <b>INV-C</b> “Part #XJ-900” <span>10 ctn (duplicate)</span>
                  </span>
                  <span className="shrink-0 font-bold text-[#991B1B]">DUPE</span>
                </li>
              </ul>
              <p className="mt-3 font-mono text-[11px] text-metaInk">No pack size printed. No SKU. Just a code.</p>
            </PaperDoc>

            <AnimatePresence mode="popLayout">
              {!invar ? (
                <>
                  <Callout
                    key="f1"
                    tone="fail"
                    x={0}
                    y={398}
                    w={200}
                    icon={<ShieldAlert size={15} />}
                    title="Text Search Blind"
                    body={
                      <>
                        “Part #XJ-900” shares <b>0 words</b> with “2-inch SS Flow Valve”. And “#XJ-999” overwrites an old valve.
                      </>
                    }
                  />
                  <Callout
                    key="f2"
                    tone="fail"
                    x={262}
                    y={160}
                    w={236}
                    icon={<ShieldAlert size={15} />}
                    title="Illegal Ledger Rewrite"
                    body={
                      <>
                        An unfrozen solver <b>mutates already-PAID Invoice A</b> when the double-bill arrives, and blames the wrong invoice.
                      </>
                    }
                  />
                  <Callout
                    key="f3"
                    tone="fail"
                    x={556}
                    y={398}
                    w={204}
                    icon={<ShieldAlert size={15} />}
                    title="AI People-Pleasing"
                    body={
                      <>
                        Asked “<b>Does it say 38?</b>”, the primed VLM rubber-stamps a <b>35</b> as 38. Fraud approved.
                      </>
                    }
                  />
                </>
              ) : (
                <>
                  <Callout
                    key="o1"
                    tone="ok"
                    x={0}
                    y={398}
                    w={200}
                    icon={<Lock size={15} />}
                    title="Physics Lock"
                    body={
                      <>
                        $465.60 ÷ 12 = <b>$38.80</b> (3% bulk). 30 kg net = 12 × 2.5 kg. Only a <b>12-pack</b> fits.
                      </>
                    }
                  />
                  <Callout
                    key="o2"
                    tone="ok"
                    x={262}
                    y={160}
                    w={236}
                    icon={<Lock size={15} />}
                    title="GAAP Padlock"
                    body={
                      <>
                        Invoice A’s <b>600 ea</b> are frozen. Invoice C’s 120 units have no truck behind them:{" "}
                        <b>$4,656.00</b> double-bill caught.
                      </>
                    }
                  />
                  <Callout
                    key="o3"
                    tone="ok"
                    x={556}
                    y={398}
                    w={204}
                    icon={<Lock size={15} />}
                    title="Blindfolded Vision"
                    body={
                      <>
                        Blind read: <b>35 @ 0.91</b>. The 38 never entered the prompt → <b>FRAUD CONFIRMED</b>.
                      </>
                    }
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
                  className="absolute left-1/2 top-[300px] -translate-x-1/2 rounded-full bg-verified px-4 py-1.5 font-mono text-xs font-bold text-white shadow-paper"
                >
                  ✓ all 3 documents locked in {FLAGSHIP_LATENCY_MS.toFixed(2)} ms (CPU symbolic)
                </motion.div>
              )}
            </AnimatePresence>
          </ScaledStage>
        </div>
      </div>
    </section>
  );
}

