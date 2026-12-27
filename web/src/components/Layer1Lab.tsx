"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, ShieldCheck, ToggleLeft, ToggleRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { runLayer1, type EngineSource, type Layer1Params, type Layer1Result, type Layer1Row } from "@/lib/api";
import { simulateLayer1 } from "@/lib/fallback";

const DEFAULTS: Layer1Params = { is_opaque: true, discount_pct: -3, tare_noise_kg: 0, tau: 0.62 };

const STATUS_STYLE: Record<Layer1Row["status"], { box: string; text: string; icon: typeof CheckCircle2 }> = {
  SAFE: { box: "border-emeraldSig/50 bg-emeraldSig/10", text: "text-[#34D399]", icon: ShieldCheck },
  MATCHED: { box: "border-steelSig/50 bg-steelSig/10", text: "text-[#60A5FA]", icon: CheckCircle2 },
  REVIEW: { box: "border-amberSig/50 bg-amberSig/10", text: "text-[#FBBF24]", icon: Info },
  ALERT: { box: "border-crimsonSig bg-crimsonSig/15", text: "text-[#F87171]", icon: AlertTriangle },
};

const shortSku = (id: string) => id.replace("SKU-VALVE-", "").replace("DECOY-", "D");

function Slider(props: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  hint: string;
  onChange: (v: number) => void;
  marker?: number;
  markerLabel?: string;
}) {
  const { id, label, value, min, max, step, display, hint, onChange, marker, markerLabel } = props;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold text-fg">
          {label}
        </label>
        <output htmlFor={id} className="font-mono text-sm font-bold text-emeraldSig">
          {display}
        </output>
      </div>
      <div className="relative">
        <input
          id={id}
          type="range"
          className="rng"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
        />
        {marker !== undefined && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 flex -translate-x-1/2 flex-col items-center"
            style={{ left: `calc(10px + (100% - 20px) * ${(marker - min) / (max - min)})` }}
          >
            <span className="h-2 w-px bg-crimsonSig" />
            <span className="mt-6 whitespace-nowrap font-mono text-[10px] text-[#F87171]">{markerLabel}</span>
          </span>
        )}
      </div>
      <p className="mt-5 text-xs leading-relaxed text-[#8B93A4]">{hint}</p>
    </div>
  );
}

