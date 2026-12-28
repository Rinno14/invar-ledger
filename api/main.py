"""InvarLedger FastAPI service: a thin, honest HTTP layer over the verified Python engine."""

from __future__ import annotations

import gc
import json
import os
import sys
import threading
from pathlib import Path
from typing import Any

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
os.environ.setdefault("MKL_NUM_THREADS", "1")
os.environ.setdefault("NUMEXPR_NUM_THREADS", "1")

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from ortools.sat.python import cp_model
from pydantic import BaseModel, Field
from scipy.optimize import linear_sum_assignment

# Keep CP-SAT single-threaded inside the API server so 512MB cloud containers on multi-core hosts
# never spawn 32-64 C++ search portfolio threads and OOM during /api/benchmark/run.
if not getattr(cp_model.CpSolver.__init__, "_invar_single_worker", False):
    _orig_cp_init = cp_model.CpSolver.__init__

    def _single_worker_cp_init(self: Any, *args: Any, **kwargs: Any) -> None:
        _orig_cp_init(self, *args, **kwargs)
        self.parameters.num_search_workers = 1

    _single_worker_cp_init._invar_single_worker = True  # type: ignore[attr-defined]
    cp_model.CpSolver.__init__ = _single_worker_cp_init  # type: ignore[method-assign]

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from api.vlm_providers import CASES, run_layer3_verification  # noqa: E402
from invar_ledger.pipeline import build_flagship_catalog, run_flagship_scenario  # noqa: E402
from invar_ledger.schemas import InvoiceLineInput, SKUAction, UoM  # noqa: E402
from invar_ledger.sku_resolver import (  # noqa: E402
    MultiInvariantSKUResolver,
    compute_opaque_text_gate,
)

VERSION = "0.1.0"
RESULTS_PATH = ROOT_DIR / "benchmarks" / "results.json"
BULK_TOLERANCE = 0.095  # ~9% bulk discount / inflation band in log-ratio space

app = FastAPI(title="InvarLedger Neuro-Symbolic API", version=VERSION)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_methods=["*"],
    allow_headers=["*", "X-Provider-Key"],
)


def _free_vlm_provider() -> str | None:
    if os.environ.get("GROQ_API_KEY"):
        return "groq"
    if os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY"):
        return "gemini"
    if os.environ.get("HF_TOKEN") or os.environ.get("HUGGINGFACEHUB_API_TOKEN"):
        return "hf"
    return None


def _hf_configured() -> bool:
    return _free_vlm_provider() is not None


@app.get("/api/health")
def health() -> dict[str, Any]:
    provider = _free_vlm_provider()
    return {
        "status": "ok",
        "version": VERSION,
        "solvers_ready": True,
        "solver_stack": "OR-Tools + SciPy ready",
        "hf_token_configured": provider is not None,
        "free_vlm_provider": provider,
    }


# --------------------------------------------------------------------------------------
# Flagship
# --------------------------------------------------------------------------------------
def _dump(obj: Any) -> Any:
    if hasattr(obj, "model_dump"):
        return obj.model_dump(mode="json")
    if isinstance(obj, list):
        return [_dump(o) for o in obj]
    if isinstance(obj, dict):
        return {k: _dump(v) for k, v in obj.items()}
    return obj


def flagship_payload() -> dict[str, Any]:
    trace = run_flagship_scenario()
    report = trace["invar_report"]
    return {
        "catalog": _dump(trace["catalog"]),
        "inv_a_initial_decision": _dump(trace["inv_a_initial_decision"]),
        "initial_frozen_allocations": _dump(trace["initial_frozen_allocations"]),
        "sku_decisions": _dump(report.sku_decisions),
        "flow_result": _dump(report.flow_result),
        "contract_results": _dump(report.contract_results),
        "vision_results": _dump(report.vision_results),
        "stage_latencies_ms": report.stage_latencies_ms,
        "total_latency_ms": report.total_latency_ms,
        "baseline": {
            "sku_decisions": _dump(trace["baseline_sku_decisions"]),
            "greedy_flags": trace["baseline_greedy_flags"],
            "unfrozen_flow": _dump(trace["baseline_unfrozen_flow"]),
            "vision_results": _dump(trace["baseline_vision_results"]),
            "latency_ms": trace["baseline_latency_ms"],
        },
    }


