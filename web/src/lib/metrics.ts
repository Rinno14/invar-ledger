/**
 * Dual-layer metric dictionary + curated human-first showcase outcomes.
 */
import type { BenchmarkResults } from "@/lib/api";

export type Unit = "%" | "ms" | "count";
export type Tone = "improved" | "parity" | "safety_tradeoff" | "neutral_cpu";

export interface MetricCardData {
  id: string;
  officialName: string;
  before: number;
  after: number;
  beforeLabel: string;
  afterLabel: string;
  unit: Unit;
  better: "higher" | "lower";
  tone: Tone;
  customBadge?: string;
  decoder: string;
  takeaway: string;
}

export interface ShowcaseOutcome {
  id: string;
  headline: string;
  beforeDisplay: string;
  afterDisplay: string;
  deltaPill: string;
  copy: string;
  metricTag: string;
  engineTab: 1 | 2 | 3;
  engineTabLabel: string;
  basePct: number;
  invarPct: number;
  baseBarLabel: string;
  invarBarLabel: string;
  lowerIsBetter?: boolean;
  failureStory: string;
  fixStory: string;
}

export const SHOWCASE_OUTCOMES: ShowcaseOutcome[] = [
  {
    id: "auto-approve-precision",
    headline: "Zero Silent Errors on Auto-Paid Bills",
    beforeDisplay: "53.9%",
    afterDisplay: "100.0%",
    deltaPill: "+46.1 pts",
    copy: "Every invoice line paid automatically without human touch was 100% right—zero silent ledger leaks.",
    metricTag: "Auto-Approve Precision · n=70",
    engineTab: 1,
    engineTabLabel: "01 · Opaque SKUs",
    basePct: 53.85,
    invarPct: 100.0,
    baseBarLabel: "53.85% (46.15% silent errors)",
    invarBarLabel: "100.00% (0 silent errors)",
    failureStory:
      "Vector matchers auto-approve opaque invoices on weak cosine scores, letting wrong SKUs and wrong pack multipliers pay out silently.",
    fixStory:
      "InvarLedger requires ≥2 corroborating physical invariants (price ratio, mass, PO context) before auto-approval—routing thin evidence to review.",
  },
  {
    id: "catalog-overwrites",
    headline: "Zero Silent Catalog Overwrites",
    beforeDisplay: "60.0%",
    afterDisplay: "0.0%",
    deltaPill: "−60.0 pts",
    copy: "Brand-new look-alike products exit cleanly through Hungarian escape-hatch columns instead of corrupting existing SKUs.",
    metricTag: "Open-Set New-SKU False-Map Rate",
    engineTab: 1,
    engineTabLabel: "01 · Opaque SKUs",
    basePct: 60.0,
    invarPct: 0.0,
    baseBarLabel: "60.0% catalog corruption",
    invarBarLabel: "0.0% corruption",
    lowerIsBetter: true,
    failureStory:
      "A brand-new '3-inch Bronze Valve Variant' shares words with '2-inch SS Flow Valve', so cosine-threshold matchers overwrite ERP master data.",
    fixStory:
      "Open-set M×(N+M) Hungarian assignment gives every line a private NEW_SKU column priced at 1 − τ = 0.38, rejecting every look-alike.",
  },
  {
    id: "paid-history-rewrites",
    headline: "Zero Rewrites of Paid History",
    beforeDisplay: "80",
    afterDisplay: "0",
    deltaPill: "100% GAAP Safe",
    copy: "Settled truck allocations freeze like concrete—future double-bills blame the real culprit, never an already-paid invoice.",
    metricTag: "Illegal Closed-Ledger GAAP Mutations",
    engineTab: 2,
    engineTabLabel: "02 · Paid Ledger Lock",
    basePct: 100,
    invarPct: 0,
    baseBarLabel: "80 illegal paid-ledger rewrites",
    invarBarLabel: "0 rewrites · 100% attribution",
    lowerIsBetter: true,
    failureStory:
      "An unfrozen global OR-Tools solver catches total overbilling but steals Truck 2 receipts away from PAID Invoice A, blaming the wrong bill.",
    fixStory:
      "FrozenAllocation locks subtract settled PAID capacity before solving, trapping duplicate Invoice C ($4,656) with a formal CP-SAT IIS proof.",
  },
  {
    id: "sycophancy-fraud",
    headline: "Zero Fraud Rubber-Stamped by AI",
    beforeDisplay: "65.0%",
    afterDisplay: "0.0%",
    deltaPill: "Anti-Sycophancy",
    copy: "Hiding the expected math delta from the vision prompt stops confirmation bias cold on handwritten disputes.",
    metricTag: "Sycophantic Fraud Approval · Calibrated Sim",
    engineTab: 3,
    engineTabLabel: "03 · Blind Vision",
    basePct: 65.0,
    invarPct: 0.0,
    baseBarLabel: "65.0% fraud rubber-stamped",
    invarBarLabel: "0.0% fraud approved",
    lowerIsBetter: true,
    failureStory:
      "Asking a VLM 'Verify if this handwritten note says 38' leaks the vendor's claim, triggering confirmation bias on confusable strokes like 35 vs 38.",
    fixStory:
      "read_roi_blind(doc_id, roi_box) removes 38 from the function signature itself; Python intersects the blind top-K beam and gates high entropy.",
  },
  {
    id: "opaque-sku-physics",
    headline: "Opaque Part Codes Decoded by Physics",
    beforeDisplay: "32.6%",
    afterDisplay: "98.3%",
    deltaPill: "+65.8 pts",
    copy: "Even when suppliers invent #XJ-900 with hidden bulk carton discounts, price ratios and truck mass still crack the match.",
    metricTag: "SKU + UoM Exact-Match F1",
    engineTab: 1,
    engineTabLabel: "01 · Opaque SKUs",
    basePct: 32.56,
    invarPct: 98.33,
    baseBarLabel: "32.56% exact SKU + pack F1",
    invarBarLabel: "98.33% exact SKU + pack F1",
    failureStory:
      "Regex pack parsers pass explicit text like '(12/ctn)' but fail completely when vendor ERPs print opaque codes with implicit carton pricing.",
    fixStory:
      "The α_text gate mutes gibberish to 0% weight while K_pack price log-ratios and BoL shipping mass lock onto k* = 12 deterministically.",
  },
];

