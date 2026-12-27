"use client";

import { motion } from "framer-motion";
import { ArrowUp, CheckCircle2, Cpu, Loader2, RefreshCw, Scale } from "lucide-react";
import { useEffect, useState } from "react";

import DualMetricCard from "@/components/DualMetricCard";
import {
  getBenchmark,
  rerunBenchmark,
  type BenchmarkResults,
  type EngineSource,
} from "@/lib/api";
import { benchmarkFallback } from "@/lib/fallback";
import {
  deterministicMetrics,
  HONEST_ENGINEERING,
  visionMetrics,
} from "@/lib/metrics";

const SUITE_META: { key: string; label: string }[] = [
  { key: "A", label: "Opaque Renames" },
  { key: "B", label: "Open-Set Collisions" },
  { key: "C", label: "Missing Modality" },
  { key: "D", label: "Split-Shipment GAAP" },
  { key: "E", label: "Messy-Ink BoL" },
  { key: "F", label: "Handwritten Fraud" },
  { key: "G", label: "Adversarial >12% Jump" },
];

export default function BenchmarkSuite() {
  const [data, setData] = useState<BenchmarkResults>(() => benchmarkFallback());
  const [source, setSource] = useState<EngineSource>("client");
  const [running, setRunning] = useState(false);
  const [runNote, setRunNote] = useState<string>("Verified snapshot (seed=42)");

  useEffect(() => {
    let alive = true;
    getBenchmark().then((out) => {
      if (!alive) return;
      setData(out.data);
      setSource(out.source);
      setRunNote(
        out.source === "api"
          ? "Loaded from FastAPI benchmarks/results.json (seed=42)"
          : "Embedded verified snapshot (seed=42 · offline fallback)",
      );
    });
    return () => {
      alive = false;
    };
  }, []);

  const handleRerun = async () => {
    setRunning(true);
    const out = await rerunBenchmark();
    setData(out.data);
    setSource(out.source);
    setRunNote(
      out.source === "api"
        ? `Live CPU re-run completed across ${out.data.total_scenarios} scenarios in ${(out.ms / 1000).toFixed(2)}s`
        : "Backend waking up or busy — displaying verified 260-scenario snapshot (seed=42); click again in ~20s",
    );
    setRunning(false);
  };

  const detCards = deterministicMetrics(data);
  const visCards = visionMetrics(data);
  const inv = data.deterministic_solver_benchmarks.invar_ledger;
  const base = data.deterministic_solver_benchmarks.baseline_steelmanned;
  const vis = data.layer3_anti_sycophancy_simulation;

  const groupedBars = [
    {
      label: "SKU + UoM Exact-Match F1",
      base: base.opaque_sku_uom_f1,
      invar: inv.opaque_sku_uom_f1,
      note: "Opaque vendor codes + implicit pack sizes",
    },
    {
      label: "Auto-Approve Precision",
      base: base.auto_approve_precision_pct,
      invar: inv.auto_approve_precision_pct,
      note: "Zero silent ledger errors on auto-approved lines",
    },
    {
      label: "Catalog Integrity (100% − False-Map)",
      base: Number((100 - base.new_sku_false_map_rate_pct).toFixed(2)),
      invar: Number((100 - inv.new_sku_false_map_rate_pct).toFixed(2)),
      note: "Domain-adjacent brand-new SKUs blocked from corrupting ERP",
    },
    {
      label: "Exact Violator Invoice Attribution",
      base: base.unfrozen_mcmf_violator_attribution_pct,
      invar: inv.double_bill_violator_attribution_pct,
      note: "Blames duplicate INV-C instead of already-PAID INV-A",
    },
    {
      label: "Suite G Adversarial Safe Abstention",
      base: base.suite_g_safe_abstention_rate_pct,
      invar: inv.suite_g_safe_abstention_rate_pct,
      note: "0 unsafe silent auto-approvals on >12% price jumps",
    },
  ];

  const visionBars = [
    {
      label: "Messy-Ink BoL Self-Heal Rate (Higher is Better)",
      unprimed: vis.baseline_unprimed_threshold_065.messy_ink_self_heal_rate_pct,
      primed: vis.baseline_primed_vlm_sim.messy_ink_self_heal_rate_pct,
      invar: vis.invar_blind_beam.messy_ink_self_heal_rate_pct,
    },
    {
      label: "Sycophantic Fraud Approval Rate (Lower is Better)",
      unprimed: vis.baseline_unprimed_threshold_065.sycophantic_fraud_approval_rate_pct,
      primed: vis.baseline_primed_vlm_sim.sycophantic_fraud_approval_rate_pct,
      invar: vis.invar_blind_beam.sycophantic_fraud_approval_rate_pct,
    },
  ];

  return (
    <section id="benchmarks" className="border-t border-hairline px-6 py-28">
      <div className="mx-auto max-w-6xl">
        {/* Header & Live Re-Run */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-emeraldSig">
              Act 6 · {data.total_scenarios}-Scenario Steelmanned Benchmark
            </p>
            <h2 className="mt-3 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-fg sm:text-5xl">
              Measured against steelmanned baselines—decoded in plain English.
            </h2>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg2">
              Every metric pairs its formal engineering definition with what it actually means for an AP team. No strawmen:
              the baseline uses real vector embeddings, regex pack parsing, and OR-Tools global min-cost flow.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <button
              type="button"
              onClick={() => void handleRerun()}
              disabled={running}
              className="inline-flex items-center gap-2 rounded-full bg-emeraldSig px-5 py-3 text-sm font-extrabold text-obsidian transition hover:bg-[#34D399] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {running ? (
                <Loader2 size={16} className="animate-spin" aria-hidden />
              ) : (
                <RefreshCw size={16} aria-hidden />
              )}
              {running ? "Running 260 scenarios on CPU…" : "Re-Run All 260 Scenarios Live"}
            </button>
            <p className="flex items-center gap-2 font-mono text-[11px] text-[#8B93A4]">
              <span
                className={`h-2 w-2 rounded-full ${
                  source === "api" ? "bg-emeraldSig" : "bg-amberSig"
                }`}
              />
              {runNote}
            </p>
          </div>
        </div>

        {/* Suite breakdown strip */}
        <ul className="mt-8 flex flex-wrap gap-2" aria-label="Benchmark suite breakdown">
          {SUITE_META.map((s) => (
            <li
              key={s.key}
              className="rounded-full border border-hairline bg-surface px-3 py-1 font-mono text-xs text-fg2"
            >
              <span className="font-bold text-fg">Suite {s.key}</span> ({data.suite_breakdown[s.key] ?? 0}): {s.label}
            </li>
          ))}
        </ul>

        {/* PART A: Deterministic Solver & Physical-Invariant Benchmarks */}
        <div className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-xl font-extrabold text-fg">
              <Cpu size={19} className="text-emeraldSig" aria-hidden />
              (A) Deterministic Solver &amp; Physical-Invariant Benchmarks
            </h3>
            <span className="rounded-full border border-emeraldSig/40 bg-emeraldSig/10 px-3 py-1 font-mono text-xs font-bold text-[#34D399]">
              REAL CPU SOLVER RUNS · SUITES A–D &amp; G · SEED {data.seed}
            </span>
          </div>

          {/* Grouped comparison bars */}
          <div className="mt-5 rounded-2xl border border-hairline bg-surface p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-fg">
                Steelmanned Baseline vs. InvarLedger (Percentage Scores)
              </p>
              <div className="flex flex-wrap gap-4 font-mono text-xs text-fg2">
                <span className="flex items-center gap-2">
                  <i className="h-2.5 w-2.5 rounded-sm bg-amberSig" /> Steelmanned Baseline
                </span>
                <span className="flex items-center gap-2">
                  <i className="h-2.5 w-2.5 rounded-sm bg-emeraldSig" /> InvarLedger (Neuro-Symbolic)
                </span>
              </div>
            </div>
            <div className="space-y-4">
              {groupedBars.map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-fg">{row.label}</span>
                    <span className="font-mono text-xs text-fg2">{row.note}</span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="w-16 shrink-0 font-mono text-[11px] text-[#8B93A4]">Baseline</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-elevated">
                        <motion.div
                          initial={{ width: 0 }}
                          whileInView={{ width: `${Math.max(1.5, row.base)}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.7, ease: "easeOut" }}
                          className="h-full rounded-full bg-amberSig"
                        />
                      </div>
                      <span className="w-16 shrink-0 text-right font-mono text-xs font-semibold text-[#FBBF24]">
                        {row.base.toFixed(1)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="w-16 shrink-0 font-mono text-[11px] text-fg">Invar</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-elevated">
                        <motion.div
                          initial={{ width: 0 }}
                          whileInView={{ width: `${Math.max(1.5, row.invar)}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.85, ease: "easeOut" }}
                          className="h-full rounded-full bg-emeraldSig"
                        />
                      </div>
                      <span className="w-16 shrink-0 text-right font-mono text-xs font-bold text-[#34D399]">
                        {row.invar.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dual-layer KPI cards */}
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {detCards.map((m) => (
              <DualMetricCard key={m.id} m={m} />
            ))}
          </div>
        </div>

        {/* PART B: Layer 3 Anti-Sycophancy Evaluation */}
        <div className="mt-16 border-t border-hairline pt-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-xl font-extrabold text-fg">
                (B) Layer 3 Anti-Sycophancy Evaluation (80 Scenarios · Suites E–F)
              </h3>
              <p className="mt-1 text-sm text-fg2">
                Offline CI evaluates calibrated behavioral beams (<code className="font-mono text-fg">SimulatedPrimedVLMOracle</code>,
                ~55–70% confirmation bias on confusable digits like 35 vs 38). Test real smudged PNG crops live above.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-amberSig/50 bg-amberSig/10 px-3 py-1 font-mono text-xs font-bold text-[#FBBF24]">
                CALIBRATED BEHAVIORAL SIMULATION
              </span>
              <a
                href="#layer3"
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-elevated px-4 py-1.5 text-xs font-bold text-fg transition hover:border-emeraldSig hover:text-[#34D399]"
              >
                <ArrowUp size={13} aria-hidden /> Test Real PNGs in Live VLM Lab
              </a>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="space-y-5 rounded-2xl border border-hairline bg-surface p-6">
              <div className="flex flex-wrap gap-4 font-mono text-xs text-fg2">
                <span className="flex items-center gap-2">
                  <i className="h-2.5 w-2.5 rounded-sm bg-[#64748B]" /> Unprimed VLM (0.65)
                </span>
                <span className="flex items-center gap-2">
                  <i className="h-2.5 w-2.5 rounded-sm bg-crimsonSig" /> Primed VLM (Sim)
                </span>
                <span className="flex items-center gap-2">
                  <i className="h-2.5 w-2.5 rounded-sm bg-emeraldSig" /> InvarLedger Blind-Beam
                </span>
              </div>
              {visionBars.map((vb) => (
                <div key={vb.label} className="space-y-2">
                  <p className="text-sm font-semibold text-fg">{vb.label}</p>
                  {(
                    [
                      ["Unprimed", vb.unprimed, "bg-[#64748B]", "text-fg2"],
                      ["Primed", vb.primed, "bg-crimsonSig", "text-[#F87171]"],
                      ["Invar", vb.invar, "bg-emeraldSig", "text-[#34D399]"],
                    ] as const
                  ).map(([name, val, barCls, txtCls]) => (
                    <div key={name} className="flex items-center gap-3">
                      <span className="w-16 shrink-0 font-mono text-[11px] text-fg2">{name}</span>
                      <div className="h-3 flex-1 overflow-hidden rounded-full bg-elevated">
                        <motion.div
                          initial={{ width: 0 }}
                          whileInView={{ width: `${Math.max(val === 0 ? 1 : 2, val)}%` }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.7 }}
                          className={`h-full rounded-full ${barCls}`}
                        />
                      </div>
                      <span className={`w-14 shrink-0 text-right font-mono text-xs font-bold ${txtCls}`}>
                        {val.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {visCards.map((m) => (
                <DualMetricCard key={m.id} m={m} />
              ))}
            </div>
          </div>
        </div>

        {/* PART C: Dedicated Honest Engineering Callout Card */}
        <div className="mt-14 rounded-2xl border border-amberSig/50 bg-surface p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2.5 text-xl font-extrabold text-fg">
              <Scale size={20} className="text-[#FBBF24]" aria-hidden />
              {HONEST_ENGINEERING.title}
            </h3>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emeraldSig/40 bg-emeraldSig/10 px-3 py-1 font-mono text-xs font-bold text-[#34D399]">
              <CheckCircle2 size={13} aria-hidden /> 100.0% Auto-Approve Precision Preserved
            </span>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="space-y-4 text-sm leading-relaxed text-fg2">
              <p className="text-base text-fg">{HONEST_ENGINEERING.plain}</p>
              <p>{HONEST_ENGINEERING.safeguard}</p>
              <div className="grid gap-3 font-mono text-xs sm:grid-cols-2">
                <div className="rounded-xl border border-hairline bg-elevated p-3.5">
                  <p className="text-[#8B93A4]">True shipment (50-pack @ −4% bulk)</p>
                  <p className="mt-1 text-base font-bold text-fg">50 × 0.96 = 48.00 × list</p>
                </div>
                <div className="rounded-xl border border-hairline bg-elevated p-3.5">
                  <p className="text-[#8B93A4]">Algebraic twin (48-pack @ list)</p>
                  <p className="mt-1 text-base font-bold text-[#FBBF24]">48 × 1.00 = 48.00 × list (ε = 0.0000)</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-hairline bg-obsidian p-4">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                Exact 2 Residual Misses / 120 Known Lines (Suites A–C)
              </p>
              <div className="mt-3 space-y-2.5">
                {data.invar_failure_cases.map((fc) => (
                  <div
                    key={fc.scenario_id}
                    className="rounded-lg border border-hairline bg-surface p-3 font-mono text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-fg">
                        {fc.scenario_id} ({fc.line_id})
                      </span>
                      <span className="rounded-full border border-amberSig/50 bg-amberSig/10 px-2 py-0.5 text-[11px] font-bold text-[#FBBF24]">
                        {fc.action}
                      </span>
                    </div>
                    <p className="mt-1.5 text-fg2">
                      expected <b className="text-fg">k={fc.expected[1]}</b> · predicted{" "}
                      <b className="text-[#FBBF24]">k={fc.predicted[1]}</b> · confidence{" "}
                      <b className="text-[#34D399]">{fc.confidence.toFixed(4)}</b> (&lt; 0.88)
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
