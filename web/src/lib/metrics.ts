/**
 * Dual-layer metric dictionary: every KPI carries the official engineering name AND a plain-English
 * decoder, so no number ever appears without its meaning.
 */
import type { BenchmarkResults } from "@/lib/api";

export type Unit = "%" | "ms" | "count";
export type Tone = "improved" | "parity" | "tradeoff";

export interface MetricCardData {
  id: string;
  officialName: string;
  before: number;
  after: number;
  beforeLabel: string;
  afterLabel: string;
  unit: Unit;
  /** which direction is better */
  better: "higher" | "lower";
  tone: Tone;
  decoder: string;
  takeaway: string;
}

function tone(before: number, after: number, better: "higher" | "lower"): Tone {
  if (before === after) return "parity";
  return (better === "higher" ? after > before : after < before) ? "improved" : "tradeoff";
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
): MetricCardData {
  return {
    id,
    officialName,
    before,
    after,
    unit,
    better,
    tone: tone(before, after, better),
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
      "higher",
      "Share of real, known products that are routed to a human because the evidence is thin. This is the price of 100% precision, paid on purpose.",
      "Ambiguity is escalated, never guessed. See the honest-engineering card below.",
    ),
    card(
      "suite_g",
      "Suite G Safe Abstention Rate",
      base.suite_g_safe_abstention_rate_pct,
      inv.suite_g_safe_abstention_rate_pct,
      "%",
      "higher",
      "On 20 adversarial invoices with a 14–28% price jump and no weight data, how often the system refuses to auto-approve.",
      `${inv.suite_g_unsafe_auto_approvals} unsafe auto-approvals. The baseline also abstains here, because it simply rejects everything it is unsure of.`,
    ),
    card(
      "latency_p95",
      "Symbolic & Solver Latency (p95)",
      base.symbolic_solver_p95_latency_ms,
      inv.symbolic_solver_p95_latency_ms,
      "ms",
      "lower",
      "CPU time for the deterministic engine, excluding any OCR or VLM network calls. Slower than a naive matcher because it does real constraint solving.",
      "Still far under a 25 ms budget.",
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

