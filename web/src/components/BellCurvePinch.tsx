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
const ZONE_X = 0.6; // auto-approve | human escalation boundary

const px = (x: number) => PAD_L + x * (W - PAD_L - PAD_R);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const gauss = (x: number, mu: number, s: number) => Math.exp(-0.5 * ((x - mu) / s) ** 2);

/** Density at x for pinch parameter t (0 = standard AI, 1 = InvarLedger). Schematic, area-preserving. */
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

export default function BellCurvePinch() {
  const [t, setT] = useState(0);
  const anim = useRef<ReturnType<typeof animate> | null>(null);

  const go = (target: number) => {
    anim.current?.stop();
    anim.current = animate(t, target, { duration: 1.0, ease: [0.22, 1, 0.36, 1], onUpdate: setT });
  };

  const silentErr = 46.15 * (1 - t);
  const precision = 53.85 + (100 - 53.85) * t;

  return (
    <section id="pinch" className="bg-paper px-6 pb-28 pt-12">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-verified">Act 2 · The philosophy</p>
        <h2 className="mt-3 max-w-3xl font-serif text-4xl leading-tight text-ink sm:text-5xl">
          Every financial AI needs human review. The breakthrough is making it rare.
        </h2>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slateInk">
          Don&apos;t chase a magic model that is never wrong. Squeeze the ambiguity zone until only the mathematically
          unsolvable edge cases are left for people.
        </p>

        <div className="mt-10 rounded-2xl border border-paperBorder bg-white p-5 shadow-paper sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div role="tablist" aria-label="Distribution view" className="inline-flex rounded-full border border-paperBorder bg-paper p-1">
              {(
                [
                  [0, "Standard AI Uncertainty"],
                  [1, "InvarLedger Multi-Invariant Pinch"],
                ] as const
              ).map(([target, label]) => {
                const active = target === 0 ? t < 0.5 : t >= 0.5;
                return (
                  <button
                    key={label}
                    role="tab"
                    aria-selected={active}
                    onClick={() => go(target)}
                    className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                      active ? (target === 0 ? "bg-failure text-white" : "bg-verified text-white") : "text-slateInk hover:text-ink"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-6 font-mono">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-metaInk">Auto-approve precision</p>
                <p className={`text-3xl font-bold ${t > 0.98 ? "text-verified" : "text-failure"}`}>{precision.toFixed(2)}%</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-metaInk">Silent ledger errors</p>
                <p className={`text-3xl font-bold ${t > 0.98 ? "text-verified" : "text-failure"}`}>{silentErr.toFixed(2)}%</p>
              </div>
            </div>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="mt-6 w-full" role="img" aria-label="Distribution of model uncertainty that morphs from a wide bell curve into a narrow spike plus a thin escalation zone">
            <defs>
              <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="7" height="7" fill="#FEE2E2" />
                <line x1="0" y1="0" x2="0" y2="7" stroke="#B91C1C" strokeWidth="2.5" />
              </pattern>
            </defs>
            {/* zones */}
            <rect x={px(0)} y={TOP - 18} width={px(ZONE_X) - px(0)} height={BASE - TOP + 18} fill="#ECFDF5" />
            <rect x={px(ZONE_X)} y={TOP - 18} width={px(1) - px(ZONE_X)} height={BASE - TOP + 18} fill="#FEF3C7" />
            <text x={px(0) + 10} y={TOP - 2} fontSize={13} fontWeight={700} fill="#065F46">
              AUTO-APPROVE ZONE
            </text>
            <text x={px(1) - 10} y={TOP - 2} fontSize={13} fontWeight={700} fill="#92400E" textAnchor="end">
              HUMAN ESCALATION ZONE
            </text>
            <line x1={px(ZONE_X)} x2={px(ZONE_X)} y1={TOP - 18} y2={BASE} stroke="#141413" strokeDasharray="4 4" />

            {/* distribution */}
            <path d={path(t, 0, ZONE_X)} fill="#0F766E" fillOpacity={0.88} />
            <path d={path(t, ZONE_X, 1)} fill="#B45309" fillOpacity={0.9} />
            {/* silent-error overlay (shrinks to zero when pinched) */}
            <path d={path(t, 0, ZONE_X, 0.4615 * (1 - t))} fill="url(#hatch)" fillOpacity={0.95 * (1 - t) + 0.02} />
            <path d={path(t)} fill="none" stroke="#141413" strokeWidth={2} />
            <line x1={px(0)} x2={px(1)} y1={BASE} y2={BASE} stroke="#141413" strokeWidth={1.5} />

            <text x={px(0)} y={BASE + 22} fontSize={12} fill="#57554F">
              Clear evidence
            </text>
            <text x={px(1)} y={BASE + 22} fontSize={12} fill="#57554F" textAnchor="end">
              Ambiguous evidence
            </text>
            <text x={W / 2} y={BASE + 22} fontSize={12} fill="#57554F" textAnchor="middle">
              Model uncertainty →
            </text>

            {/* error annotation (standard) */}
            <motion.g animate={{ opacity: 1 - t }} transition={{ duration: 0.2 }}>
              <text x={px(0.3)} y={BASE - 160} fontSize={13} fontWeight={800} fill="#991B1B" textAnchor="middle">
                46.15% silent errors leak
              </text>
              <text x={px(0.3)} y={BASE - 144} fontSize={12} fill="#991B1B" textAnchor="middle">
                (hatched) into auto-approve
              </text>
            </motion.g>

            {/* spike annotation (pinched) */}
            <motion.g animate={{ opacity: t }} transition={{ duration: 0.2 }}>
              <text x={px(0.2)} y={TOP + 22} fontSize={13} fontWeight={800} fill="#065F46">
                100.0% precision
              </text>
              <text x={px(0.2)} y={TOP + 38} fontSize={12} fill="#065F46">
                zero silent errors
              </text>
              <line x1={px(0.83)} x2={px(0.83)} y1={BASE - 112} y2={BASE - 134} stroke="#92400E" strokeWidth={1.5} />
              <text x={px(0.83)} y={BASE - 168} fontSize={13} fontWeight={800} fill="#92400E" textAnchor="middle">
                <tspan x={px(0.83)} dy={0}>
                  50 × 0.96 = 48.00
                </tspan>
                <tspan x={px(0.83)} dy={16} fontSize={12} fontWeight={500}>
                  + smeared, high-entropy ink
                </tspan>
              </text>
            </motion.g>
          </svg>

          <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center">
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

          <div className="mt-5 grid gap-3 rounded-xl border border-paperBorder bg-paper p-4 text-sm text-slateInk sm:grid-cols-2">
            <p>
              <b className="text-ink">The razor-thin escalation zone</b> is honest: the only lines humans see are the ones where
              price alone cannot tell a 50-pack at 4% off from a 48-pack at list price ({`50 × 0.96 = 48.00`}), plus ink that is
              physically unreadable.
            </p>
            <p className="text-metaInk">
              The curve is schematic. The percentages are measured values from the 260-scenario benchmark (seed 42):
              53.85% → 100.00% auto-approve precision.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {CARDS.map((c) => (
            <article key={c.title} className="rounded-2xl border border-paperBorder bg-white p-6 shadow-paper">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-ink text-paper">
                <c.icon size={20} aria-hidden />
              </span>
              <h3 className="mt-4 text-lg font-extrabold text-ink">{c.title}</h3>
              <p className="mt-3 font-serif text-xl italic leading-snug text-ink">“{c.quote}”</p>
              <p className="mt-3 text-sm leading-relaxed text-slateInk">{c.note}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