@app.get("/api/flagship")
def flagship() -> dict[str, Any]:
    return flagship_payload()


# --------------------------------------------------------------------------------------
# Layer 1 lab
# --------------------------------------------------------------------------------------
class CustomLinePayload(BaseModel):
    raw_description: str = Field(default="#WTF-771", max_length=120)
    unit_price_dollars: float = Field(default=931.20, gt=0.0, le=1_000_000.0)
    net_weight_kg: float | None = Field(default=60.0, gt=0.0, le=100_000.0)
    uom: str = Field(default="CTN")


class Layer1Request(BaseModel):
    is_opaque: bool = True
    discount_pct: float = Field(default=-3.0, ge=-12.0, le=12.0)
    tare_noise_kg: float = Field(default=0.0, ge=-5.0, le=5.0)
    tau: float = Field(default=0.62, ge=0.05, le=0.95)
    custom_line: CustomLinePayload | None = None


def build_lab_lines(req: Layer1Request) -> list[InvoiceLineInput]:
    common = {
        "invoice_id": "LAB-INV",
        "vendor_id": "VEND-APEX",
        "hs_code": "8481.80",
        "ship_to_facility": "PLANT-TX-01",
        "gl_account": "GL-5100-MRO",
        "day_index": 12,
    }
    l1 = InvoiceLineInput(
        line_id="LAB-L1",
        raw_description="Part #XJ-900" if req.is_opaque else "2-inch SS Flow Valve Carton",
        uom=UoM.CTN,
        billed_qty=20,
        unit_price_cents=round(4000 * 12 * (1.0 + req.discount_pct / 100.0)),
        gross_weight_kg=max(1.0, 2.5 * 12 + 1.5 + req.tare_noise_kg),
        tare_weight_kg=1.5,
        cooccurring_known_skus=["SKU-GASKET-2SS", "SKU-BOLT-KIT8", "SKU-FLANGE-2SS"],
        **common,
    )
    l2 = InvoiceLineInput(
        line_id="LAB-L2",
        raw_description="#XJ-999 Bronze Pump",
        uom=UoM.EA,
        billed_qty=2,
        unit_price_cents=29_500,
        gross_weight_kg=18.5,
        tare_weight_kg=0.5,
        cooccurring_known_skus=[],
        **common,
    )
    l3 = InvoiceLineInput(
        line_id="LAB-L3",
        raw_description="3-inch Bronze Valve Variant",
        uom=UoM.EA,
        billed_qty=5,
        unit_price_cents=4_345,
        gross_weight_kg=None,
        tare_weight_kg=0.0,
        cooccurring_known_skus=["SKU-PIPE-CI3"],
        **common,
    )
    return [l1, l2, l3]