function computeTone(before: number, after: number, better: "higher" | "lower"): Tone {
  if (before === after) return "parity";
  return (better === "higher" ? after > before : after < before) ? "improved" : "safety_tradeoff";
}

function card(
  id: string,
  officialName: string,
  before: number,
  after: number,
  unit: Unit,
  better: "higher" | "lower",
  decoder: string,
  takeaway: string,
  labels: [string, string] = ["Steelmanned baseline", "InvarLedger"],
  override?: { tone: Tone; customBadge: string },
): MetricCardData {
  return {
    id,
    officialName,
    before,
    after,
    unit,
    better,
    tone: override?.tone ?? computeTone(before, after, better),
    customBadge: override?.customBadge,
    decoder,
    takeaway,
    beforeLabel: labels[0],
    afterLabel: labels[1],
  };
}

export function deterministicMetrics(r: BenchmarkResults): MetricCardData[] {
  const inv = r.deterministic_solver_benchmarks.invar_ledger;
  const base = r.deterministic_solver_benchmarks.baseline_steelmanned;
  return [
    card(
      "auto_precision",
      "Auto-Approve Precision",
      base.auto_approve_precision_pct,
      inv.auto_approve_precision_pct,
      "%",
      "higher",
      "Of the invoice lines paid with no human in the loop, how many were actually correct. Anything below 100% is a silent ledger error.",
      `Zero silent errors across ${inv.auto_approved_count} auto-approved lines.`,
    ),
    card(
      "new_sku_false_map",
      "Open-Set New-SKU False-Map Rate",
      base.new_sku_false_map_rate_pct,
      inv.new_sku_false_map_rate_pct,
      "%",
      "lower",
      "How often a brand-new product silently overwrites an old SKU in your ERP catalog.",
      "Hungarian escape-hatch columns reject every domain-adjacent look-alike.",
    ),
    card(
      "sku_f1",
      "SKU + UoM Exact-Match F1",
      base.opaque_sku_uom_f1,
      inv.opaque_sku_uom_f1,
      "%",
      "higher",
      "How often a line lands on the right product and the right pack size, even when the vendor prints a meaningless part code.",
      "Physical price and weight invariants decode what text cannot.",
    ),
    card(
      "double_bill_exact",
      "Exact Double-Bill Invoice Catch Rate",
      base.greedy_1to1_double_bill_catch_rate_pct,
      inv.double_bill_violator_attribution_pct,
      "%",
      "higher",
      "How often the duplicate invoice itself is caught. A stateless 1-to-1 matcher passes it whenever the quantity fits inside one truck.",
      "Cumulative residual capacity exposes the duplicate every time.",
      ["Greedy 1-to-1 matcher", "InvarLedger"],
    ),
    card(
      "violator_attribution",
      "Exact Violator Invoice Attribution",
      base.unfrozen_mcmf_violator_attribution_pct,
      inv.double_bill_violator_attribution_pct,
      "%",
      "higher",
      "When money is overbilled, does the system blame the right invoice? An unfrozen solver blames an invoice that was already paid.",
      "Frozen PAID capacity makes the true violator the only feasible culprit.",
      ["Unfrozen global MCMF", "InvarLedger"],
    ),
    card(
      "gaap_mutations",
      "Illegal Closed-Ledger GAAP Mutations",
      base.unfrozen_mcmf_illegal_gaap_mutations,
      inv.illegal_closed_ledger_mutations,
      "count",
      "lower",
      "How many times the solver quietly rewrote history for an invoice that was already paid and closed.",
      "Across 40 split-shipment scenarios, paid history is never touched.",
      ["Unfrozen global MCMF", "InvarLedger"],
    ),
    card(
      "hitl_rate",
      "HITL Review Rate (Known Lines)",
      base.hitl_abstention_rate_known_pct,
      inv.hitl_abstention_rate_known_pct,
      "%",
      "lower",
      "Escalates thin-evidence lines on purpose to guarantee 100% auto-approve precision.",
      "Ambiguous missing-modality cases go to humans instead of corrupting the ledger.",
      ["Steelmanned baseline", "InvarLedger"],
      { tone: "safety_tradeoff", customBadge: "Intentional safety trade-off" },
    ),
    card(
      "suite_g",
      "Suite G Safe Abstention Rate",
      base.suite_g_safe_abstention_rate_pct,
      inv.suite_g_safe_abstention_rate_pct,
      "%",
      "higher",
      "On 20 adversarial invoices with a 14–28% price jump and no weight data, how often the system refuses to auto-approve.",
      `${inv.suite_g_unsafe_auto_approvals} unsafe auto-approvals. Neither system auto-approves mystery spikes.`,
    ),
    card(
      "latency_p95",
      "Symbolic & Solver Latency (p95)",
      base.symbolic_solver_p95_latency_ms,
      inv.symbolic_solver_p95_latency_ms,
      "ms",
      "lower",
      "Deterministic CPU solver time per scenario (excluding OCR/VLM network calls). Real constraint solving stays well under a 25 ms SLA.",
      "4.60 ms p95 across OR-Tools MCMF, CP-SAT IIS, and SciPy Hungarian.",
      ["Steelmanned baseline", "InvarLedger"],
      { tone: "neutral_cpu", customBadge: "Sub-5ms deterministic CPU" },
    ),
  ];
}

