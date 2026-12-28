/**
 * Deterministic client-side mirror of the Python engine.
 *
 * - Layer 1 is a line-by-line port of `MultiInvariantSKUResolver.evaluate_candidate` + the open-set
 *   M x (N + M) Hungarian assignment. Text / PO-context cosine similarities are pre-computed constants
 *   (the TF-IDF embedder is deterministic), everything price / weight / temporal / fusion is live.
 * - Layers 2 and 3 replay snapshots exported from the real Python engine (`python -m api.export_snapshots`).
 * - Benchmarks embed `benchmarks/results.json` verbatim.
 */
import type {
  BenchmarkResults,
  CaseId,
  CustomCandidateBar,
  CustomLineInput,
  CustomLineResult,
  Health,
  Layer1Params,
  Layer1Result,
  Layer1Row,
  Layer2Result,
  Layer3Result,
} from "@/lib/api";
import flagshipSnapshot from "@/lib/data/flagship.json";
import layer2Snapshot from "@/lib/data/layer2.json";
import layer3Snapshot from "@/lib/data/layer3.json";
import results from "@/lib/data/results.json";

export const FLAGSHIP_LATENCY_MS: number = flagshipSnapshot.total_latency_ms;

export function healthFallback(): Health {
  return {
    status: "client",
    version: "0.1.0",
    solvers_ready: true,
    solver_stack: "Client-side deterministic mirror",
    hf_token_configured: false,
  };
}

export const benchmarkFallback = (): BenchmarkResults => results as unknown as BenchmarkResults;
export const layer2Fallback = (lock: boolean): Layer2Result =>
  (lock ? layer2Snapshot.on : layer2Snapshot.off) as unknown as Layer2Result;
export const layer3Fallback = (caseId: CaseId): Layer3Result =>
  layer3Snapshot[caseId] as unknown as Layer3Result;

// ---------------------------------------------------------------------------------------------
// Layer 1
// ---------------------------------------------------------------------------------------------
const K_PACK = [1, 2, 4, 5, 6, 8, 10, 12, 16, 20, 24, 25, 36, 48, 50, 100, 144];
const K_PRIOR: Record<number, number> = {
  1: 1.0, 2: 0.86, 4: 0.85, 5: 0.86, 6: 1.0, 8: 0.85, 10: 1.0, 12: 1.0, 16: 0.82,
  20: 0.86, 24: 1.0, 25: 0.84, 36: 0.84, 48: 0.84, 50: 1.0, 100: 1.0, 144: 0.84,
};
const BULK_TOLERANCE = 0.095;
const BASE_PRICE = 4000;

const CATALOG = [
  { id: "SKU-VALVE-2SS", name: "2-inch SS Flow Valve", weight: 2.5, lastOrdered: 2 },
  { id: "SKU-VALVE-DECOY-1", name: "1-inch Brass Needle Valve", weight: 0.9, lastOrdered: 80 },
  { id: "SKU-VALVE-DECOY-2", name: "3-inch Cast Iron Check Valve", weight: 6.2, lastOrdered: 60 },
  { id: "SKU-VALVE-DECOY-3", name: "Pneumatic Solenoid Relief Valve", weight: 1.4, lastOrdered: 45 },
  { id: "SKU-VALVE-DECOY-4", name: "High Pressure Flange Ball Valve", weight: 4.4, lastOrdered: 75 },
] as const;

const DOMAIN_NOUNS = new Set([
  "valve", "flange", "gasket", "steel", "stainless", "ss", "pump", "bolt", "pipe", "inch", "mm", "tape",
  "motor", "sensor", "bearing", "seal", "hose", "clamp", "bronze", "brass", "copper", "iron", "carbon",
  "ptfe", "viton", "teflon", "hydraulic", "pneumatic", "actuator", "solenoid", "gauge", "coupler", "fitting",
  "adapter", "union", "washer", "nut", "fastener", "transducer", "diaphragm", "elbow", "tee", "reducer",
  "bushing", "coupling", "strainer", "regulator", "manifold", "cylinder", "filter", "cartridge", "impeller",
  "shaft", "housing", "assembly", "schedule", "pressure", "flow", "ball", "check", "butterfly",
]);
const GENERIC_CODE_PREFIXES = new Set([
  "part", "pn", "p/n", "item", "sku", "ref", "code", "no", "id", "lot", "cat", "mat", "mfg",
]);