@app.post("/api/layer1/simulate")
def layer1_simulate(req: Layer1Request) -> dict[str, Any]:
    catalog = build_flagship_catalog()
    lines = build_lab_lines(req)
    resolver = MultiInvariantSKUResolver(catalog=catalog, open_set_threshold=req.tau)
    cost_matrix, eval_grid, cands = resolver.build_open_set_cost_matrix(lines)
    row_ind, col_ind = linear_sum_assignment(cost_matrix)
    assignment = [int(c) for _, c in sorted(zip(row_ind, col_ind, strict=True))]
    decisions = resolver.resolve_batch(lines, update_alias_cache=False)

    labels = {
        "LAB-L1": f"LAB-L1: {lines[0].raw_description}",
        "LAB-L2": "LAB-L2: #XJ-999 Bronze Pump",
        "LAB-L3": "LAB-L3: 3-inch Bronze Valve Variant",
    }
    expected_new = {"LAB-L1": False, "LAB-L2": True, "LAB-L3": True}
    rows = []
    for i, (line, dec) in enumerate(zip(lines, decisions, strict=True)):
        best = max((e for e in eval_grid[i] if e is not None), key=lambda e: e.total_score, default=None)
        corruption = expected_new[line.line_id] and dec.action != SKUAction.CREATE_NEW_SKU
        if corruption:
            status, badge = "ALERT", f"ALERT: CATALOG CORRUPTION (FALSELY MAPPED → {dec.matched_sku_id})"
        elif dec.action == SKUAction.CREATE_NEW_SKU:
            status, badge = "SAFE", "SAFE: CREATE_NEW_SKU"
        elif dec.action == SKUAction.MATCHED_NEEDS_REVIEW:
            status, badge = "REVIEW", f"REVIEW: MATCHED → {dec.matched_sku_id}"
        else:
            status, badge = "MATCHED", f"MATCHED: {dec.matched_sku_id} (k={dec.scale_k})"
        rows.append(
            {
                "line_id": line.line_id,
                "label": labels[line.line_id],
                "raw_description": line.raw_description,
                "action": dec.action.value,
                "matched_sku_id": dec.matched_sku_id,
                "scale_k": dec.scale_k,
                "confidence": dec.confidence,
                "alpha_text": dec.alpha_text,
                "expected_new_sku": expected_new[line.line_id],
                "is_catalog_corruption": corruption,
                "status": status,
                "badge": badge,
                "best_candidate_sku": best.sku.sku_id if best else None,
                "best_candidate_score": round(best.total_score, 4) if best else None,
                "best_candidate_cost": round(1.0 - best.total_score, 4) if best else None,
                "escape_cost": round(1.0 - req.tau, 4),
                "rationale": dec.rationale,
            }
        )

    # Lab row 1 against its true target SKU, for the K_pack valley + modality breakdown
    target = next(s for s in catalog if s.sku_id == "SKU-VALVE-2SS")
    ev = resolver.evaluate_candidate(lines[0], target)
    k_chart = [
        {"k": k, "residual": round(r, 4), "is_best": k == ev.scale_k}
        for k, r in sorted(ev.k_residuals.items())
    ]
    text_w = ev.normalized_weights.get("text", 0.0)
    payload: dict[str, Any] = {
        "params": req.model_dump(),
        "tau": req.tau,
        "escape_cost": round(1.0 - req.tau, 4),
        "rows": rows,
        "alpha_text": compute_opaque_text_gate(lines[0].raw_description),
        "text_weight_pct": round(text_w * 100.0, 1),
        "text_muted": text_w == 0.0,
        "k_pack_chart": k_chart,
        "k_tolerance": BULK_TOLERANCE,
        "k_star": ev.scale_k,
        "modality_breakdown": [
            {
                "modality": m,
                "weight": round(ev.normalized_weights[m], 4),
                "score": ev.modality_scores[m],
            }
            for m in ev.normalized_weights
        ],
        "cost_matrix": {
            "rows": [r["label"] for r in rows],
            "cols": [c.sku_id for c in cands] + [f"NEW_SKU_{i + 1}" for i in range(len(lines))],
            "values": [[round(float(v), 4) for v in row] for row in cost_matrix],
            "assignment": assignment,
            "n_candidates": len(cands),
            "penalized": [
                [bool(e is not None and not e.hard_feasible) for e in row] + [False] * len(lines)
                for row in eval_grid
            ],
            "evidence": [
                [None if e is None else round(e.total_score, 4) for e in row] + [None] * len(lines)
                for row in eval_grid
            ],
        },
    }

    if req.custom_line is not None:
        cl = req.custom_line
        uom_enum = UoM.CTN if cl.uom.upper() == "CTN" else UoM.EA
        custom_input = InvoiceLineInput(
            line_id="CUSTOM-1",
            invoice_id="CUSTOM-INV",
            vendor_id="VEND-APEX",
            raw_description=cl.raw_description.strip() or "Part #CUSTOM-01",
            uom=uom_enum,
            billed_qty=1,
            unit_price_cents=max(1, round(cl.unit_price_dollars * 100)),
            gross_weight_kg=cl.net_weight_kg,
            tare_weight_kg=0.0,
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            day_index=12,
            cooccurring_known_skus=[],
        )
        c_evals = [resolver.evaluate_candidate(custom_input, sku) for sku in catalog]
        esc_cost = round(1.0 - req.tau, 4)
        cand_bars = [
            {
                "sku_id": ce.sku.sku_id,
                "name": ce.sku.canonical_name,
                "unit_weight_kg": ce.sku.unit_weight_kg,
                "cost": round((1.0 - ce.total_score) + (0.0 if ce.hard_feasible else 0.50), 4),
                "score": round(ce.total_score, 4),
                "scale_k": ce.scale_k,
                "hard_feasible": ce.hard_feasible,
                "is_winner": False,
            }
            for ce in c_evals
        ]
        best_i = min(range(len(cand_bars)), key=lambda idx: cand_bars[idx]["cost"])
        esc_wins = cand_bars[best_i]["cost"] >= esc_cost
        if not esc_wins:
            cand_bars[best_i]["is_winner"] = True
        b_ev = c_evals[best_i]
        b_bar = cand_bars[best_i]
        b_text_w = b_ev.normalized_weights.get("text", 0.0)
        if esc_wins:
            c_action, c_status, c_badge = (
                "CREATE_NEW_SKU",
                "SAFE",
                "SAFE: CREATE_NEW_SKU (Escape Hatch Won)",
            )
        elif b_ev.uncertainty_haircut_applied or b_bar["score"] < 0.88:
            c_action, c_status, c_badge = (
                "MATCHED_NEEDS_REVIEW",
                "REVIEW",
                f"REVIEW: {b_bar['sku_id']} (k={b_bar['scale_k']})",
            )
        else:
            c_action, c_status, c_badge = (
                "AUTO_MATCHED",
                "MATCHED",
                f"AUTO_MATCHED: {b_bar['sku_id']} (k={b_bar['scale_k']})",
            )
        payload["custom_result"] = {
            "raw_description": custom_input.raw_description,
            "unit_price_dollars": round(cl.unit_price_dollars, 2),
            "net_weight_kg": cl.net_weight_kg,
            "uom": uom_enum.value,
            "alpha_text": compute_opaque_text_gate(custom_input.raw_description),
            "text_weight_pct": round(b_text_w * 100.0, 1),
            "text_muted": b_text_w == 0.0,
            "action": c_action,
            "status": c_status,
            "badge": c_badge,
            "matched_sku_id": None if esc_wins else b_bar["sku_id"],
            "matched_sku_name": None if esc_wins else b_bar["name"],
            "scale_k": None if esc_wins else b_bar["scale_k"],
            "confidence": round(req.tau, 4) if esc_wins else b_bar["score"],
            "escape_cost": esc_cost,
            "escape_wins": esc_wins,
            "haircut": b_ev.uncertainty_haircut_applied,
            "k_pack_chart": [
                {"k": k, "residual": round(r, 4), "is_best": k == b_ev.scale_k}
                for k, r in sorted(b_ev.k_residuals.items())
            ],
            "candidates": cand_bars,
            "rationale": (
                f"Best SKU cost ({b_bar['cost']:.2f}) >= escape hatch (1 - tau = {esc_cost:.2f}) "
                "-> routed safely to CREATE_NEW_SKU."
                if esc_wins
                else f"{b_bar['sku_id']} ({b_bar['name']}) won at cost {b_bar['cost']:.2f} "
                f"vs escape {esc_cost:.2f} with k*={b_bar['scale_k']}."
            ),
        }

    return payload


