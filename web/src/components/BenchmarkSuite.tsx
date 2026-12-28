"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, ChevronDown, Loader2, RefreshCw, Scale, Weight } from "lucide-react";
import { useEffect, useState } from "react";

import DualMetricCard from "@/components/DualMetricCard";
import type { EngineTab } from "@/components/EngineRoom";
import KineticOutcomeOrbit from "@/components/KineticOutcomeOrbit";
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

export default function BenchmarkSuite({
  onJumpToEngine,
}: {
  onJumpToEngine: (tab: EngineTab) => void;
}) {
  const [data, setData] = useState<BenchmarkResults>(() => benchmarkFallback());
  const [source, setSource] = useState<EngineSource>("client");
  const [running, setRunning] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [withWeight, setWithWeight] = useState(false);
  const [runNote, setRunNote] = useState<string>("Verified 260-scenario snapshot (seed=42)");

  useEffect(() => {
    let alive = true;
    getBenchmark().then((out) => {
      if (!alive) return;
      setData(out.data);
      setSource(out.source);
      setRunNote(
        out.source === "api"
          ? "Loaded live from FastAPI benchmarks/results.json (seed=42)"
          : "Verified 260-scenario snapshot (seed=42)",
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

  const allMetrics = [...deterministicMetrics(data), ...visionMetrics(data)];
  const inv = data.deterministic_solver_benchmarks.invar_ledger;
  const base = data.deterministic_solver_benchmarks.baseline_steelmanned;

  const groupedBars = [
    { label: "SKU + UoM Exact-Match F1", base: base.opaque_sku_uom_f1, invar: inv.opaque_sku_uom_f1 },
    { label: "Auto-Approve Precision", base: base.auto_approve_precision_pct, invar: inv.auto_approve_precision_pct },
    {
      label: "Catalog Integrity (100% − False-Map)",
      base: Number((100 - base.new_sku_false_map_rate_pct).toFixed(2)),
      invar: Number((100 - inv.new_sku_false_map_rate_pct).toFixed(2)),
    },
    {
      label: "Exact Violator Invoice Attribution",
      base: base.unfrozen_mcmf_violator_attribution_pct,
      invar: inv.double_bill_violator_attribution_pct,
    },
    {
      label: "Suite G Adversarial Safe Abstention",
      base: base.suite_g_safe_abstention_rate_pct,
      invar: inv.suite_g_safe_abstention_rate_pct,
    },
  ];

  return (
    <section id="outcomes" className="bg-paper-grain relative scroll-mt-28 pb-20 pt-16 text-ink">
      <span id="benchmarks" className="absolute -top-28" aria-hidden />

      {/* Chapter 4 Header */}
      <div className="mx-auto max-w-6xl px-6">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-verified">
          Chapter 04 · Verified Outcomes ({data.total_scenarios} Scenarios · Seed {data.seed})
        </p>
        <h2 className="mt-3 max-w-3xl font-serif text-4xl leading-tight text-ink sm:text-5xl">
          Measured against steelmanned baselines—proven in plain English.
        </h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slateInk">
          No strawmen: the baseline uses real vector embeddings, regex pack parsing, and OR-Tools global min-cost flow.
          Every card below starts with the business outcome first.
        </p>
      </div>

      {/* Awwwards Kinetic Revolving Showcase */}
      <KineticOutcomeOrbit onJumpToEngine={onJumpToEngine} />

      {/* Honest Engineering Spotlight Card (Archival Paper Light) */}
      <div className="mx-auto mt-14 max-w-6xl px-6">
        <div className="rounded-2xl border border-paperBorder bg-white p-6 shadow-paper sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2.5 font-serif text-2xl text-ink sm:text-3xl">
              <Scale size={22} className="shrink-0 text-review" aria-hidden />
              {HONEST_ENGINEERING.title}
            </h3>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/30 bg-[#ECFDF5] px-3 py-1 font-mono text-xs font-bold text-[#065F46]">
              <CheckCircle2 size={13} aria-hidden /> 100.0% Auto-Approve Precision Preserved
            </span>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <div className="space-y-4 text-sm leading-relaxed text-slateInk">
              <p className="text-base text-ink">{HONEST_ENGINEERING.plain}</p>
              <p>{HONEST_ENGINEERING.safeguard}</p>

              {/* Static Side-by-Side Algebraic Twin Evidence (no false button affordance) */}
              <div className="rounded-xl border border-paperBorder bg-paper p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-metaInk">
                    Algebraic Price Collision (Zero Price Delta)
                  </span>
                  <span className="rounded-full border border-[#D97706]/35 bg-[#FEF3C7] px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-[#92400E]">
                    IDENTICAL TO THE PENNY · ε = $0.00
                  </span>
                </div>
                <div className="grid items-center gap-3 font-mono text-xs sm:grid-cols-[1fr_auto_1fr]">
                  <div className="rounded-lg border border-paperBorder bg-white p-3">
                    <p className="text-[11px] text-metaInk">True shipment (50-pack @ −4%)</p>
                    <p className="mt-1 text-[15px] font-bold text-ink">50 × 0.96 = 48.00 × list</p>
                  </div>
                  <span
                    aria-hidden
                    className="mx-auto grid h-7 w-7 place-items-center rounded-full border border-paperBorder bg-white font-mono text-sm font-extrabold text-review"
                  >
                    ≡
                  </span>
                  <div className="rounded-lg border border-paperBorder bg-white p-3">
                    <p className="text-[11px] text-metaInk">Algebraic twin (48-pack @ list)</p>
                    <p className="mt-1 text-[15px] font-bold text-ink">48 × 1.00 = 48.00 × list</p>
                  </div>
                </div>
              </div>

              {/* Click-Driven Interactive Gravity Tie-Breaker (strictly onClick, zero hover hijack) */}
              <div className="rounded-xl border border-paperBorder bg-paper/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-ink">
                    <Weight size={13} className="text-verified" aria-hidden />
                    Interactive Proof: Break the Algebraic Tie
                  </p>
                  <span className="font-hand -rotate-1 text-xl font-bold leading-none text-[#C81E1E]">
                    {withWeight ? "✓ gravity broke the tie!" : "click to test with truck weight ↓"}
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label="Simulate truck scale weight tie-breaker"
                  className="mt-3 grid gap-2 sm:grid-cols-2"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!withWeight}
                    onClick={() => setWithWeight(false)}
                    className={`rounded-xl border px-3.5 py-2.5 text-left font-mono text-xs font-bold transition ${
                      !withWeight
                        ? "border-review bg-[#FEF3C7] text-[#92400E] shadow-sm"
                        : "border-paperBorder bg-white text-slateInk hover:border-ink/40 hover:text-ink"
                    }`}
                  >
                    As Billed: BoL Weight Missing
                    <span className="mt-0.5 block font-sans text-[11px] font-medium opacity-85">
                      1 invariant (price only) → ×0.85 haircut
                    </span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={withWeight}
                    onClick={() => setWithWeight(true)}
                    className={`rounded-xl border px-3.5 py-2.5 text-left font-mono text-xs font-bold transition ${
                      withWeight
                        ? "border-verified bg-[#ECFDF5] text-[#065F46] shadow-sm"
                        : "border-paperBorder bg-white text-slateInk hover:border-verified hover:text-ink"
                    }`}
                  >
                    + Inject Truck Scale Mass (125.0 kg)
                    <span className="mt-0.5 block font-sans text-[11px] font-medium opacity-85">
                      2 invariants (price + gravity) → tie broken
                    </span>
                  </button>
                </div>

                {/* Live animated confidence & verdict response */}
                <div className="mt-3.5 rounded-xl border border-paperBorder bg-white p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                    <span className="text-slateInk">
                      Confidence:{" "}
                      <b className={withWeight ? "text-verified" : "text-review"}>
                        {withWeight ? "0.9640" : "0.7519"}
                      </b>{" "}
                      <span className="text-metaInk">(auto-approve ≥ 0.88)</span>
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        withWeight
                          ? "border-[#0F766E]/40 bg-[#ECFDF5] text-[#065F46]"
                          : "border-[#D97706]/40 bg-[#FEF3C7] text-[#92400E]"
                      }`}
                    >
                      {withWeight ? "AUTO_APPROVE · Locked k=50" : "MATCHED_NEEDS_REVIEW"}
                    </span>
                  </div>
                  <div className="relative mt-2 h-2.5 rounded-full bg-[#E5E3DC]">
                    <motion.div
                      animate={{ width: withWeight ? "96.4%" : "75.19%" }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      className={`h-full rounded-full ${withWeight ? "bg-verified" : "bg-review"}`}
                    />
                    <span
                      aria-hidden
                      title="0.88 auto-approve gate"
                      className="absolute -top-1 bottom-[-4px] w-0.5 bg-ink"
                      style={{ left: "88%" }}
                    />
                  </div>
                  <p className="mt-2.5 font-mono text-[11.5px] leading-relaxed text-slateInk">
                    {withWeight
                      ? "125.0 kg net ÷ 2.5 kg/ea = 50.0 units exact (k=48 leaves 5.0 kg unexplained mass). Missing-modality haircut lifts → locked onto k=50."
                      : "Only 1 physical invariant (price) is present and both k=50 and k=48 hit ε = 0. Haircut drops confidence to 0.7519 → safely escalated to human review."}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-paperBorder bg-paper p-4">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-review">
                Exact 2 Residual Misses / 120 Known Lines (Suites A–C)
              </p>
              <div className="mt-3 space-y-2.5">
                {data.invar_failure_cases.map((fc) => (
                  <div
                    key={fc.scenario_id}
                    className="rounded-xl border border-paperBorder bg-white p-3.5 font-mono text-xs shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-ink">
                        {fc.scenario_id} ({fc.line_id})
                      </span>
                      <span className="rounded-full border border-[#D97706]/40 bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E]">
                        {fc.action}
                      </span>
                    </div>
                    <p className="mt-1.5 text-slateInk">
                      expected <b className="text-ink">k={fc.expected[1]}</b> · predicted{" "}
                      <b className="text-review">k={fc.predicted[1]}</b> · confidence{" "}
                      <b className="text-verified">{fc.confidence.toFixed(4)}</b> (&lt; 0.88)
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible Full 260-Scenario Scientific Audit Drawer */}
        <div className="mt-8">
          <button
            type="button"
            onClick={() => setAuditOpen((v) => !v)}
            aria-expanded={auditOpen}
            className="flex w-full items-center justify-between gap-4 rounded-2xl border border-paperBorder bg-white px-6 py-4 text-left font-mono text-xs font-bold text-ink shadow-paper transition hover:border-verified sm:text-sm"
          >
            <span>
              View Full 260-Scenario Steelmanned Benchmark Table ({allMetrics.length} Metrics) &amp; Re-Run Live
            </span>
            <ChevronDown
              size={18}
              className={`shrink-0 text-verified transition-transform duration-200 ${auditOpen ? "rotate-180" : ""}`}
              aria-hidden
            />
          </button>

          <AnimatePresence initial={false}>
            {auditOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden"
              >
                <div className="mt-4 space-y-6 rounded-2xl border border-paperBorder bg-white p-6 shadow-paper sm:p-8">
                  {/* Live Re-Run Bar + Suite Breakdown */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-paperBorder pb-5">
                    <div>
                      <p className="font-mono text-xs font-bold uppercase tracking-wider text-verified">
                        Full Scientific Audit · Seed {data.seed}
                      </p>
                      <p className="mt-1 flex items-center gap-2 font-mono text-xs text-metaInk">
                        <span
                          className={`h-2 w-2 rounded-full ${source === "api" ? "bg-verified" : "bg-review"}`}
                        />
                        {runNote}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRerun()}
                      disabled={running}
                      className="inline-flex items-center gap-2 rounded-full bg-verified px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0D625B] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {running ? (
                        <Loader2 size={15} className="animate-spin" aria-hidden />
                      ) : (
                        <RefreshCw size={15} aria-hidden />
                      )}
                      {running ? "Running 260 scenarios on CPU…" : "Re-Run All 260 Scenarios Live"}
                    </button>
                  </div>

                  <ul className="flex flex-wrap gap-2" aria-label="Benchmark suite breakdown">
                    {SUITE_META.map((s) => (
                      <li
                        key={s.key}
                        className="rounded-full border border-paperBorder bg-paper px-3 py-1 font-mono text-xs text-slateInk"
                      >
                        <b className="text-ink">Suite {s.key}</b> ({data.suite_breakdown[s.key] ?? 0}): {s.label}
                      </li>
                    ))}
                  </ul>

                  {/* Grouped horizontal bar comparison */}
                  <div className="rounded-xl border border-paperBorder bg-paper p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-bold text-ink">
                        Steelmanned Baseline vs. InvarLedger (Percentage Scores)
                      </p>
                      <div className="flex flex-wrap gap-4 font-mono text-xs text-slateInk">
                        <span className="flex items-center gap-1.5">
                          <i className="h-2.5 w-2.5 rounded-sm bg-review" /> Baseline
                        </span>
                        <span className="flex items-center gap-1.5">
                          <i className="h-2.5 w-2.5 rounded-sm bg-verified" /> InvarLedger
                        </span>
                      </div>
                    </div>
                    <div className="space-y-3.5">
                      {groupedBars.map((row) => (
                        <div key={row.label} className="space-y-1">
                          <span className="text-xs font-bold text-ink">{row.label}</span>
                          <div className="flex items-center gap-3">
                            <span className="w-16 shrink-0 font-mono text-[11px] text-metaInk">Baseline</span>
                            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E5E3DC]">
                              <div
                                className="h-full rounded-full bg-review"
                                style={{ width: `${Math.max(1.5, row.base)}%` }}
                              />
                            </div>
                            <span className="w-14 shrink-0 text-right font-mono text-xs font-semibold text-review">
                              {row.base.toFixed(1)}%
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="w-16 shrink-0 font-mono text-[11px] font-semibold text-ink">Invar</span>
                            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E5E3DC]">
                              <div
                                className="h-full rounded-full bg-verified"
                                style={{ width: `${Math.max(1.5, row.invar)}%` }}
                              />
                            </div>
                            <span className="w-14 shrink-0 text-right font-mono text-xs font-bold text-verified">
                              {row.invar.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* All 11 Metrics in Light-Mode DualMetricCard Grid */}
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {allMetrics.map((m) => (
                      <DualMetricCard key={m.id} m={m} />
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
