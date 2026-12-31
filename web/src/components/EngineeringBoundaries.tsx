"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ChevronDown, Compass } from "lucide-react";
import { useState } from "react";

interface BoundaryItem {
  code: string;
  chip: string;
  title: string;
  tag: string;
  boundary: string;
  path: string;
}

const BOUNDARIES: BoundaryItem[] = [
  {
    code: "01",
    chip: "01 · Synthetic Suite",
    title: "Controlled Synthetic Benchmarks",
    tag: "ISOLATED ABLATION",
    boundary:
      "The 260-scenario suite isolates exact math and visual failure modes—not chaotic, skewed ERP dumps.",
    path:
      "Proves invariant correctness via clean ablations; pairs upstream with document normalizers and vendor entity resolution.",
  },
  {
    code: "02",
    chip: "02 · Missing Weights",
    title: "Physical Mass Is a Tie-Breaker, Not a Dependency",
    tag: "PAY HUMAN TAX ONCE",
    boundary:
      "The demo injects scale mass to break 50 × 0.96 = 48.00, whereas many ERPs lack clean per-SKU weights.",
    path:
      "Layer 1 drops absent channels and renormalizes; unbroken ties fail closed to 1-click review and cache to an O(1) vendor alias graph once.",
  },
  {
    code: "03",
    chip: "03 · Dirty Scans",
    title: "Garbage Scans & Imperfect VLM Beams",
    tag: "FAILS RATE, NEVER PRECISION",
    boundary:
      "Real BoLs are stained or skewed, and commercial VLM APIs rarely expose calibrated token beam logprobs.",
    path:
      "A deterministic pre-flight gate (blur, skew, layout confidence) exits bad scans early, while Layer 2 flow checksums reject OCR digit misreads.",
  },
  {
    code: "04",
    chip: "04 · ERP Plumbing",
    title: "Core Engine Only (Enterprise Plumbing Out of Scope)",
    tag: "STATELESS KERNEL",
    boundary:
      "SAP/NetSuite connectors, legacy EDI parsers, and off-system PO email/WhatsApp workflows are excluded from v1.",
    path:
      "Keeps the neuro-symbolic reconciliation core stateless, auditable, and sub-5 ms behind a strict JSON schema.",
  },
];