# --------------------------------------------------------------------------------------
# Layer 2 lab
# --------------------------------------------------------------------------------------
class Layer2Request(BaseModel):
    lock_paid_ledger: bool = True


NODE_OF_ATOM = {
    "TRK-1-GOOD": "truck1",
    "TRK-2-GOOD": "truck2",
    "INV-A-L1": "invA",
    "INV-B-L1": "invB",
    "INV-C-L1-FRAUD": "invC",
}


@app.post("/api/layer2/flow")
def layer2_flow(req: Layer2Request) -> dict[str, Any]:
    trace = run_flagship_scenario()
    report = trace["invar_report"]
    if req.lock_paid_ledger:
        flow = report.flow_result
        allocs = list(trace["initial_frozen_allocations"]) + list(flow.new_allocations)
        engine = "ImmutableTemporalFlowEngine"
    else:
        flow = trace["baseline_unfrozen_flow"]
        allocs = list(flow.new_allocations)
        engine = "NaiveReconciler.reconcile_unfrozen_global_mcmf"

    links: list[dict[str, Any]] = [
        {"source": "po99", "target": "truck1", "value": 504, "kind": "supply"},
        {"source": "po99", "target": "truck2", "value": 360, "kind": "supply"},
        {"source": "truck1", "target": "rma", "value": 24, "kind": "damaged"},
    ]
    for a in allocs:
        inv_node = NODE_OF_ATOM[a.invoice_atom_id]
        frozen = req.lock_paid_ledger and inv_node == "invA"
        links.append(
            {
                "source": NODE_OF_ATOM[a.receipt_atom_id],
                "target": inv_node,
                "value": a.allocated_qty,
                "kind": "frozen" if frozen else "flow",
            }
        )
    for inv_atom, qty in flow.unbacked_invoice_deltas.items():
        if qty > 0:
            links.append(
                {"source": "penalty", "target": NODE_OF_ATOM[inv_atom], "value": qty, "kind": "unbacked"}
            )

    violator_atom = max(flow.unbacked_invoice_deltas.items(), key=lambda kv: kv[1])[0]
    violator = violator_atom.replace("-L1-FRAUD", "").replace("-L1", "")
    correct = violator_atom == "INV-C-L1-FRAUD"
    proof = flow.dispute_proofs[0] if flow.dispute_proofs else None
    return {
        "lock_paid_ledger": req.lock_paid_ledger,
        "engine": engine,
        "nodes": [
            {"id": "po99", "label": "PO #99 (1,200 ea)", "kind": "po"},
            {"id": "truck1", "label": "Truck 1 (480 good)", "kind": "truck"},
            {"id": "truck2", "label": "Truck 2 (360 good)", "kind": "truck"},
            {"id": "rma", "label": "RMA / Quarantine (24 dmg)", "kind": "rma"},
            {"id": "invA", "label": "Invoice A (PAID, 600 ea)", "kind": "paid"},
            {"id": "invB", "label": "Invoice B (OPEN, 240 ea)", "kind": "open"},
            {"id": "invC", "label": "Invoice C (OPEN, 120 ea)", "kind": "open"},
            {"id": "penalty", "label": "UNBACKED PENALTY HUB", "kind": "penalty"},
        ],
        "links": links,
        "gaap_violations": flow.ledger_mutation_violations,
        "violator_invoice": violator,
        "attribution_correct": correct,
        "unbacked_invoice_deltas": flow.unbacked_invoice_deltas,
        "unbacked_amount_cents": (
            proof.overbilled_amount_cents if proof is not None else None
        ),
        "shared_fee_allocations": flow.shared_fee_allocations,
        "damaged_rma_units": report.flow_result.damaged_rma_units,
        "dispute_proof": _dump(proof) if proof is not None else None,
        "solve_time_ms": flow.solve_time_ms,
    }