export default function Layer1Lab() {
  const [p, setP] = useState<Layer1Params>(DEFAULTS);
  const [res, setRes] = useState<Layer1Result>(() => simulateLayer1(DEFAULTS));
  const [source, setSource] = useState<EngineSource>("client");
  const [ms, setMs] = useState(0);
  const [hover, setHover] = useState<{ r: number; c: number } | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const id = ++seq.current;
    const timer = setTimeout(() => {
      runLayer1(p).then((out) => {
        if (id !== seq.current) return;
        setRes(out.data);
        setSource(out.source);
        setMs(out.ms);
      });
    }, 40);
    return () => clearTimeout(timer);
  }, [p]);

  const set = <K extends keyof Layer1Params>(k: K, v: Layer1Params[K]) => {
    setP((s) => {
      const next = { ...s, [k]: v };
      setRes(simulateLayer1(next));
      return next;
    });
  };
  const priceDollars = (4000 * 12 * (1 + p.discount_pct / 100)) / 100;
  const cm = res.cost_matrix;
  const chartMax = 0.6;

  const tip = (() => {
    if (!hover) return null;
    const { r, c } = hover;
    const cost = cm.values[r][c];
    const isDummy = c >= cm.n_candidates;
    const assigned = cm.assignment[r] === c;
    const row = res.rows[r];
    const col = cm.cols[c];
    if (isDummy) {
      const own = c - cm.n_candidates === r;
      return own
        ? `Cost ${cost.toFixed(2)} (Escape Hatch = 1 − τ). ${
            assigned
              ? `It beats every real valve for ${row.line_id} → safely routed to Create New SKU.`
              : `A real SKU is cheaper than the escape hatch, so ${row.line_id} is matched instead.`
          }`
        : `Cost ${cost.toFixed(4)}: another row's private escape column. Priced a hair higher (+0.0001) so each line can only use its own.`;
    }
    const pen = cm.penalized[r][c];
    const ev = cm.evidence[r][c];
    return `${row.line_id} vs ${col}: evidence score ${ev?.toFixed(2)} → cost ${cost.toFixed(2)}${
      pen ? " (includes +0.50 penalty: a hard physical rule is violated, e.g. price or weight does not fit)" : ""
    }. ${
      assigned
        ? "This is the cheapest assignment, so the line is mapped to this existing SKU."
        : `The escape hatch costs ${res.escape_cost.toFixed(2)}${cost > res.escape_cost ? ", which is cheaper, so this SKU is rejected" : ", but another assignment wins globally"}.`
    }`;
  })();

  return (
    <section id="layer1" className="border-t border-hairline px-6 py-28">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-emeraldSig">Act 3 · Layer 1 Lab</p>
        <h2 className="mt-3 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-fg sm:text-5xl">
          Physical-invariant SKU lab
        </h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg2">
          The vendor renamed the valve. Price ratios, shipping weight and an open-set escape hatch still find it, and refuse
          to mistake a look-alike for the real thing. Drag <b className="text-fg">τ</b> below <span className="font-mono text-[#F87171]">0.52</span> and
          watch row 3 break.
        </p>

        <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          {/* Controls */}
          <div className="space-y-6 rounded-2xl border border-hairline bg-surface p-6 lg:sticky lg:top-24 lg:self-start">
            <button
              type="button"
              onClick={() => set("is_opaque", !p.is_opaque)}
              aria-pressed={p.is_opaque}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-hairline bg-elevated px-4 py-3 text-left transition hover:border-steelSig"
            >
              <span>
                <span className="block text-sm font-semibold text-fg">
                  {p.is_opaque ? "Opaque Vendor Code (#XJ-900)" : "Descriptive Label"}
                </span>
                <span className="block text-xs text-[#8B93A4]">Tap to switch to {p.is_opaque ? "Descriptive Label" : "Opaque Vendor Code (#XJ-900)"}</span>
              </span>
              {p.is_opaque ? <ToggleRight className="text-emeraldSig" size={32} /> : <ToggleLeft className="text-fg2" size={32} />}
            </button>

            <Slider
              id="disc"
              label="Bulk Discount / Inflation"
              value={p.discount_pct}
              min={-9}
              max={9}
              step={0.5}
              display={`${p.discount_pct > 0 ? "+" : ""}${p.discount_pct.toFixed(1)}%`}
              hint={`Invoice bills $${priceDollars.toFixed(2)} per carton. The true list-price carton of 12 would be $480.00.`}
              onChange={(v) => set("discount_pct", v)}
            />
            <Slider
              id="tare"
              label="BoL Tare Weight Noise"
              value={p.tare_noise_kg}
              min={0}
              max={5}
              step={0.25}
              display={`${p.tare_noise_kg.toFixed(2)} kg`}
              hint="Real scales are sloppy. Watch the weight invariant degrade gracefully instead of failing."
              onChange={(v) => set("tare_noise_kg", v)}
            />
            <Slider
              id="tau"
              label="Open-Set Rejection Threshold (τ)"
              value={p.tau}
              min={0.25}
              max={0.85}
              step={0.01}
              display={`τ = ${p.tau.toFixed(2)}  (cutoff ${res.escape_cost.toFixed(2)})`}
              hint={`A candidate must cost less than 1 − τ = ${res.escape_cost.toFixed(2)} to beat the escape hatch. Default τ = 0.62.`}
              onChange={(v) => set("tau", v)}
              marker={0.52}
              markerLabel="0.52"
            />
            <p className="flex items-center gap-2 font-mono text-[11px] text-[#8B93A4]">
              <span className={`h-2 w-2 rounded-full ${source === "api" ? "bg-emeraldSig" : "bg-amberSig"}`} />
              {source === "api" ? `FastAPI engine · ${ms.toFixed(0)} ms` : "Client symbolic engine · 0 ms"}
            </p>
          </div>

          {/* Results */}
          <div className="min-w-0 space-y-6">
            <div className="grid gap-3 md:grid-cols-3" aria-live="polite">
              {res.rows.map((row) => {
                const s = STATUS_STYLE[row.status];
                return (
                  <div key={row.line_id} className={`rounded-xl border p-4 transition-colors ${s.box}`}>
                    <p className="font-mono text-xs font-bold text-fg">{row.label}</p>
                    <AnimatePresence mode="wait">
                      <motion.p
                        key={row.badge}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18 }}
                        className={`mt-2 flex items-start gap-1.5 text-sm font-extrabold leading-snug ${s.text}`}
                      >
                        <s.icon size={16} className="mt-0.5 shrink-0" aria-hidden />
                        {row.badge}
                      </motion.p>
                    </AnimatePresence>
                    <p className="mt-2 font-mono text-[11px] text-fg2">
                      best look-alike cost {row.best_candidate_cost?.toFixed(2)} vs escape {row.escape_cost.toFixed(2)}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
              {/* Gibberish shutoff */}
              <div className="rounded-2xl border border-hairline bg-surface p-5">
                <h3 className="text-sm font-bold text-fg">Gibberish Shutoff Indicator <span className="font-mono text-fg2">(α_text)</span></h3>
                <div className="mt-4 flex items-center gap-4">
                  <div
                    className={`grid h-12 w-20 shrink-0 place-items-center rounded-full border text-xs font-bold ${
                      res.text_muted ? "border-amberSig/50 bg-amberSig/10 text-[#FBBF24]" : "border-emeraldSig/50 bg-emeraldSig/10 text-[#34D399]"
                    }`}
                  >
                    {res.text_muted ? "MUTED" : "ACTIVE"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-lg font-bold text-fg">
                      Text Embedding Weight: {res.text_weight_pct.toFixed(1)}% {res.text_muted && "(Muted)"}
                    </p>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-elevated" role="meter" aria-valuenow={res.text_weight_pct} aria-valuemin={0} aria-valuemax={30} aria-label="Text embedding weight">
                      <motion.div
                        className="h-full rounded-full bg-emeraldSig"
                        animate={{ width: `${Math.min(100, (res.text_weight_pct / 30) * 100)}%` }}
                        transition={{ type: "spring", stiffness: 160, damping: 24 }}
                      />
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-sm text-fg2">
                  Stops meaningless part codes from polluting similarity math. α_text = <span className="font-mono text-fg">{res.alpha_text.toFixed(3)}</span>
                  {res.text_muted ? ": “Part #XJ-900” carries no words, so the engine ignores text entirely." : ": a real description, so words are trusted."}
                </p>
              </div>

              {/* K_pack valley */}
              <div className="rounded-2xl border border-hairline bg-surface p-5">
                <h3 className="text-sm font-bold text-fg">
                  <span className="font-mono">K_pack</span> Packaging Valley Chart
                </h3>
                <svg viewBox="0 0 440 210" className="mt-3 w-full" role="img" aria-label="Bar chart of price residual per pack size with a single deep dip at the correct pack size">
                  {res.k_pack_chart.map((b, i) => {
                    const w = 440 / res.k_pack_chart.length;
                    const h = Math.min(1, b.residual / chartMax) * 150;
                    return (
                      <g key={b.k}>
                        <rect
                          x={i * w + 4}
                          y={170 - h}
                          width={w - 8}
                          height={Math.max(2, h)}
                          rx={3}
                          fill={b.is_best ? "#10B981" : "#475569"}
                        />
                        <text x={i * w + w / 2} y={188} textAnchor="middle" fontSize={11} fill="#A1A7B5" fontFamily="var(--font-mono)">
                          {b.k}
                        </text>
                        {b.is_best && (
                          <text x={i * w + w / 2} y={170 - h - 6} textAnchor="middle" fontSize={11} fontWeight={700} fill="#34D399" fontFamily="var(--font-mono)">
                            k={b.k}
                          </text>
                        )}
                      </g>
                    );
                  })}
                  <line x1={0} x2={440} y1={170 - (res.k_tolerance / chartMax) * 150} y2={170 - (res.k_tolerance / chartMax) * 150} stroke="#F59E0B" strokeDasharray="5 4" />
                  <text x={436} y={170 - (res.k_tolerance / chartMax) * 150 - 5} textAnchor="end" fontSize={10.5} fill="#FBBF24" fontFamily="var(--font-mono)">
                    9% Bulk Discount Tolerance
                  </text>
                  <line x1={0} x2={440} y1={170} y2={170} stroke="#242833" />
                  <text x={0} y={206} fontSize={10.5} fill="#8B93A4">pack size k (units per carton)</text>
                </svg>
                <p className="mt-2 text-sm text-fg2">
                  Lower bar = closer price fit. Only a <b className="text-fg">{res.k_star}-pack</b> explains{" "}
                  <span className="font-mono text-fg">${priceDollars.toFixed(2)}/ctn</span>.
                </p>
              </div>
            </div>

            {/* Heatmap */}
            <div className="rounded-2xl border border-hairline bg-surface p-5">
              <h3 className="text-sm font-bold text-fg">Open-Set Hungarian Escape-Hatch Matrix</h3>
              <p className="mt-1 text-sm text-fg2">
                Each invoice line either maps to one real SKU or exits through its own private escape column. Lowest total cost wins.
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] border-separate border-spacing-1 text-center font-mono text-[11px]">
                  <thead>
                    <tr>
                      <th className="w-40 text-left font-medium text-fg2">invoice line</th>
                      {cm.cols.map((c, ci) => (
                        <th key={c} className={`px-1 pb-1 font-medium ${ci >= cm.n_candidates ? "text-[#60A5FA]" : "text-fg2"}`}>
                          {ci >= cm.n_candidates ? c.replace("NEW_SKU_", "NEW ") : shortSku(c)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cm.values.map((row, r) => (
                      <tr key={cm.rows[r]}>
                        <th className="pr-2 text-left font-medium text-fg">{res.rows[r].line_id}</th>
                        {row.map((v, c) => {
                          const dummy = c >= cm.n_candidates;
                          const pen = cm.penalized[r][c];
                          const assigned = cm.assignment[r] === c;
                          const t = Math.min(1, v / 1.5);
                          const mix = (a: number[], b: number[]) =>
                            `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(",")})`;
                          const bg = dummy
                            ? mix([30, 64, 175], [23, 37, 84])
                            : pen
                              ? mix([153, 27, 27], [59, 18, 18])
                              : mix([4, 120, 87], [27, 36, 48]);
                          return (
                            <td key={c}>
                              <button
                                type="button"
                                onMouseEnter={() => setHover({ r, c })}
                                onFocus={() => setHover({ r, c })}
                                onMouseLeave={() => setHover(null)}
                                aria-label={`${res.rows[r].line_id} column ${cm.cols[c]} cost ${v.toFixed(2)}${assigned ? " assigned" : ""}`}
                                className={`relative h-11 w-full rounded-md border font-bold text-fg transition ${
                                  assigned ? "border-white ring-2 ring-white" : "border-transparent hover:border-fg2"
                                }`}
                                style={{ background: bg }}
                              >
                                {v.toFixed(2)}
                                {assigned && <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-white text-[9px] text-obsidian">✓</span>}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 min-h-[3.25rem] rounded-lg border border-hairline bg-elevated px-3 py-2 text-sm text-fg" aria-live="polite">
                {tip ?? <span className="text-fg2">Hover or focus any cell for a plain-English explanation.</span>}
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-fg2">
                <li className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm bg-[#047857]" /> Non-penalized real SKU (darker = costlier)</li>
                <li className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm bg-[#991B1B]" /> Penalized (+0.50, violates a physical rule)</li>
                <li className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm bg-[#1E40AF]" /> Escape hatch: Create New SKU (cost = 1 − τ)</li>
                <li className="flex items-center gap-2"><i className="h-3 w-3 rounded-sm border-2 border-white" /> ✓ Assigned by Hungarian solver</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