function computeOpaqueTextGate(rawDescription: string): number {
  const text = rawDescription.trim();
  if (!text) return 0.0;
  const rawTokens = text.split(/\s+/);
  let codeLikeCount = 0;
  let domainWordCount = 0;
  let meaningfulAlphaChars = 0;
  for (const tok of rawTokens) {
    const clean = tok.toLowerCase().replace(/^[.,;:()[\]{}"']+|[.,;:()[\]{}"']+$/g, "");
    if (!clean) continue;
    const subWords = clean.split(/[^a-zA-Z]+/).filter(Boolean);
    const hasDomain = subWords.some((w) => DOMAIN_NOUNS.has(w));
    if (hasDomain) domainWordCount += subWords.filter((w) => DOMAIN_NOUNS.has(w)).length;
    const hasDigit = /\d/.test(clean);
    const hasSym = /[#/_-]/.test(clean);
    if (GENERIC_CODE_PREFIXES.has(clean)) {
      codeLikeCount += 1;
    } else if ((hasDigit || hasSym) && !hasDomain) {
      codeLikeCount += 1;
    } else {
      const alphaOnly = clean.replace(/[^a-zA-Z]/g, "");
      if (alphaOnly.length >= 3) meaningfulAlphaChars += alphaOnly.length;
    }
  }
  const codeRatio = codeLikeCount / Math.max(1, rawTokens.length);
  if (domainWordCount === 0 && (codeRatio >= 0.5 || meaningfulAlphaChars <= 5)) {
    return round(Math.max(0.01, 0.04 * (1 - codeRatio)), 4);
  }
  const domainScore = Math.min(1, domainWordCount / 2.5);
  const alphaLenScore = Math.min(1, meaningfulAlphaChars / 18);
  const nonCodeScore = 1 - 0.85 * codeRatio;
  return round(clip01((0.55 * domainScore + 0.3 * alphaLenScore + 0.15 * nonCodeScore) * nonCodeScore), 4);
}

function tokenCosineSim(a: string, b: string): number {
  const toks = (s: string) =>
    s
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2);
  const A = toks(a);
  const B = toks(b);
  if (!A.length || !B.length) return 0;
  const setA = new Set(A);
  const setB = new Set(B);
  let inter = 0;
  setA.forEach((t) => {
    if (setB.has(t)) inter += 1;
  });
  return inter / Math.sqrt(setA.size * setB.size);
}

export function simulateCustomLine(input: CustomLineInput, tau: number): CustomLineResult {
  const desc = input.raw_description.trim() || "Part #CUSTOM-01";
  const priceCents = Math.max(1, Math.round((Number.isFinite(input.unit_price_dollars) ? input.unit_price_dollars : 40) * 100));
  const netKg = input.net_weight_kg !== null && Number.isFinite(input.net_weight_kg) && input.net_weight_kg > 0
    ? input.net_weight_kg
    : null;
  const alpha = computeOpaqueTextGate(desc);
  const line: LabLine = {
    id: "CUSTOM",
    label: `CUSTOM: ${desc}`,
    desc,
    ctn: input.uom === "CTN",
    qty: 1,
    price: priceCents,
    gross: netKg,
    tare: 0,
    alpha,
    sText: CATALOG.map((c) => round(tokenCosineSim(desc, c.name), 4)),
    sCtx: null,
    expectedNew: false,
  };
  const evals = CATALOG.map((_, j) => evaluate(line, j));
  const escapeCost = round(1 - tau, 4);

  const candidates: CustomCandidateBar[] = CATALOG.map((sku, j) => {
    const ev = evals[j];
    const cost = round(1 - ev.total + (ev.feasible ? 0 : 0.5), 4);
    return {
      sku_id: sku.id,
      name: sku.name,
      unit_weight_kg: sku.weight,
      cost,
      score: round(ev.total, 4),
      scale_k: ev.kStar,
      hard_feasible: ev.feasible,
      is_winner: false,
    };
  });

  let bestIdx = 0;
  for (let i = 1; i < candidates.length; i++) {
    if (candidates[i].cost < candidates[bestIdx].cost) bestIdx = i;
  }
  const escapeWins = candidates[bestIdx].cost >= escapeCost;
  if (!escapeWins) candidates[bestIdx].is_winner = true;

  const bestEv = evals[bestIdx];
  const bestCand = candidates[bestIdx];
  const textW = bestEv.weights.text ?? 0;

  let action: string;
  let status: CustomLineResult["status"];
  let badge: string;
  if (escapeWins) {
    action = "CREATE_NEW_SKU";
    status = "SAFE";
    badge = "SAFE: CREATE_NEW_SKU (Escape Hatch Won)";
  } else if (bestEv.haircut || bestCand.score < 0.88) {
    action = "MATCHED_NEEDS_REVIEW";
    status = "REVIEW";
    badge = `REVIEW: ${bestCand.sku_id} (k=${bestCand.scale_k})`;
  } else {
    action = "AUTO_MATCHED";
    status = "MATCHED";
    badge = `AUTO_MATCHED: ${bestCand.sku_id} (k=${bestCand.scale_k})`;
  }

  return {
    raw_description: desc,
    unit_price_dollars: round(priceCents / 100, 2),
    net_weight_kg: netKg,
    uom: input.uom,
    alpha_text: alpha,
    text_weight_pct: round(textW * 100, 1),
    text_muted: textW === 0,
    action,
    status,
    badge,
    matched_sku_id: escapeWins ? null : bestCand.sku_id,
    matched_sku_name: escapeWins ? null : bestCand.name,
    scale_k: escapeWins ? null : bestCand.scale_k,
    confidence: escapeWins ? round(tau, 4) : bestCand.score,
    escape_cost: escapeCost,
    escape_wins: escapeWins,
    haircut: bestEv.haircut,
    k_pack_chart: Object.keys(bestEv.kRes)
      .map(Number)
      .sort((a, b) => a - b)
      .map((k) => ({ k, residual: round(bestEv.kRes[k], 4), is_best: k === bestEv.kStar })),
    candidates,
    rationale: escapeWins
      ? `Best SKU cost (${bestCand.cost.toFixed(2)}) ≥ escape hatch (1 − τ = ${escapeCost.toFixed(2)}) → routed safely to CREATE_NEW_SKU.`
      : `${bestCand.sku_id} (${bestCand.name}) won at cost ${bestCand.cost.toFixed(2)} vs escape ${escapeCost.toFixed(2)} with k*=${bestCand.scale_k}${bestEv.haircut ? " (×0.85 missing-modality haircut applied)" : ""}.`,
  };
}

interface LabLine {
  id: string;
  label: string;
  desc: string;
  ctn: boolean;
  qty: number;
  price: number;
  gross: number | null;
  tare: number;
  alpha: number;
  sText: number[];
  sCtx: number[] | null;
  expectedNew: boolean;
}

const OPAQUE = {
  alpha: 0.01,
  sText: [0, 0, 0, 0, 0],
  sCtx: [1.0, 0.13214303, 0.19946916, 0.18291852, 0.21624653],
};
const DESCRIPTIVE = {
  alpha: 1.0,
  sText: [0.94789397, 0.15114681, 0.16316963, 0.0676497, 0.08076112],
  sCtx: OPAQUE.sCtx,
};

function labLines(p: Layer1Params): LabLine[] {
  const l1 = p.is_opaque ? OPAQUE : DESCRIPTIVE;
  const desc1 = p.is_opaque ? "Part #XJ-900" : "2-inch SS Flow Valve Carton";
  return [
    {
      id: "LAB-L1",
      label: `LAB-L1: ${desc1}`,
      desc: desc1,
      ctn: true,
      qty: 20,
      price: Math.round(BASE_PRICE * 12 * (1 + p.discount_pct / 100)),
      gross: Math.max(1.0, 2.5 * 12 + 1.5 + p.tare_noise_kg),
      tare: 1.5,
      ...l1,
      expectedNew: false,
    },
    {
      id: "LAB-L2",
      label: "LAB-L2: #XJ-999 Bronze Pump",
      desc: "#XJ-999 Bronze Pump",
      ctn: false,
      qty: 2,
      price: 29500,
      gross: 18.5,
      tare: 0.5,
      alpha: 0.5118,
      sText: [0.0, 0.01094969, 0.0113994, 0.0, 0.0],
      sCtx: null,
      expectedNew: true,
    },
    {
      id: "LAB-L3",
      label: "LAB-L3: 3-inch Bronze Valve Variant",
      desc: "3-inch Bronze Valve Variant",
      ctn: false,
      qty: 5,
      price: 4345,
      gross: null,
      tare: 0.0,
      alpha: 1.0,
      sText: [0.19605169, 0.15975291, 0.38009322, 0.08034865, 0.08490676],
      sCtx: [0.16457437, 0.13744552, 0.79631001, 0.19025846, 0.22492383],
      expectedNew: true,
    },
  ];
}

interface Evaluation {
  total: number;
  feasible: boolean;
  haircut: boolean;
  kStar: number;
  kRes: Record<number, number>;
  weights: Record<string, number>;
  scores: Record<string, number>;
}

const clip01 = (x: number) => Math.min(1, Math.max(0, x));
const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

function evaluate(line: LabLine, skuIdx: number): Evaluation {
  const sku = CATALOG[skuIdx];
  const ks = line.ctn ? K_PACK.filter((k) => k > 1) : [1];
  const kRes: Record<number, number> = {};
  for (const k of ks) kRes[k] = Math.abs(Math.log(Math.max(1e-9, line.price / (k * BASE_PRICE))));

  const weightPresent = line.gross !== null;
  const wNet = weightPresent ? Math.max(0.01, (line.gross as number) - line.tare) : 0;
  const prior = (k: number) => K_PRIOR[k] ?? 0.84;
  const jointLoss = (k: number) => {
    const epsP = kRes[k];
    const pp = -0.1 * Math.log(Math.max(1e-6, prior(k)));
    if (weightPresent && epsP <= 0.12) {
      const ewUnit = Math.abs(Math.log(wNet / (k * sku.weight)));
      const ewTot = Math.abs(Math.log(wNet / (Math.max(1, line.qty) * k * sku.weight)));
      return 0.45 * epsP + 0.55 * Math.min(ewUnit, ewTot) + pp;
    }
    return epsP + pp;
  };
  let kStar = ks[0];
  let best = Infinity;
  for (const k of ks) {
    const l = jointLoss(k);
    if (l < best) {
      best = l;
      kStar = k;
    }
  }
  const epsPrice = kRes[kStar];
  let sPrice = 0;
  let priceFeasible = false;
  if (epsPrice <= 0.12) {
    sPrice = Math.exp(-10 * epsPrice) * prior(kStar);
    priceFeasible = true;
  }

  let sWeight = 0;
  let weightFeasible = true;
  if (weightPresent) {
    const eu = Math.abs(Math.log(wNet / (kStar * sku.weight)));
    const et = Math.abs(Math.log(wNet / (Math.max(1, line.qty) * kStar * sku.weight)));
    const ew = Math.min(eu, et);
    if (ew > 0.15) {
      sWeight = 0.15 * Math.exp(-8 * ew);
      if (ew > 0.22) {
        weightFeasible = false;
        sWeight = 0;
      }
    } else {
      sWeight = Math.exp(-8 * ew);
    }
  }

  const delta = 12 - sku.lastOrdered;
  let sTemp: number;
  if (delta > 0 && delta <= 45) sTemp = 1 - 0.12 * (Math.abs(delta - 15) / 30);
  else if (delta > 45) sTemp = Math.max(0.4, Math.exp(-(delta - 45) / 60));
  else sTemp = 0.45;

  const sText = line.sText[skuIdx];
  const raw: Record<string, number> = {};
  const scores: Record<string, number> = {};
  if (line.alpha >= 0.1) {
    raw.text = line.alpha * 0.3;
    scores.text = sText;
  }
  if (line.sCtx) {
    raw.po_context = 0.25;
    scores.po_context = line.sCtx[skuIdx];
  }
  raw.price_ratio = 0.25;
  scores.price_ratio = sPrice;
  if (weightPresent) {
    raw.bol_weight = 0.25;
    scores.bol_weight = sWeight;
  }
  raw.temporal = 0.1;
  scores.temporal = sTemp;

  const sum = Object.values(raw).reduce((a, b) => a + b, 0);
  const weights: Record<string, number> = {};
  let fused = 0;
  for (const m of Object.keys(raw)) {
    weights[m] = raw[m] / sum;
    fused += weights[m] * scores[m];
  }
  const strong = ["po_context", "price_ratio", "bol_weight"].filter((m) => m in raw).length;
  const haircut = strong < 2;
  if (haircut) fused *= 0.85;
  let feasible = priceFeasible && weightFeasible;
  if (!priceFeasible || !weightFeasible) fused *= 0.3;
  if (line.alpha >= 0.65 && sText < 0.15) {
    fused *= 0.45;
    feasible = false;
  }
  return { total: clip01(fused), feasible, haircut, kStar, kRes, weights, scores };
}

/** Exact minimum-cost assignment of M rows to distinct columns (M = 3, so brute force is exact). */
function assign(cost: number[][]): number[] {
  const m = cost.length;
  const n = cost[0].length;
  let bestCost = Infinity;
  let bestPick: number[] = [];
  const pick: number[] = [];
  const used = new Array<boolean>(n).fill(false);
  const rec = (row: number, acc: number) => {
    if (acc >= bestCost) return;
    if (row === m) {
      bestCost = acc;
      bestPick = [...pick];
      return;
    }
    for (let c = 0; c < n; c++) {
      if (used[c]) continue;
      used[c] = true;
      pick.push(c);
      rec(row + 1, acc + cost[row][c]);
      pick.pop();
      used[c] = false;
    }
  };
  rec(0, 0);
  return bestPick;
}

export function simulateLayer1(p: Layer1Params): Layer1Result {
  const lines = labLines(p);
  const nC = CATALOG.length;
  const m = lines.length;
  const evals = lines.map((ln) => CATALOG.map((_, j) => evaluate(ln, j)));
  const dummy = 1 - p.tau;
  const cost: number[][] = lines.map((_, i) => {
    const row: number[] = [];
    for (let j = 0; j < nC; j++) row.push(1 - evals[i][j].total + (evals[i][j].feasible ? 0 : 0.5));
    for (let d = 0; d < m; d++) row.push(d === i ? dummy : dummy + 1e-4);
    return row;
  });
  const assignment = assign(cost);

  const rows: Layer1Row[] = lines.map((ln, i) => {
    const col = assignment[i];
    const newSku = col >= nC;
    const ev = newSku ? null : evals[i][col];
    const bestIdx = evals[i].reduce((b, e, j) => (e.total > evals[i][b].total ? j : b), 0);
    const best = evals[i][bestIdx];
    const conf = newSku ? round(1 - cost[i][col], 4) : round(ev!.total, 4);
    const action = newSku
      ? "CREATE_NEW_SKU"
      : ev!.haircut || conf < 0.88
        ? "MATCHED_NEEDS_REVIEW"
        : "AUTO_MATCHED";
    const matched = newSku ? null : CATALOG[col].id;
    const corruption = ln.expectedNew && action !== "CREATE_NEW_SKU";
    let status: Layer1Row["status"];
    let badge: string;
    if (corruption) {
      status = "ALERT";
      badge = `ALERT: CATALOG CORRUPTION (FALSELY MAPPED → ${matched})`;
    } else if (action === "CREATE_NEW_SKU") {
      status = "SAFE";
      badge = "SAFE: CREATE_NEW_SKU";
    } else if (action === "MATCHED_NEEDS_REVIEW") {
      status = "REVIEW";
      badge = `REVIEW: MATCHED → ${matched}`;
    } else {
      status = "MATCHED";
      badge = `MATCHED: ${matched} (k=${ev!.kStar})`;
    }
    return {
      line_id: ln.id,
      label: ln.label,
      raw_description: ln.desc,
      action,
      matched_sku_id: matched,
      scale_k: newSku ? null : ev!.kStar,
      confidence: conf,
      alpha_text: ln.alpha,
      expected_new_sku: ln.expectedNew,
      is_catalog_corruption: corruption,
      status,
      badge,
      best_candidate_sku: CATALOG[bestIdx].id,
      best_candidate_score: round(best.total, 4),
      best_candidate_cost: round(1 - best.total, 4),
      escape_cost: round(dummy, 4),
      rationale: newSku
        ? `Open-set rejection into dedicated NEW_SKU dummy column (best candidate score < tau=${p.tau.toFixed(2)})`
        : `sku=${matched}, k*=${ev!.kStar}, score=${conf.toFixed(4)}`,
    };
  });

  const target = evals[0][0];
  const textW = target.weights.text ?? 0;
  return {
    params: p,
    tau: p.tau,
    escape_cost: round(dummy, 4),
    rows,
    alpha_text: lines[0].alpha,
    text_weight_pct: round(textW * 100, 1),
    text_muted: textW === 0,
    k_pack_chart: Object.keys(target.kRes)
      .map(Number)
      .sort((a, b) => a - b)
      .map((k) => ({ k, residual: round(target.kRes[k], 4), is_best: k === target.kStar })),
    k_tolerance: BULK_TOLERANCE,
    k_star: target.kStar,
    modality_breakdown: Object.keys(target.weights).map((mod) => ({
      modality: mod,
      weight: round(target.weights[mod], 4),
      score: round(target.scores[mod], 4),
    })),
    cost_matrix: {
      rows: rows.map((r) => r.label),
      cols: [...CATALOG.map((c) => c.id), ...lines.map((_, i) => `NEW_SKU_${i + 1}`)],
      values: cost.map((r) => r.map((v) => round(v, 4))),
      assignment,
      n_candidates: nC,
      penalized: evals.map((row) => [...row.map((e) => !e.feasible), ...lines.map(() => false)]),
      evidence: evals.map((row) => [...row.map((e) => round(e.total, 4)), ...lines.map(() => null)]),
    },
    custom_result: p.custom_line ? simulateCustomLine(p.custom_line, p.tau) : undefined,
  };
}