# --------------------------------------------------------------------------------------
# Layer 3 lab
# --------------------------------------------------------------------------------------
class Layer3Request(BaseModel):
    mode: str = "instant"
    case_id: str = "case_b"
    provider: str = "hf"
    model: str | None = None


async def _layer3(req: Layer3Request, provider_key: str | None) -> dict[str, Any]:
    if req.case_id not in CASES:
        raise HTTPException(status_code=422, detail=f"Unknown case_id. Choose from {sorted(CASES)}")
    try:
        return await run_layer3_verification(
            mode=req.mode,
            case_id=req.case_id,
            provider=req.provider,
            model=req.model,
            provider_key=(provider_key or "").strip() or None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/layer3/verify")
async def layer3_verify(
    req: Layer3Request, x_provider_key: str | None = Header(default=None, alias="X-Provider-Key")
) -> dict[str, Any]:
    return await _layer3(req, x_provider_key)


@app.post("/api/layer3/verify-live")
async def layer3_verify_live(
    req: Layer3Request, x_provider_key: str | None = Header(default=None, alias="X-Provider-Key")
) -> dict[str, Any]:
    if req.mode == "instant":
        req = req.model_copy(update={"mode": "hf_open"})
    return await _layer3(req, x_provider_key)


# --------------------------------------------------------------------------------------
# Benchmark
# --------------------------------------------------------------------------------------
@app.get("/api/benchmark")
def benchmark() -> dict[str, Any]:
    return json.loads(RESULTS_PATH.read_text(encoding="utf-8"))


_BENCHMARK_LOCK = threading.Lock()


@app.post("/api/benchmark/run")
def benchmark_run() -> dict[str, Any]:
    from benchmarks.run_eval import evaluate_all_scenarios

    with _BENCHMARK_LOCK:
        gc.collect()
        result = evaluate_all_scenarios(seed=42)
        gc.collect()
        return result
