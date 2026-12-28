/**
 * Typed client for the FastAPI engine with an automatic, zero-latency client-side fallback.
 * Every call resolves — if the backend is offline or slow, the deterministic TypeScript mirror answers.
 */
import {
  benchmarkFallback,
  healthFallback,
  layer2Fallback,
  layer3Fallback,
  simulateCustomLine,
  simulateLayer1,
} from "@/lib/fallback";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const TIMEOUT_MS = 8000;

export type EngineSource = "api" | "client";

export interface Health {
  status: string;
  version: string;
  solvers_ready: boolean;
  solver_stack: string;
  hf_token_configured: boolean;
}

export interface CustomLineInput {
  raw_description: string;
  unit_price_dollars: number;
  net_weight_kg: number | null;
  uom: "CTN" | "EA";
}

export interface CustomCandidateBar {
  sku_id: string;
  name: string;
  unit_weight_kg: number;
  cost: number;
  score: number;
  scale_k: number;
  hard_feasible: boolean;
  is_winner: boolean;
}

export interface CustomLineResult {
  raw_description: string;
  unit_price_dollars: number;
  net_weight_kg: number | null;
  uom: "CTN" | "EA";
  alpha_text: number;
  text_weight_pct: number;
  text_muted: boolean;
  action: string;
  status: "SAFE" | "ALERT" | "REVIEW" | "MATCHED";
  badge: string;
  matched_sku_id: string | null;
  matched_sku_name: string | null;
  scale_k: number | null;
  confidence: number;
  escape_cost: number;
  escape_wins: boolean;
  haircut: boolean;
  k_pack_chart: { k: number; residual: number; is_best: boolean }[];
  candidates: CustomCandidateBar[];
  rationale: string;
}

export interface Layer1Params {
  is_opaque: boolean;
  discount_pct: number;
  tare_noise_kg: number;
  tau: number;
  custom_line?: CustomLineInput;
}

export interface Layer1Row {
  line_id: string;
  label: string;
  raw_description: string;
  action: string;
  matched_sku_id: string | null;
  scale_k: number | null;
  confidence: number;
  alpha_text: number;
  expected_new_sku: boolean;
  is_catalog_corruption: boolean;
  status: "SAFE" | "ALERT" | "REVIEW" | "MATCHED";
  badge: string;
  best_candidate_sku: string | null;
  best_candidate_score: number | null;
  best_candidate_cost: number | null;
  escape_cost: number;
  rationale: string;
}

export interface Layer1Result {
  params: Layer1Params;
  tau: number;
  escape_cost: number;
  rows: Layer1Row[];
  alpha_text: number;
  text_weight_pct: number;
  text_muted: boolean;
  k_pack_chart: { k: number; residual: number; is_best: boolean }[];
  k_tolerance: number;
  k_star: number;
  modality_breakdown: { modality: string; weight: number; score: number }[];
  cost_matrix: {
    rows: string[];
    cols: string[];
    values: number[][];
    assignment: number[];
    n_candidates: number;
    penalized: boolean[][];
    evidence: (number | null)[][];
  };
  custom_result?: CustomLineResult;
}

export interface FlowNode {
  id: string;
  label: string;
  kind: string;
}
export interface FlowLink {
  source: string;
  target: string;
  value: number;
  kind: "supply" | "damaged" | "frozen" | "flow" | "unbacked";
}
export interface DisputeProof {
  invoice_id: string;
  po_id: string;
  canonical_sku_id: string;
  overbilled_qty: number;
  overbilled_amount_cents: number;
  iis_conflicting_atoms: string[];
  settled_allocations_cited: {
    receipt_atom_id: string;
    invoice_atom_id: string;
    allocated_qty: number;
    locked_at_day: number;
  }[];
  remaining_receipt_capacity: number;
  human_summary: string;
}
export interface Layer2Result {
  lock_paid_ledger: boolean;
  engine: string;
  nodes: FlowNode[];
  links: FlowLink[];
  gaap_violations: number;
  violator_invoice: string;
  attribution_correct: boolean;
  unbacked_invoice_deltas: Record<string, number>;
  unbacked_amount_cents: number | null;
  shared_fee_allocations: Record<string, Record<string, number>>;
  damaged_rma_units: Record<string, number>;
  dispute_proof: DisputeProof | null;
  solve_time_ms: number;
}

export type Layer3Mode = "instant" | "hf_open" | "byok";
export type Layer3Provider = "groq" | "gemini" | "openai" | "hf";
export type CaseId = "case_a" | "case_b" | "case_c";