export default function EngineeringBoundaries() {
  const [open, setOpen] = useState(false);
  const [focusCode, setFocusCode] = useState<string | null>(null);

  const handleChipClick = (code: string) => {
    if (open && focusCode === code) {
      setFocusCode(null);
    } else {
      setOpen(true);
      setFocusCode(code);
    }
  };

  return (
    <section
      id="boundaries"
      className="bg-paper-grain relative scroll-mt-28 px-4 pb-16 pt-2 text-ink sm:px-6"
    >
      <div className="mx-auto max-w-6xl">
        {/* Folded Swiss Architectural Specification Sheet with subtle corner registration marks */}
        <div className="relative overflow-hidden rounded-2xl border border-paperBorder bg-white shadow-paper">
          {/* 4 subtle corner '+' blueprint registration marks */}
          {[
            "left-2.5 top-2.5",
            "right-2.5 top-2.5",
            "bottom-2.5 left-2.5",
            "bottom-2.5 right-2.5",
          ].map((pos) => (
            <span
              key={pos}
              aria-hidden
              className={`pointer-events-none absolute font-mono text-[10px] leading-none text-metaInk/55 ${pos}`}
            >
              +
            </span>
          ))}

          {/* Compact Closed Header / Colophon Bar */}
          <div className="px-6 py-5 sm:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-metaInk">
                  Engineering Boundaries · Fail-Closed Design
                </p>
                <h2 className="mt-1 font-serif text-2xl leading-tight text-ink sm:text-[2rem]">
                  Scope, Assumptions &amp; Production Path
                </h2>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-slateInk">
                  Explicit v1 boundaries and how every layer degrades safely when real-world ERP data gets messy.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOpen((v) => !v);
                  if (open) setFocusCode(null);
                }}
                aria-expanded={open}
                className="inline-flex shrink-0 items-center justify-center gap-2 self-start whitespace-nowrap rounded-full border border-paperBorder bg-paper px-4 py-2.5 font-mono text-xs font-bold text-ink transition hover:border-verified hover:text-verified lg:self-center"
              >
                <Compass size={14} className="text-verified" aria-hidden />
                {open ? "Collapse Blueprint" : "Expand Blueprint"}
                <ChevronDown
                  size={15}
                  className={`transition-transform duration-200 ${open ? "rotate-180 text-verified" : ""}`}
                  aria-hidden
                />
              </button>
            </div>

            {/* 4 Subtle Quick-Topic Chips */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {BOUNDARIES.map((b) => {
                const active = open && focusCode === b.code;
                return (
                  <button
                    key={b.code}
                    type="button"
                    onClick={() => handleChipClick(b.code)}
                    className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition ${
                      active
                        ? "border-verified bg-[#ECFDF5] text-[#065F46]"
                        : "border-paperBorder bg-paper/70 text-metaInk hover:border-ink/40 hover:text-ink"
                    }`}
                  >
                    {b.chip}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Expandable Swiss Dot-Matrix Drafting Canvas */}
          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div
                  className="border-t border-dashed border-[#D6D2C7] px-6 py-7 sm:px-8"
                  style={{
                    backgroundColor: "#FBFBF9",
                    backgroundImage: "radial-gradient(#D4D0C5 1.1px, transparent 1.1px)",
                    backgroundSize: "16px 16px",
                  }}
                >
                  {/* Connected Vertical Signal Spine (01 -- 02 -- 03 -- 04) */}
                  <div className="relative space-y-4">
                    <span
                      aria-hidden
                      className="pointer-events-none absolute bottom-5 left-[15px] top-5 hidden w-px bg-[#CFCBC0] sm:block"
                    />
                    {BOUNDARIES.map((item) => {
                      const highlighted = focusCode === item.code;
                      return (
                        <div
                          key={item.code}
                          onMouseEnter={() => setFocusCode(item.code)}
                          className="relative grid gap-3 sm:grid-cols-[32px_minmax(0,1fr)] sm:items-start sm:gap-4"
                        >
                          {/* Spine Node */}
                          <span
                            className={`relative z-10 mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full border font-mono text-[11px] font-bold transition-colors ${
                              highlighted
                                ? "border-verified bg-verified text-white shadow-sm"
                                : "border-[#CFCBC0] bg-white text-ink"
                            }`}
                          >
                            {item.code}
                          </span>

                          {/* 2-Stage PoC Boundary -> Production Path Card */}
                          <div
                            className={`rounded-xl border bg-white/95 p-4 shadow-sm transition-colors ${
                              highlighted ? "border-verified/60 ring-1 ring-verified/15" : "border-paperBorder"
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-[15px] font-extrabold text-ink">{item.title}</h3>
                              <span className="rounded-full border border-paperBorder bg-paper px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-verified">
                                {item.tag}
                              </span>
                            </div>

                            <div className="mt-2.5 grid gap-3 text-sm leading-relaxed md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.15fr)] md:items-start">
                              <p className="text-slateInk">
                                <span className="mr-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-metaInk">
                                  Boundary:
                                </span>
                                {item.boundary}
                              </p>
                              <ArrowRight
                                size={14}
                                aria-hidden
                                className="mt-1 hidden text-verified/70 md:block"
                              />
                              <p className="text-ink">
                                <span className="mr-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-verified">
                                  Production:
                                </span>
                                {item.path}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Directional Closer Note */}
                  <blockquote className="mt-6 rounded-r-xl border border-l-2 border-paperBorder border-l-verified bg-white/95 px-5 py-4 text-sm leading-relaxed text-slateInk shadow-sm">
                    <strong className="text-ink">Directional Takeaway:</strong> InvarLedger is not pitched as a drop-in
                    ERP replacement, but as an architectural blueprint for high-stakes enterprise AI—pairing neural
                    extraction (<strong className="text-ink">propose</strong>) with classical solvers and fail-closed
                    physical/accounting invariants (<strong className="text-ink">verify</strong>) where pure prompting
                    and unconstrained agent loops hit a hard ceiling.
                  </blockquote>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
