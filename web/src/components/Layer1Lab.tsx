"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, ChevronDown, FlaskConical, Info, ShieldCheck, ToggleLeft, ToggleRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  runLayer1,
  type CustomLineInput,
  type EngineSource,
  type Layer1Params,
  type Layer1Result,
  type Layer1Row,
} from "@/lib/api";
import { simulateCustomLine, simulateLayer1 } from "@/lib/fallback";

const CUSTOM_PRESETS: { id: string; label: string; sub: string; line: CustomLineInput }[] = [
  {
    id: "wtf24",
    label: "#WTF-771 · $931.20 · 60 kg",
    sub: "24-pack SS Flow Valve",
    line: { raw_description: "#WTF-771", unit_price_dollars: 931.2, net_weight_kg: 60.0, uom: "CTN" },
  },
  {
    id: "solenoid10",
    label: "ZZ-009 · $384 · 14 kg",
    sub: "Gravity picks Solenoid 10-pk",
    line: { raw_description: "ZZ-009", unit_price_dollars: 384.0, net_weight_kg: 14.0, uom: "CTN" },
  },
  {
    id: "tie50",
    label: "GLORP-X · $1,920 · no wt",
    sub: "50×0.96 = 48.00 review",
    line: { raw_description: "GLORP-X", unit_price_dollars: 1920.0, net_weight_kg: null, uom: "CTN" },
  },
  {
    id: "quantum",
    label: "Quantum Flux Pump · $715",
    sub: "Escape Hatch → NEW_SKU",
    line: { raw_description: "Quantum Flux Pump", unit_price_dollars: 715.0, net_weight_kg: 42.0, uom: "EA" },
  },
];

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
        <output htmlFor={id} className="font-mono text-xs font-bold text-emeraldSig sm:text-sm">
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
      <p className="mt-4 text-xs leading-relaxed text-[#8B93A4]">{hint}</p>
    </div>
  );
}