export function visionMetrics(r: BenchmarkResults): MetricCardData[] {
  const v = r.layer3_anti_sycophancy_simulation;
  return [
    card(
      "fraud_approval",
      "Sycophantic Fraud Approval Rate",
      v.baseline_primed_vlm_sim.sycophantic_fraud_approval_rate_pct,
      v.invar_blind_beam.sycophantic_fraud_approval_rate_pct,
      "%",
      "lower",
      "How often the verifier rubber-stamps a vendor's wrong number because the prompt told it what to expect.",
      "The blind interface has no channel through which a wrong number can leak.",
      ["Primed VLM (calibrated sim)", "InvarLedger blind beam"],
    ),
    card(
      "messy_heal",
      "Messy-Ink Self-Heal Rate",
      v.baseline_primed_vlm_sim.messy_ink_self_heal_rate_pct,
      v.invar_blind_beam.messy_ink_self_heal_rate_pct,
      "%",
      "higher",
      "How often a smudged but legitimate handwritten count is confirmed automatically, without a human.",
      `An unprimed VLM at a 0.65 confidence bar only heals ${v.baseline_unprimed_threshold_065.messy_ink_self_heal_rate_pct}% of them.`,
      ["Primed VLM (calibrated sim)", "InvarLedger blind beam"],
    ),
  ];
}

export const HONEST_ENGINEERING = {
  title: "Honest Engineering: The 50 × 0.96 = 48.00 Limit",
  scenarios: ["SUITE-C-014", "SUITE-C-029"],
  confidence: 0.7519,
  plain:
    "A pallet of 50 units with an exact 4% discount costs the same penny as a pack of 48 at list price. With no purchase-order context and no weight on the bill of lading, price alone cannot tell them apart. That is mathematically unsolvable, not a bug.",
  safeguard:
    "Because fewer than two independent physical invariants were available, InvarLedger applies a missing-modality confidence haircut (×0.85). Confidence drops to 0.7519, well under the 0.88 auto-approve bar, so both lines go to human review instead of being silently approved.",
} as const;
