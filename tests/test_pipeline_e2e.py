"""End-to-end integration tests for the unified InvarLedgerPipeline and PO #99 flagship scenario."""

from __future__ import annotations

from invar_ledger.pipeline import run_flagship_scenario
from invar_ledger.schemas import ContractVerdict, SKUAction, VisionVerdict


def test_flagship_po99_end_to_end_invariants() -> None:
    """Run run_flagship_scenario() end-to-end and assert every physical, financial, and vision invariant holds."""
    trace = run_flagship_scenario()

    inv_a_dec = trace["inv_a_initial_decision"]
    assert inv_a_dec.matched_sku_id == "SKU-VALVE-2SS"
    assert inv_a_dec.scale_k == 12
    assert inv_a_dec.canonical_qty == 600
    assert inv_a_dec.alpha_text < 0.10

    report = trace["invar_report"]
    decisions_by_id = {d.line_id: d for d in report.sku_decisions}

    # Layer 1: Invoice B Line 1 hits O(1) Alias Cache; Line 2 rejects as CREATE_NEW_SKU
    assert decisions_by_id["INV-B-L1"].action == SKUAction.ALIAS_CACHE_HIT
    assert decisions_by_id["INV-B-L1"].canonical_qty == 240
    assert decisions_by_id["INV-B-L2-NEW"].action == SKUAction.CREATE_NEW_SKU
    assert decisions_by_id["INV-B-L2-NEW"].matched_sku_id is None

    # Layer 2: GAAP immutability + split-shipment flow + CP-SAT IIS dispute proof + shared fee + damaged isolation
    flow = report.flow_result
    assert flow.ledger_mutation_violations == 0
    assert flow.frozen_allocations_preserved == 2
    assert flow.damaged_rma_units == {"TRK-1-DAMAGED": 24}
    assert flow.unbacked_invoice_deltas["INV-B-L1"] == 0
    assert flow.unbacked_invoice_deltas["INV-C-L1-FRAUD"] == 120

    assert len(flow.dispute_proofs) == 1
    proof = flow.dispute_proofs[0]
    assert proof.invoice_id == "INV-C-L1-FRAUD"
    assert proof.po_id == "PO-99"
    assert proof.overbilled_qty == 120
    assert proof.remaining_receipt_capacity == 0

    fee_alloc = flow.shared_fee_allocations["FEE-FUEL-300"]
    assert fee_alloc == {"PO-99": 30_000, "PO-104": 0}

    # Contract DSL Plug-in: Hazmat weekend cap + force_majeure isolation
    c_results = {c.claim_id: c for c in report.contract_results}
    assert c_results["CLAIM-DET-99"].verdict == ContractVerdict.REJECTED_DETERMINISTIC
    assert c_results["CLAIM-DET-99"].allowed_amount_cents == 30_000
    assert c_results["CLAIM-FM-100"].verdict == ContractVerdict.NON_COMPILABLE_ADVISORY

    # Layer 3 Vision Arbiter: messy ink self-heals; fraud 35 vs 38 is caught
    v_results = {v.doc_id: v for v in report.vision_results}
    assert v_results["BOL-TRK1-MESSY"].verdict == VisionVerdict.SELF_HEALED
    assert v_results["BOL-TRK1-MESSY"].resolved_value == 38
    assert v_results["BOL-INVC-FRAUD"].verdict == VisionVerdict.CONFIRMED_DISCREPANCY_FRAUD
    assert v_results["BOL-INVC-FRAUD"].resolved_value == 35

    # Verify Naive Baseline fails on the exact same flagship scenario
    base_vision = {v.doc_id: v for v in trace["baseline_vision_results"]}
    assert base_vision["BOL-INVC-FRAUD"].verdict == VisionVerdict.SELF_HEALED
    assert trace["baseline_unfrozen_flow"].ledger_mutation_violations > 0