export default function Layer1Lab() {
  const [p, setP] = useState<Layer1Params>(DEFAULTS);
  const [res, setRes] = useState<Layer1Result>(() => simulateLayer1(DEFAULTS));
  const [source, setSource] = useState<EngineSource>("client");
  const [ms, setMs] = useState(0);
  const [showMatrix, setShowMatrix] = useState(false);
  const [showSandbox, setShowSandbox] = useState(false);
  const [customLine, setCustomLine] = useState<CustomLineInput>(CUSTOM_PRESETS[0].line);
  const [hover, setHover] = useState<{ r: number; c: number } | null>(null);
  const seq = useRef(0);

  const customRes =
    showSandbox && res.custom_result
      ? res.custom_result
      : simulateCustomLine(customLine, p.tau);

  useEffect(() => {
    const id = ++seq.current;
    const reqParams: Layer1Params = showSandbox ? { ...p, custom_line: customLine } : p;
    const timer = setTimeout(() => {
      runLayer1(reqParams).then((out) => {
        if (id !== seq.current) return;
        setRes(out.data);
        setSource(out.source);
        setMs(out.ms);
      });
    }, 50);
    return () => clearTimeout(timer);
  }, [p, showSandbox, customLine]);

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
  const plotTop = 36;
  const plotBottom = 176;
  const plotHeight = plotBottom - plotTop;
  const tolY = plotBottom - (res.k_tolerance / chartMax) * plotHeight;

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
        : `Cost ${cost.toFixed(4)}: another row's private escape column (+0.0001 offset so each line uses its own).`;
    }
    const pen = cm.penalized[r][c];
    const ev = cm.evidence[r][c];
    return `${row.line_id} vs ${col}: evidence score ${ev?.toFixed(2)} → cost ${cost.toFixed(2)}${
      pen ? " (includes +0.50 penalty: a hard physical constraint is violated)" : ""
    }. ${
      assigned
        ? "Cheapest global assignment, so the line is mapped here."
        : `Escape hatch costs ${res.escape_cost.toFixed(2)}${cost > res.escape_cost ? " (cheaper → rejected)" : ""}.`
    }`;
  })();

  return (
    <div id="layer1">
      <div className="max-w-3xl">
        <h3 className="text-2xl font-extrabold leading-tight tracking-tight text-fg sm:text-3xl">
          Your vendor renamed a $40 valve to <span className="font-mono text-[#34D399]">#XJ-900</span>.
        </h3>
        <p className="mt-2 text-base leading-relaxed text-fg2">
          Text search goes blind. Weight and industrial pack sizes don&apos;t. Drag <b className="text-fg">τ</b> below{" "}
          <span className="font-mono text-[#F87171]">0.52</span> to watch a look-alike product corrupt the catalog.
        </p>
      </div>

      <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,330px)_minmax(0,1fr)]">
        {/* Controls */}
        <div className="space-y-5 rounded-2xl border border-hairline bg-surface p-5">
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
              <span className="block text-xs text-[#8B93A4]">
                Switch to {p.is_opaque ? "Descriptive Label" : "Opaque Vendor Code"}
              </span>
            </span>
            {p.is_opaque ? (
              <ToggleRight className="shrink-0 text-emeraldSig" size={30} />
            ) : (
              <ToggleLeft className="shrink-0 text-fg2" size={30} />
            )}
          </button>

          <Slider
            id="disc"
            label="Bulk Discount / Inflation"
            value={p.discount_pct}
            min={-9}
            max={9}
            step={0.5}
            display={`${p.discount_pct > 0 ? "+" : ""}${p.discount_pct.toFixed(1)}%`}
            hint={`Invoice bills $${priceDollars.toFixed(2)}/ctn vs. $480.00 list price for a 12-pack.`}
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
            hint="Real warehouse scales drift—watch the mass invariant absorb noise cleanly."
            onChange={(v) => set("tare_noise_kg", v)}
          />
          <Slider
            id="tau"
            label="Open-Set Threshold (τ)"
            value={p.tau}
            min={0.25}
            max={0.85}
            step={0.01}
            display={`τ = ${p.tau.toFixed(2)} (cut ${res.escape_cost.toFixed(2)})`}
            hint={`Candidates must beat escape cost 1 − τ = ${res.escape_cost.toFixed(2)}. Drag < 0.52 to break LAB-L3.`}
            onChange={(v) => set("tau", v)}
            marker={0.52}
            markerLabel="0.52 flip"
          />
          <p className="flex items-center gap-2 font-mono text-[11px] text-[#8B93A4]">
            <span className={`h-2 w-2 rounded-full ${source === "api" ? "bg-emeraldSig" : "bg-amberSig"}`} />
            {source === "api" ? `Live FastAPI · ${ms.toFixed(0)} ms` : "Edge symbolic engine · 0 ms"}
          </p>
        </div>

        {/* Main clean visualization column */}
        <div className="min-w-0 space-y-5">
          {/* 3 Live Row Decision Badges */}
          <div className="grid gap-3 md:grid-cols-3" aria-live="polite">
            {res.rows.map((row) => {
              const s = STATUS_STYLE[row.status];
              return (
                <div key={row.line_id} className={`rounded-xl border p-4 transition-colors ${s.box}`}>
                  <p className="font-mono text-xs font-bold text-fg">{row.label}</p>
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={row.badge}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      transition={{ duration: 0.16 }}
                      className={`mt-2 flex items-start gap-1.5 text-sm font-extrabold leading-snug ${s.text}`}
                    >
                      <s.icon size={16} className="mt-0.5 shrink-0" aria-hidden />
                      {row.badge}
                    </motion.p>
                  </AnimatePresence>
                  <p className="mt-2 font-mono text-[11px] text-fg2">
                    best cost {row.best_candidate_cost?.toFixed(2)} vs escape {row.escape_cost.toFixed(2)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Gibberish Shutoff + K_pack Valley */}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="rounded-2xl border border-hairline bg-surface p-5">
              <h4 className="text-sm font-bold text-fg">
                Gibberish Shutoff Indicator <span className="font-mono text-fg2">(α_text)</span>
              </h4>
              <div className="mt-4 flex items-center gap-4">
                <div
                  className={`grid h-11 w-20 shrink-0 place-items-center rounded-full border text-xs font-bold ${
                    res.text_muted
                      ? "border-amberSig/50 bg-amberSig/10 text-[#FBBF24]"
                      : "border-emeraldSig/50 bg-emeraldSig/10 text-[#34D399]"
                  }`}
                >
                  {res.text_muted ? "MUTED" : "ACTIVE"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-base font-bold text-fg">
                    Text Weight: {res.text_weight_pct.toFixed(1)}% {res.text_muted && "(Muted)"}
                  </p>
                  <div
                    className="mt-2 h-2.5 overflow-hidden rounded-full bg-elevated"
                    role="meter"
                    aria-valuenow={res.text_weight_pct}
                    aria-valuemin={0}
                    aria-valuemax={30}
                    aria-label="Text embedding weight"
                  >
                    <motion.div
                      className="h-full rounded-full bg-emeraldSig"
                      animate={{ width: `${Math.min(100, (res.text_weight_pct / 30) * 100)}%` }}
                      transition={{ type: "spring", stiffness: 160, damping: 24 }}
                    />
                  </div>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-fg2">
                Stops meaningless part codes from polluting similarity math. α_text ={" "}
                <span className="font-mono text-fg">{res.alpha_text.toFixed(3)}</span>
                {res.text_muted
                  ? " — “Part #XJ-900” has no product words, so text weight drops to zero."
                  : " — descriptive words detected, so text embeddings stay active."}
              </p>
            </div>

            <div className="rounded-2xl border border-hairline bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-fg">
                  <span className="font-mono">K_pack</span> Packaging Valley Chart
                </h4>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amberSig/40 bg-obsidian/90 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#FBBF24]">
                  <span className="inline-block h-0.5 w-3 border-t-2 border-dashed border-amberSig" />
                  9% Bulk Discount Tolerance
                </span>
              </div>

              <svg
                viewBox="0 0 440 206"
                className="mt-3 w-full"
                role="img"
                aria-label="Bar chart of price log-ratio residual per pack size with a single deep valley at k=12"
              >
                {res.k_pack_chart.map((b, i) => {
                  const w = 440 / res.k_pack_chart.length;
                  const h = Math.min(1, b.residual / chartMax) * plotHeight;
                  return (
                    <g key={b.k}>
                      <rect
                        x={i * w + 4}
                        y={plotBottom - h}
                        width={w - 8}
                        height={Math.max(2, h)}
                        rx={3}
                        fill={b.is_best ? "#10B981" : "#475569"}
                      />
                      <text
                        x={i * w + w / 2}
                        y={plotBottom + 16}
                        textAnchor="middle"
                        fontSize={10.5}
                        fill="#A1A7B5"
                        fontFamily="var(--font-mono)"
                      >
                        {b.k}
                      </text>
                      {b.is_best && (
                        <text
                          x={i * w + w / 2}
                          y={Math.max(22, plotBottom - h - 7)}
                          textAnchor="middle"
                          fontSize={11}
                          fontWeight={700}
                          fill="#34D399"
                          fontFamily="var(--font-mono)"
                        >
                          k={b.k}
                        </text>
                      )}
                    </g>
                  );
                })}
                <line x1={0} x2={440} y1={tolY} y2={tolY} stroke="#F59E0B" strokeWidth={1.5} strokeDasharray="5 4" />
                <line x1={0} x2={440} y1={plotBottom} y2={plotBottom} stroke="#242833" />
              </svg>

              <p className="mt-3 text-sm text-fg2">
                Lower bar = closer price fit. Only a <b className="text-fg">{res.k_star}-pack</b> explains{" "}
                <span className="font-mono text-fg">${priceDollars.toFixed(2)}/ctn</span>.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Custom Invoice Line Sandbox ("Break the Engine Yourself") */}
      <div className="mt-6">
        <button
          type="button"
          onClick={() => setShowSandbox((v) => !v)}
          aria-expanded={showSandbox}
          className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-emeraldSig/40 bg-surface px-5 py-3.5 text-left font-mono text-xs font-bold text-fg transition hover:border-emeraldSig sm:text-sm"
        >
          <span className="flex items-center gap-2">
            <FlaskConical size={16} className="text-emeraldSig" aria-hidden />
            Break the Engine Yourself — Custom Invoice Line Sandbox
          </span>
          <span className="flex items-center gap-3">
            <span className="hidden font-hand -rotate-1 text-xl font-bold leading-none text-[#FF5252] sm:inline">
              type any fake code, price &amp; weight!
            </span>
            <ChevronDown
              size={16}
              className={`text-emeraldSig transition-transform duration-200 ${showSandbox ? "rotate-180" : ""}`}
              aria-hidden
            />
          </span>
        </button>

        <AnimatePresence initial={false}>
          {showSandbox && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="mt-3 space-y-5 rounded-2xl border border-hairline bg-surface p-5">
                {/* 4 One-Click Test Presets */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-fg2">
                    Presets:
                  </span>
                  {CUSTOM_PRESETS.map((pr) => {
                    const active =
                      customLine.raw_description === pr.line.raw_description &&
                      customLine.unit_price_dollars === pr.line.unit_price_dollars &&
                      customLine.net_weight_kg === pr.line.net_weight_kg &&
                      customLine.uom === pr.line.uom;
                    return (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => setCustomLine(pr.line)}
                        className={`rounded-full border px-3 py-1.5 text-left font-mono text-[11px] transition ${
                          active
                            ? "border-emeraldSig bg-emeraldSig/15 text-[#34D399]"
                            : "border-hairline bg-elevated text-fg2 hover:border-fg2 hover:text-fg"
                        }`}
                      >
                        <b>{pr.label}</b>{" "}
                        <span className="hidden opacity-75 md:inline">({pr.sub})</span>
                      </button>
                    );
                  })}
                </div>

                {/* Editable Inputs */}
                <div className="grid gap-3 md:grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_auto]">
                  <label className="block">
                    <span className="font-mono text-[11px] font-semibold text-fg2">
                      Vendor Description / Gibberish Code
                    </span>
                    <input
                      type="text"
                      value={customLine.raw_description}
                      onChange={(e) => setCustomLine((s) => ({ ...s, raw_description: e.target.value }))}
                      placeholder="#WTF-771"
                      className="mt-1.5 w-full rounded-lg border border-hairline bg-obsidian px-3 py-2 font-mono text-sm text-fg placeholder:text-[#6B7280] focus:border-emeraldSig focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="font-mono text-[11px] font-semibold text-fg2">Billed Price ($)</span>
                    <input
                      type="number"
                      min={1}
                      step={0.1}
                      value={customLine.unit_price_dollars}
                      onChange={(e) =>
                        setCustomLine((s) => ({
                          ...s,
                          unit_price_dollars: Math.max(0.01, parseFloat(e.target.value) || 0.01),
                        }))
                      }
                      className="mt-1.5 w-full rounded-lg border border-hairline bg-obsidian px-3 py-2 font-mono text-sm text-fg focus:border-emeraldSig focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="flex items-center justify-between font-mono text-[11px] font-semibold text-fg2">
                      <span>Net Weight (kg)</span>
                      {customLine.net_weight_kg !== null && (
                        <button
                          type="button"
                          onClick={() => setCustomLine((s) => ({ ...s, net_weight_kg: null }))}
                          className="text-[10px] text-[#FBBF24] underline hover:text-fg"
                        >
                          clear
                        </button>
                      )}
                    </span>
                    <input
                      type="number"
                      min={0.1}
                      step={0.5}
                      value={customLine.net_weight_kg ?? ""}
                      placeholder="Missing (optional)"
                      onChange={(e) =>
                        setCustomLine((s) => ({
                          ...s,
                          net_weight_kg: e.target.value === "" ? null : Math.max(0.1, parseFloat(e.target.value) || 0.1),
                        }))
                      }
                      className="mt-1.5 w-full rounded-lg border border-hairline bg-obsidian px-3 py-2 font-mono text-sm text-fg placeholder:text-[#6B7280] focus:border-emeraldSig focus:outline-none"
                    />
                  </label>
                  <div>
                    <span className="block font-mono text-[11px] font-semibold text-fg2">UoM</span>
                    <div className="mt-1.5 flex rounded-lg border border-hairline bg-obsidian p-1">
                      {(["CTN", "EA"] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setCustomLine((s) => ({ ...s, uom: u }))}
                          className={`rounded-md px-3 py-1 font-mono text-xs font-bold transition ${
                            customLine.uom === u ? "bg-fg text-obsidian" : "text-fg2 hover:text-fg"
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Solver Output: 3 Compact Panels */}
                <div className="grid gap-4 lg:grid-cols-3">
                  {/* 1. Verdict + α_text */}
                  <div className={`rounded-xl border p-4 ${STATUS_STYLE[customRes.status].box}`}>
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="font-bold text-fg">Solver Decision</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          customRes.text_muted
                            ? "border-amberSig/50 bg-amberSig/10 text-[#FBBF24]"
                            : "border-emeraldSig/50 bg-emeraldSig/10 text-[#34D399]"
                        }`}
                      >
                        α_text {customRes.alpha_text.toFixed(2)} · {customRes.text_muted ? "MUTED" : `${customRes.text_weight_pct}%`}
                      </span>
                    </div>
                    <p className={`mt-2.5 text-sm font-extrabold leading-snug ${STATUS_STYLE[customRes.status].text}`}>
                      {customRes.badge}
                    </p>
                    <p className="mt-1.5 font-mono text-[11px] text-fg">
                      {customRes.escape_wins
                        ? `Escape cost ${(customRes.escape_cost).toFixed(2)} beat every SKU`
                        : `k*=${customRes.scale_k} · conf ${customRes.confidence.toFixed(3)} ${customRes.haircut ? "(×0.85 haircut)" : ""}`}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-fg2">{customRes.rationale}</p>
                  </div>

                  {/* 2. Live K_pack Packaging Valley Mini-SVG */}
                  <div className="rounded-xl border border-hairline bg-obsidian p-4">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-bold text-fg">Live K_pack Valley</span>
                      <span className="text-[#34D399]">
                        {customRes.scale_k ? `k* = ${customRes.scale_k}` : "open-set"}
                      </span>
                    </div>
                    <svg viewBox="0 0 320 112" className="mt-2.5 w-full" aria-label="Custom line K_pack residuals">
                      {customRes.k_pack_chart.map((b, i) => {
                        const n = Math.max(1, customRes.k_pack_chart.length);
                        const w = 320 / n;
                        const h = Math.min(1, b.residual / 0.8) * 78;
                        return (
                          <g key={b.k}>
                            <rect
                              x={i * w + 2}
                              y={92 - h}
                              width={Math.max(4, w - 4)}
                              height={Math.max(2, h)}
                              rx={2}
                              fill={b.is_best ? "#10B981" : "#475569"}
                            />
                            <text
                              x={i * w + w / 2}
                              y={106}
                              textAnchor="middle"
                              fontSize={n > 10 ? 8.5 : 10}
                              fill={b.is_best ? "#34D399" : "#9CA3AF"}
                              fontFamily="var(--font-mono)"
                            >
                              {b.k}
                            </text>
                          </g>
                        );
                      })}
                      <line x1={0} x2={320} y1={92 - (0.095 / 0.8) * 78} y2={92 - (0.095 / 0.8) * 78} stroke="#F59E0B" strokeWidth={1.2} strokeDasharray="4 3" />
                      <line x1={0} x2={320} y1={92} y2={92} stroke="#242833" />
                    </svg>
                  </div>

                  {/* 3. Live 6-Bar Hungarian Cost Race (5 Catalog SKUs vs Escape Hatch) */}
                  <div className="rounded-xl border border-hairline bg-obsidian p-4">
                    <div className="mb-2 flex items-center justify-between font-mono text-[11px]">
                      <span className="font-bold text-fg">Hungarian Cost Race</span>
                      <span className="text-[#60A5FA]">lower wins (τ={p.tau.toFixed(2)})</span>
                    </div>
                    <ul className="space-y-1.5 font-mono text-[10.5px]">
                      {customRes.candidates.map((cand) => {
                        const pct = Math.min(100, (cand.cost / 1.5) * 100);
                        return (
                          <li key={cand.sku_id} className="flex items-center gap-2">
                            <span
                              className={`w-16 shrink-0 truncate ${cand.is_winner ? "font-bold text-[#34D399]" : "text-fg2"}`}
                              title={`${cand.name} (${cand.unit_weight_kg} kg)`}
                            >
                              {shortSku(cand.sku_id)}
                            </span>
                            <div className="relative h-2.5 flex-1 overflow-hidden rounded bg-elevated">
                              <div
                                className={`h-full rounded transition-all duration-200 ${
                                  cand.is_winner
                                    ? "bg-emeraldSig"
                                    : cand.hard_feasible
                                      ? "bg-steelSig/70"
                                      : "bg-crimsonSig/70"
                                }`}
                                style={{ width: `${Math.max(3, pct)}%` }}
                              />
                              <span
                                aria-hidden
                                className="absolute inset-y-0 w-px bg-[#60A5FA]"
                                style={{ left: `${Math.min(99, (customRes.escape_cost / 1.5) * 100)}%` }}
                              />
                            </div>
                            <span className={`w-10 shrink-0 text-right ${cand.is_winner ? "font-bold text-[#34D399]" : "text-fg2"}`}>
                              {cand.cost.toFixed(2)}
                              {cand.is_winner ? "✓" : ""}
                            </span>
                          </li>
                        );
                      })}
                      <li className="flex items-center gap-2 border-t border-hairline pt-1.5">
                        <span className={`w-16 shrink-0 truncate ${customRes.escape_wins ? "font-bold text-[#60A5FA]" : "text-[#60A5FA]"}`}>
                          ESCAPE
                        </span>
                        <div className="h-2.5 flex-1 overflow-hidden rounded bg-elevated">
                          <div
                            className={`h-full rounded transition-all duration-200 ${customRes.escape_wins ? "bg-[#3B82F6]" : "bg-[#3B82F6]/45"}`}
                            style={{ width: `${Math.min(100, (customRes.escape_cost / 1.5) * 100)}%` }}
                          />
                        </div>
                        <span className={`w-10 shrink-0 text-right ${customRes.escape_wins ? "font-bold text-[#60A5FA]" : "text-fg2"}`}>
                          {customRes.escape_cost.toFixed(2)}
                          {customRes.escape_wins ? "✓" : ""}
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Progressive Disclosure: 8×3 Open-Set Escape-Hatch Matrix Drawer */}
      <div className="mt-6">
        <button
          type="button"
          onClick={() => setShowMatrix((v) => !v)}
          aria-expanded={showMatrix}
          className="flex w-full items-center justify-between rounded-xl border border-hairline bg-surface px-5 py-3.5 text-left font-mono text-xs font-bold text-fg transition hover:border-emeraldSig/60 sm:text-sm"
        >
          <span>Inspect Open-Set Escape-Hatch Matrix (8×3)</span>
          <ChevronDown
            size={16}
            className={`text-emeraldSig transition-transform duration-200 ${showMatrix ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>

        <AnimatePresence initial={false}>
          {showMatrix && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="mt-3 rounded-2xl border border-hairline bg-surface p-5">
                <p className="text-sm text-fg2">
                  Each invoice line either maps to one real SKU or exits through its private escape column (cost = 1 − τ).
                  Lowest global assignment cost wins.
                </p>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[640px] border-separate border-spacing-1 text-center font-mono text-[11px]">
                    <thead>
                      <tr>
                        <th className="w-36 text-left font-medium text-fg2">invoice line</th>
                        {cm.cols.map((c, ci) => (
                          <th
                            key={c}
                            className={`px-1 pb-1 font-medium ${ci >= cm.n_candidates ? "text-[#60A5FA]" : "text-fg2"}`}
                          >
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
                                  {assigned && (
                                    <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-white text-[9px] text-obsidian">
                                      ✓
                                    </span>
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div
                  className="mt-3 min-h-[3rem] rounded-lg border border-hairline bg-elevated px-3.5 py-2.5 text-sm text-fg"
                  aria-live="polite"
                >
                  {tip ?? <span className="text-fg2">Hover or focus any cell for a plain-English explanation.</span>}
                </div>
                <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-fg2">
                  <li className="flex items-center gap-2">
                    <i className="h-3 w-3 rounded-sm bg-[#047857]" /> Feasible real SKU (darker = costlier)
                  </li>
                  <li className="flex items-center gap-2">
                    <i className="h-3 w-3 rounded-sm bg-[#991B1B]" /> Penalized (+0.50 physical rule violation)
                  </li>
                  <li className="flex items-center gap-2">
                    <i className="h-3 w-3 rounded-sm bg-[#1E40AF]" /> Escape hatch: Create New SKU (1 − τ)
                  </li>
                  <li className="flex items-center gap-2">
                    <i className="h-3 w-3 rounded-sm border-2 border-white" /> ✓ Assigned by Hungarian solver
                  </li>
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
