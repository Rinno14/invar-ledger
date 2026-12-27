"""Unit tests for Phase 6: Deterministic Compiled Carrier Contract DSL Plug-In."""

from __future__ import annotations

from invar_ledger.contract_dsl import (
    CompiledCarrierContract,
    ContractDSLEvaluator,
    DetentionClaim,
)
from invar_ledger.schemas import ContractVerdict


def _make_evaluator() -> ContractDSLEvaluator:
    contract = CompiledCarrierContract(
        contract_id="CNT-2026-01",
        vendor_id="VEND-APEX",
        free_detention_hours=2.0,
        standard_hourly_rate_cents=5_000,
        hazmat_hourly_rate_cents=8_500,
        weekend_cap_cents=30_000,
        dock_arrival_grace_mins=15,
        non_compilable_triggers=["force_majeure", "severe_weather", "port_strike"],
    )
    return ContractDSLEvaluator(contract)


def test_hazmat_weekend_detention_cap_enforced() -> None:
    """Hazmat weekend detention exceeding $300.00 cap is deterministically rejected with exact delta."""
    evaluator = _make_evaluator()

    # 8.0 dwell hours - 2.0 free = 6.0 billable hrs @ $85/hr = $510.00, capped at $300.00 on weekends
    over_claim = DetentionClaim(
        claim_id="CLM-1",
        invoice_id="INV-B",
        vendor_id="VEND-APEX",
        total_dwell_hours=8.0,
        claimed_amount_cents=51_000,
        is_hazmat=True,
        is_weekend=True,
        arrival_delay_mins=5,
    )
    res = evaluator.evaluate_claim(over_claim)
    assert res.verdict == ContractVerdict.REJECTED_DETERMINISTIC
    assert res.allowed_amount_cents == 30_000
    assert res.disallowed_delta_cents == 21_000

    valid_claim = DetentionClaim(
        claim_id="CLM-2",
        invoice_id="INV-B",
        vendor_id="VEND-APEX",
        total_dwell_hours=8.0,
        claimed_amount_cents=30_000,
        is_hazmat=True,
        is_weekend=True,
        arrival_delay_mins=5,
    )
    res_valid = evaluator.evaluate_claim(valid_claim)
    assert res_valid.verdict == ContractVerdict.APPROVED_DETERMINISTIC
    assert res_valid.allowed_amount_cents == 30_000
    assert res_valid.disallowed_delta_cents == 0


def test_dock_grace_window_violation_forfeits_detention() -> None:
    """Arrival delay exceeding dock_arrival_grace_mins (15 mins) reduces allowed detention to $0.00."""
    evaluator = _make_evaluator()
    late_claim = DetentionClaim(
        claim_id="CLM-LATE",
        invoice_id="INV-B",
        vendor_id="VEND-APEX",
        total_dwell_hours=5.0,
        claimed_amount_cents=15_000,
        is_hazmat=False,
        is_weekend=False,
        arrival_delay_mins=25,
    )
    res = evaluator.evaluate_claim(late_claim)
    assert res.verdict == ContractVerdict.REJECTED_DETERMINISTIC
    assert res.allowed_amount_cents == 0
    assert res.disallowed_delta_cents == 15_000


def test_force_majeure_routes_to_non_compilable_advisory() -> None:
    """Claims invoking force_majeure strictly return NON_COMPILABLE_ADVISORY."""
    evaluator = _make_evaluator()
    fm_claim = DetentionClaim(
        claim_id="CLM-FM",
        invoice_id="INV-C",
        vendor_id="VEND-APEX",
        total_dwell_hours=14.0,
        claimed_amount_cents=60_000,
        invoked_clause="force_majeure",
    )
    res = evaluator.evaluate_claim(fm_claim)
    assert res.verdict == ContractVerdict.NON_COMPILABLE_ADVISORY
    assert res.allowed_amount_cents == 0
