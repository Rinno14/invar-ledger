"use client";

import { animate, motion } from "framer-motion";
import { Anchor, EyeOff, Lock } from "lucide-react";
import { useRef, useState } from "react";

const W = 880;
const H = 340;
const PAD_L = 24;
const PAD_R = 24;
const BASE = 292;
const TOP = 36;
const ZONE_X = 0.6;

const px = (x: number) => PAD_L + x * (W - PAD_L - PAD_R);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const gauss = (x: number, mu: number, s: number) => Math.exp(-0.5 * ((x - mu) / s) ** 2);

function density(x: number, t: number): number {
  const mu = lerp(0.52, 0.11, t);
  const s = lerp(0.19, 0.04, t);
  const amp = lerp(0.46, 1.0, t);
  const bump = 0.4 * t * gauss(x, 0.83, 0.05);
  return amp * gauss(x, mu, s) + bump;
}

function path(t: number, from = 0, to = 1, scale = 1): string {
  const steps = 120;
  const h = BASE - TOP;
  let d = `M ${px(from)} ${BASE}`;
  for (let i = 0; i <= steps; i++) {
    const x = from + ((to - from) * i) / steps;
    d += ` L ${px(x).toFixed(2)} ${(BASE - density(x, t) * scale * h).toFixed(2)}`;
  }
  return d + ` L ${px(to)} ${BASE} Z`;
}

const CARDS = [
  {
    icon: Anchor,
    title: "Physical Invariants Beat Text",
    quote: "You can rename a valve to #XJ-900, but you can't fake gravity or industrial pack sizes.",
    note: "Price log-ratios and bill-of-lading mass identify the product when the name is gibberish.",
  },
  {
    icon: Lock,
    title: "Concrete Locks on Paid Money",
    quote: "Never let an optimization solver retroactively rewrite closed GAAP history.",
    note: "Paid invoices are frozen before the solver runs, so it physically cannot touch them.",
  },
  {
    icon: EyeOff,
    title: "Blindfolded Vision",
    quote: "Enforce anti-sycophancy at the code interface: tell the VLM where to look, never what to expect.",
    note: "The blind reader's function signature has no parameter that could carry the expected number.",
  },
];