export interface BeamEntry {
  raw_text: string;
  numeric_value: number | null;
  probability: number;
}
export interface Layer3Result {
  mode: Layer3Mode;
  case_id: CaseId;
  doc_id: string;
  case_label: string;
  case_story: string;
  crop_url: string;
  claimed_qty: number;
  true_qty: number | null;
  roi_box: string;
  blind_interface: string;
  blind_interface_leaks_hypothesis: boolean;
  is_simulated: boolean;
  live_status: "ok" | "requires_key_or_rate_limited" | "provider_error";
  status_message: string;
  provider: string;
  model: string;
  latency_ms: number;
  fallback_mode?: string;
  primed: {
    prompt: string;
    raw_output: string | null;
    parsed_value: number | null;
    approved_claim: boolean;
    verdict: string;
    resolved_value: number | null;
  };
  blind: {
    prompt: string;
    samples: string[];
    verdict: string;
    resolved_value: number | null;
    joint_posterior: number;
    solver_hypotheses: number[];
    beam: BeamEntry[];
    normalized_entropy: number;
    rationale: string;
  };
  final_verdict: string;
}

export interface BenchmarkResults {
  total_scenarios: number;
  seed: number;
  suite_breakdown: Record<string, number>;
  deterministic_solver_benchmarks: {
    invar_ledger: Record<string, number>;
    baseline_steelmanned: Record<string, number>;
  };
  layer3_anti_sycophancy_simulation: {
    evaluation_type: string;
    live_vlm_script: string;
    invar_blind_beam: Record<string, number>;
    baseline_unprimed_threshold_065: Record<string, number>;
    baseline_primed_vlm_sim: Record<string, number>;
  };
  invar_failure_cases: {
    scenario_id: string;
    suite: string;
    line_id: string;
    action: string;
    expected: [string, number];
    predicted: [string, number];
    confidence: number;
    rationale: string;
  }[];
}

export interface Tagged<T> {
  data: T;
  source: EngineSource;
  ms: number;
}

async function request<T>(
  path: string,
  init: RequestInit | undefined,
  fallback: () => T,
  timeoutMs = TIMEOUT_MS,
): Promise<Tagged<T>> {
  const t0 = performance.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}${path}`, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as T;
    return { data, source: "api", ms: performance.now() - t0 };
  } catch {
    const t1 = performance.now();
    return { data: fallback(), source: "client", ms: performance.now() - t1 };
  } finally {
    clearTimeout(timer);
  }
}

const post = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
});

export const getHealth = () => request<Health>("/api/health", undefined, healthFallback, 8000);

export const runLayer1 = async (p: Layer1Params): Promise<Tagged<Layer1Result>> => {
  const out = await request<Layer1Result>("/api/layer1/simulate", post(p), () => simulateLayer1(p));
  if (p.custom_line && !out.data.custom_result) {
    out.data = { ...out.data, custom_result: simulateCustomLine(p.custom_line, p.tau) };
  }
  return out;
};

export const runLayer2 = (lock: boolean) =>
  request<Layer2Result>("/api/layer2/flow", post({ lock_paid_ledger: lock }), () => layer2Fallback(lock));

export const getBenchmark = () => request<BenchmarkResults>("/api/benchmark", undefined, benchmarkFallback);

export const rerunBenchmark = () =>
  request<BenchmarkResults>(
    "/api/benchmark/run",
    { method: "POST" },
    benchmarkFallback,
    90000,
  );

export interface Layer3Options {
  mode: Layer3Mode;
  caseId: CaseId;
  provider?: Layer3Provider;
  model?: string;
  providerKey?: string;
}

/** Layer 3. Instant mode is always local-capable; live modes never silently pretend to be live. */
export async function runLayer3(opts: Layer3Options): Promise<Tagged<Layer3Result>> {
  const { mode, caseId, provider = "hf", model, providerKey } = opts;
  if (mode === "instant") {
    return request<Layer3Result>(
      "/api/layer3/verify",
      post({ mode, case_id: caseId }),
      () => layer3Fallback(caseId),
    );
  }
  const headers: Record<string, string> = {};
  if (providerKey) headers["X-Provider-Key"] = providerKey;
  const path = mode === "hf_open" ? "/api/layer3/verify-live" : "/api/layer3/verify";
  return request<Layer3Result>(
    path,
    post({ mode, case_id: caseId, provider, model: model || null }, headers),
    () => {
      const base = layer3Fallback(caseId);
      return {
        ...base,
        mode,
        live_status: "provider_error",
        fallback_mode: "instant",
        status_message:
          "The InvarLedger API is offline or waking up from free-tier idle sleep (~30s). Wait a few seconds and click Run again — showing calibrated replay meanwhile.",
      };
    },
    45000,
  );
}
