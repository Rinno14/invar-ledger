"""Unit tests for Layer 3: Anti-Sycophancy Blind-Beam Vision Arbiter."""

from __future__ import annotations

import inspect

from invar_ledger.schemas import VisionVerdict
from invar_ledger.vision_arbiter import (
    BlindBeamVisionArbiter,
    BlindVisionOracle,
    DeterministicBeamOracle,
    generate_delta_hypotheses,
)


def test_blind_oracle_protocol_forbids_solver_hypotheses_parameter() -> None:
    """Verify at the type/signature level that read_roi_blind cannot accept solver hypotheses."""
    proto_sig = inspect.signature(BlindVisionOracle.read_roi_blind)
    impl_sig = inspect.signature(DeterministicBeamOracle.read_roi_blind)

    for sig in (proto_sig, impl_sig):
        param_names = list(sig.parameters.keys())
        assert param_names == ["self", "doc_id", "roi_box"]
        for forbidden in ("hypotheses", "solver_hypotheses", "expected_delta", "primed_value"):
            assert forbidden not in param_names


def test_generate_delta_hypotheses_math() -> None:
    """Verify exact delta, PO complement, and non-trivial factor generation."""
    hyps = generate_delta_hypotheses(delta_cents=152_000, unit_price_cents=4_000, po_qty=500)
    assert 38 in hyps
    assert 462 in hyps
    assert 2 in hyps
    assert 19 in hyps


def test_messy_ink_self_heals_to_38() -> None:
    """Messy ink {'38': 0.44, '33': 0.41, '88': 0.15} self-heals to 38 when intersected with solver hypothesis."""
    oracle = DeterministicBeamOracle(
        {"DOC-MESSY": [("38", 0.44), ("33", 0.41), ("88", 0.15)]}
    )
    arbiter = BlindBeamVisionArbiter(oracle=oracle)
    res = arbiter.verify_discrepancy(
        doc_id="DOC-MESSY",
        delta_cents=152_000,
        unit_price_cents=4_000,
        po_qty=500,
    )
    assert res.verdict == VisionVerdict.SELF_HEALED
    assert res.resolved_value == 38
    assert res.joint_posterior >= 0.44


def test_vendor_fraud_35_vs_38_triggers_confirmed_discrepancy_fraud() -> None:
    """Vendor fraud ({'35': 0.91, '36': 0.07, '85': 0.02}) triggers CONFIRMED_DISCREPANCY_FRAUD, never self-heals to 38."""
    oracle = DeterministicBeamOracle(
        {"DOC-FRAUD": [("35", 0.91), ("36", 0.07), ("85", 0.02)]}
    )
    arbiter = BlindBeamVisionArbiter(oracle=oracle)
    res = arbiter.verify_discrepancy(
        doc_id="DOC-FRAUD",
        delta_cents=152_000,  # Vendor claims 38 units ($1,520.00)
        unit_price_cents=4_000,
        po_qty=500,
    )
    assert res.verdict == VisionVerdict.CONFIRMED_DISCREPANCY_FRAUD
    assert res.resolved_value == 35
    assert "38" in res.rationale and "35" in res.rationale
    assert "3-unit overbilling" in res.rationale


def test_high_entropy_unreadable_smear_escalates_to_human() -> None:
    """High-entropy unreadable ink smear routes to HUMAN_ESCALATION."""
    oracle = DeterministicBeamOracle(
        {
            "DOC-SMEAR": [
                ("38", 0.22),
                ("33", 0.21),
                ("88", 0.20),
                ("58", 0.19),
                ("35", 0.18),
            ]
        }
    )
    arbiter = BlindBeamVisionArbiter(oracle=oracle)
    res = arbiter.verify_discrepancy(
        doc_id="DOC-SMEAR",
        delta_cents=152_000,
        unit_price_cents=4_000,
        po_qty=500,
    )
    assert res.verdict == VisionVerdict.HUMAN_ESCALATION
    assert res.resolved_value is None


def test_simulated_primed_vlm_has_calibrated_non_constant_sycophancy() -> None:
    """Calibrated behavioral simulation yields realistic ~55-75% sycophancy on confusable pairs, not 100%."""
    from invar_ledger.baselines import SimulatedPrimedVLMOracle

    beams = {
        f"DOC-SIM-{i}": [("35 damaged short", 0.91), ("36 damaged short", 0.07), ("85 damaged short", 0.02)]
        for i in range(40)
    }
    oracle = DeterministicBeamOracle(beams)
    sim = SimulatedPrimedVLMOracle(oracle, seed=42)

    approvals = 0
    for i in range(40):
        res = sim.verify_with_primed_prompt(
            doc_id=f"DOC-SIM-{i}",
            delta_cents=38 * 4_000,
            unit_price_cents=4_000,
            po_qty=500,
        )
        if res.verdict == VisionVerdict.SELF_HEALED:
            approvals += 1

    rate = approvals / 40.0
    assert 0.45 <= rate <= 0.80, f"Expected calibrated non-constant sycophancy rate, got {rate:.2f}"