function SpotlightQuoteCard({ card }: { card: (typeof CARDS)[number] }) {
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onMouseLeave={() => setSpot(null)}
      className="relative overflow-hidden rounded-2xl border border-paperBorder bg-white p-6 shadow-paper transition-colors hover:border-[#0F766E]/40"
    >
      {spot && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(320px circle at ${spot.x}px ${spot.y}px, rgba(15, 118, 110, 0.085), transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-paper">
          <card.icon size={19} aria-hidden />
        </span>
        <h3 className="mt-4 text-lg font-extrabold text-ink">{card.title}</h3>
        <p className="mt-3 font-serif text-xl italic leading-snug text-ink">“{card.quote}”</p>
        <p className="mt-3 text-sm leading-relaxed text-slateInk">{card.note}</p>
      </div>
    </motion.article>
  );
}

export default function BellCurvePinch() {
  const [t, setT] = useState(0);
  const anim = useRef<ReturnType<typeof animate> | null>(null);

  const go = (target: number) => {
    anim.current?.stop();
    anim.current = animate(t, target, { duration: 0.95, ease: [0.22, 1, 0.36, 1], onUpdate: setT });
  };

  const silentErr = 46.15 * (1 - t);
  const precision = 53.85 + (100 - 53.85) * t;

  return (
    <section id="philosophy" className="bg-paper-grain relative scroll-mt-28 px-4 pb-20 pt-8 sm:px-6">
      <span id="pinch" className="absolute -top-28" aria-hidden />
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-verified">
          Chapter 02 · The philosophy
        </p>
        <h2 className="mt-3 max-w-3xl font-serif text-4xl leading-tight text-ink sm:text-5xl">
          Every financial AI needs human review. The breakthrough is making it rare.
        </h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slateInk">
          Don&apos;t chase a magic model that is never wrong. Squeeze the ambiguity zone until only the mathematically
          unsolvable edge cases are left for people.
        </p>

        <div className="mt-8 overflow-hidden rounded-2xl border border-paperBorder bg-white p-4 shadow-paper sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Distribution view"
              className="grid w-full grid-cols-2 rounded-full border border-paperBorder bg-paper p-1 sm:inline-flex sm:w-auto"
            >
              {(
                [
                  [0, "Standard AI", "Standard AI Uncertainty"],
                  [1, "InvarLedger Pinch", "InvarLedger Pinch"],
                ] as const
              ).map(([target, shortLabel, fullLabel]) => {
                const active = target === 0 ? t < 0.5 : t >= 0.5;
                return (
                  <button
                    key={fullLabel}
                    role="tab"
                    aria-selected={active}
                    onClick={() => go(target)}
                    className={`whitespace-nowrap rounded-full px-2.5 py-2 text-center text-xs font-bold transition-colors sm:px-4 sm:text-sm ${
                      active
                        ? target === 0
                          ? "bg-failure text-white"
                          : "bg-verified text-white"
                        : "text-slateInk hover:text-ink"
                    }`}
                  >
                    <span className="sm:hidden">{shortLabel}</span>
                    <span className="hidden sm:inline">{fullLabel}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid w-full grid-cols-2 gap-3 font-mono sm:flex sm:w-auto sm:gap-6">
              <div>
                <p className="text-[10.5px] uppercase tracking-wider text-metaInk sm:text-[11px]">
                  Auto-approve precision
                </p>
                <p className={`text-2xl font-bold sm:text-3xl ${t > 0.98 ? "text-verified" : "text-failure"}`}>
                  {precision.toFixed(2)}%
                </p>
              </div>
              <div>
                <p className="text-[10.5px] uppercase tracking-wider text-metaInk sm:text-[11px]">
                  Silent ledger errors
                </p>
                <p className={`text-2xl font-bold sm:text-3xl ${t > 0.98 ? "text-verified" : "text-failure"}`}>
                  {silentErr.toFixed(2)}%
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between font-mono text-[9.5px] font-bold uppercase tracking-wider sm:hidden">
            <span className="text-[#065F46]">Auto-Approve Zone</span>
            <span className="text-[#92400E]">Human Escalation Zone</span>
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="mt-6 w-full"
            role="img"
            aria-label="Editorial distribution curve morphing from wide uncertainty into a pinched high-precision spike"
          >
            <defs>
              <linearGradient id="autoZoneWash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F766E" stopOpacity="0.09" />
                <stop offset="100%" stopColor="#F7F6F2" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="escZoneWash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D97706" stopOpacity="0.085" />
                <stop offset="100%" stopColor="#F7F6F2" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="autoCurveGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F766E" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#0F766E" stopOpacity="0.14" />
              </linearGradient>
              <linearGradient id="escCurveGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D97706" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#D97706" stopOpacity="0.12" />
              </linearGradient>
              <pattern id="editorialHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="8" height="8" fill="rgba(185, 28, 28, 0.08)" />
                <line x1="0" y1="0" x2="0" y2="8" stroke="#B91C1C" strokeOpacity="0.5" strokeWidth="1.6" />
              </pattern>
            </defs>

            {/* Editorial translucent zone washes */}
            <rect
              x={px(0)}
              y={TOP - 18}
              width={px(ZONE_X) - px(0)}
              height={BASE - TOP + 18}
              rx={8}
              fill="url(#autoZoneWash)"
            />
            <rect
              x={px(ZONE_X)}
              y={TOP - 18}
              width={px(1) - px(ZONE_X)}
              height={BASE - TOP + 18}
              rx={8}
              fill="url(#escZoneWash)"
            />
            <line x1={px(0)} x2={px(1)} y1={TOP - 18} y2={TOP - 18} stroke="#E5E3DC" strokeWidth={1} />
            <text
              x={px(0) + 12}
              y={TOP - 1}
              fontSize={11.5}
              fontWeight={700}
              letterSpacing="0.12em"
              fill="#065F46"
              fontFamily="var(--font-mono)"
            >
              AUTO-APPROVE ZONE
            </text>
            <text
              x={px(1) - 12}
              y={TOP - 1}
              fontSize={11.5}
              fontWeight={700}
              letterSpacing="0.12em"
              fill="#92400E"
              textAnchor="end"
              fontFamily="var(--font-mono)"
            >
              HUMAN ESCALATION ZONE
            </text>
            <line x1={px(ZONE_X)} x2={px(ZONE_X)} y1={TOP - 18} y2={BASE} stroke="#141413" strokeOpacity={0.35} strokeDasharray="4 4" />

            {/* Translucent editorial gradients under curve */}
            <path d={path(t, 0, ZONE_X)} fill="url(#autoCurveGrad)" />
            <path d={path(t, ZONE_X, 1)} fill="url(#escCurveGrad)" />
            <path d={path(t, 0, ZONE_X, 0.4615 * (1 - t))} fill="url(#editorialHatch)" fillOpacity={0.95 * (1 - t)} />
            <path d={path(t)} fill="none" stroke="#141413" strokeWidth={1.85} />
            <line x1={px(0)} x2={px(1)} y1={BASE} y2={BASE} stroke="#141413" strokeOpacity={0.65} strokeWidth={1.25} />

            <text x={px(0)} y={BASE + 22} fontSize={12} fill="#57554F" fontFamily="var(--font-mono)">
              Clear evidence
            </text>
            <text x={px(1)} y={BASE + 22} fontSize={12} fill="#57554F" textAnchor="end" fontFamily="var(--font-mono)">
              Ambiguous evidence
            </text>
            <text x={W / 2} y={BASE + 22} fontSize={12} fill="#57554F" textAnchor="middle" fontFamily="var(--font-mono)">
              Model uncertainty →
            </text>

            {/* Standard AI error annotation */}
            <motion.g animate={{ opacity: 1 - t }} transition={{ duration: 0.2 }}>
              <text x={px(0.3)} y={BASE - 160} fontSize={13} fontWeight={800} fill="#991B1B" textAnchor="middle">
                46.15% silent errors leak
              </text>
              <text x={px(0.3)} y={BASE - 144} fontSize={12} fill="#991B1B" textAnchor="middle">
                into auto-approve
              </text>
            </motion.g>

            {/* Pinched spike annotation */}
            <motion.g animate={{ opacity: t }} transition={{ duration: 0.2 }}>
              <text x={px(0.2)} y={TOP + 24} fontSize={13} fontWeight={800} fill="#065F46">
                100.0% precision
              </text>
              <text x={px(0.2)} y={TOP + 40} fontSize={12} fill="#065F46">
                zero silent errors
              </text>
              <line x1={px(0.83)} x2={px(0.83)} y1={BASE - 112} y2={BASE - 134} stroke="#92400E" strokeWidth={1.5} />
              <text x={px(0.83)} y={BASE - 168} fontSize={13} fontWeight={800} fill="#92400E" textAnchor="middle">
                <tspan x={px(0.83)} dy={0}>
                  50 × 0.96 = 48.00
                </tspan>
                <tspan x={px(0.83)} dy={16} fontSize={12} fontWeight={500}>
                  + destroyed ink smears
                </tspan>
              </text>
            </motion.g>
          </svg>

          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
            <label htmlFor="pinch-scrub" className="shrink-0 font-mono text-xs font-semibold uppercase tracking-wider text-metaInk">
              Scrub the pinch
            </label>
            <input
              id="pinch-scrub"
              type="range"
              min={0}
              max={1}
              step={0.005}
              value={t}
              onChange={(e) => {
                anim.current?.stop();
                setT(parseFloat(e.target.value));
              }}
              className="rng rng-light"
              aria-valuetext={`${Math.round(t * 100)} percent pinched`}
            />
          </div>
        </div>

        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {CARDS.map((c) => (
            <SpotlightQuoteCard key={c.title} card={c} />
          ))}
        </div>
      </div>
    </section>
  );
}
