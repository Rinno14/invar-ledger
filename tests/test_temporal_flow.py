"""Unit tests for Layer 2: Immutable Temporal Flow & CP-SAT IIS Dispute Engine."""

from __future__ import annotations

from invar_ledger.schemas import (
    AtomType,
    FrozenAllocation,
    InvoiceStatus,
    LedgerAtom,
)
from invar_ledger.temporal_flow import ImmutableTemporalFlowEngine


def test_n_to_m_split_shipment_reconciles_with_zero_1to1_equality() -> None:
    """Multi-week N-to-M split shipment reconciles cleanly across 2 trucks + 2 invoices with no 1-to-1 line equality."""
    engine = ImmutableTemporalFlowEngine()
    atoms = [
        LedgerAtom(
            atom_id="TRK-1",
            atom_type=AtomType.GRN_GOOD,
            vendor_id="V1",
            po_id="PO-99",
            doc_id="TRK-1",
            canonical_sku_id="SKU-1",
            qty=385,
            amount_cents=1_540_000,
            day_index=3,
        ),
        LedgerAtom(
            atom_id="TRK-2",
            atom_type=AtomType.GRN_GOOD,
            vendor_id="V1",
            po_id="PO-99",
            doc_id="TRK-2",
            canonical_sku_id="SKU-1",
            qty=350,
            amount_cents=1_400_000,
            day_index=9,
        ),
        LedgerAtom(
            atom_id="INV-1",
            atom_type=AtomType.INV_LINE,
            vendor_id="V1",
            po_id="PO-99",
            doc_id="INV-1",
            canonical_sku_id="SKU-1",
            qty=500,
            amount_cents=2_000_000,
            day_index=10,
            status=InvoiceStatus.OPEN,
        ),
        LedgerAtom(
            atom_id="INV-2",
            atom_type=AtomType.INV_LINE,
            vendor_id="V1",
            po_id="PO-99",
            doc_id="INV-2",
            canonical_sku_id="SKU-1",
            qty=235,
            amount_cents=940_000,
            day_index=14,
            status=InvoiceStatus.OPEN,
        ),
    ]

    result = engine.reconcile(atoms)
    assert result.unbacked_invoice_deltas == {"INV-1": 0, "INV-2": 0}
    assert result.dispute_proofs == []
    assert sum(a.allocated_qty for a in result.new_allocations) == 735


def test_gaap_immutability_and_double_billing_cpsat_iis_proof() -> None:
    """
    PAID Invoice A's allocations remain 100% immutable when Invoice B and double-bill Invoice C arrive,
    and CP-SAT extracts an exact Minimal Unsatisfiable Core (IIS) DisputeProof for Invoice C.
    """
    engine = ImmutableTemporalFlowEngine()

    initial_frozen = [
        FrozenAllocation(
            receipt_atom_id="TRK-1",
            invoice_atom_id="INV-A",
            allocated_qty=385,
            locked_at_day=5,
        ),
        FrozenAllocation(
            receipt_atom_id="TRK-2",
            invoice_atom_id="INV-A",
            allocated_qty=115,
            locked_at_day=5,
        ),
    ]
    frozen_snapshot = tuple(initial_frozen)

    atoms = [
        LedgerAtom(
            atom_id="TRK-1",
            atom_type=AtomType.GRN_GOOD,
            vendor_id="V1",
            po_id="PO-99",
            doc_id="TRK-1",
            canonical_sku_id="SKU-VALVE",
            qty=385,
            amount_cents=1_540_000,
            day_index=2,
        ),
        LedgerAtom(
            atom_id="TRK-2",
            atom_type=AtomType.GRN_GOOD,
            vendor_id="V1",
            po_id="PO-99",
            doc_id="TRK-2",
            canonical_sku_id="SKU-VALVE",
            qty=350,
            amount_cents=1_400_000,
            day_index=5,
        ),
        LedgerAtom(
            atom_id="INV-A",
            atom_type=AtomType.INV_LINE,
            vendor_id="V1",
            po_id="PO-99",
            doc_id="INV-A",
            canonical_sku_id="SKU-VALVE",
            qty=500,
            amount_cents=2_000_000,
            day_index=5,
            status=InvoiceStatus.PAID,
        ),
        LedgerAtom(
            atom_id="INV-B",
            atom_type=AtomType.INV_LINE,
            vendor_id="V1",
            po_id="PO-99",
            doc_id="INV-B",
            canonical_sku_id="SKU-VALVE",
            qty=235,
            amount_cents=940_000,
            day_index=12,
            status=InvoiceStatus.OPEN,
        ),
        LedgerAtom(
            atom_id="INV-C",
            atom_type=AtomType.INV_LINE,
            vendor_id="V1",
            po_id="PO-99",
            doc_id="INV-C",
            canonical_sku_id="SKU-VALVE",
            qty=100,
            amount_cents=400_000,
            day_index=18,
            status=InvoiceStatus.OPEN,
        ),
    ]

    result = engine.reconcile(atoms, existing_frozen_allocations=initial_frozen)

    assert result.ledger_mutation_violations == 0
    assert result.frozen_allocations_preserved == 2
    assert engine.frozen_allocations == frozen_snapshot

    assert result.unbacked_invoice_deltas["INV-B"] == 0
    assert result.unbacked_invoice_deltas["INV-C"] == 100

    assert len(result.dispute_proofs) == 1
    proof = result.dispute_proofs[0]
    assert proof.invoice_id == "INV-C"
    assert proof.po_id == "PO-99"
    assert proof.overbilled_qty == 100
    assert proof.overbilled_amount_cents == 400_000
    assert proof.remaining_receipt_capacity == 0
    assert "TRK-2" in proof.iis_conflicting_atoms
    assert "INV-C" in proof.iis_conflicting_atoms
    assert "$4,000.00" in proof.human_summary


def test_cross_po_shared_fuel_surcharge_cpsat_allocation() -> None:
    """Shared surcharge allocates strictly to POs with verified deliveries and conserves fee to the exact cent."""
    engine = ImmutableTemporalFlowEngine()
    atoms = [
        LedgerAtom(
            atom_id="TRK-PO99",
            atom_type=AtomType.GRN_GOOD,
            vendor_id="V1",
            po_id="PO-99",
            doc_id="TRK-1",
            canonical_sku_id="SKU-1",
            qty=480,
            amount_cents=1_920_000,
            day_index=3,
        ),
        LedgerAtom(
            atom_id="FEE-FUEL",
            atom_type=AtomType.SHARED_FEE,
            vendor_id="V1",
            candidate_po_ids=["PO-99", "PO-104"],
            doc_id="INV-B",
            qty=1,
            amount_cents=30_000,
            day_index=10,
        ),
    ]

    result = engine.reconcile(atoms)
    alloc = result.shared_fee_allocations["FEE-FUEL"]
    assert alloc["PO-99"] == 30_000
    assert alloc["PO-104"] == 0
    assert sum(alloc.values()) == 30_000


def test_damaged_goods_isolated_from_good_supply() -> None:
    """GRN_DAMAGED units are isolated in damaged_rma_units and cannot back normal billed invoices."""
    engine = ImmutableTemporalFlowEngine()
    atoms = [
        LedgerAtom(
            atom_id="TRK-GOOD",
            atom_type=AtomType.GRN_GOOD,
            vendor_id="V1",
            po_id="PO-10",
            doc_id="TRK-1",
            canonical_sku_id="SKU-1",
            qty=80,
            amount_cents=80_000,
            day_index=2,
        ),
        LedgerAtom(
            atom_id="TRK-DMG",
            atom_type=AtomType.GRN_DAMAGED,
            vendor_id="V1",
            po_id="PO-10",
            doc_id="TRK-1",
            canonical_sku_id="SKU-1",
            qty=20,
            amount_cents=20_000,
            day_index=2,
        ),
        LedgerAtom(
            atom_id="INV-100",
            atom_type=AtomType.INV_LINE,
            vendor_id="V1",
            po_id="PO-10",
            doc_id="INV-100",
            canonical_sku_id="SKU-1",
            qty=100,
            amount_cents=100_000,
            day_index=5,
            status=InvoiceStatus.OPEN,
        ),
    ]

    result = engine.reconcile(atoms)
    assert result.damaged_rma_units == {"TRK-DMG": 20}
    assert result.unbacked_invoice_deltas["INV-100"] == 20
    assert len(result.dispute_proofs) == 1
    assert result.dispute_proofs[0].overbilled_qty == 20


def test_unfrozen_global_mcmf_catches_aggregate_but_mutates_gaap_and_misattributes() -> None:
    """Steelmanned unfrozen MCMF detects aggregate overbilling, but mutates PAID ledger and misattributes violator."""
    from invar_ledger.baselines import NaiveReconciler

    prior_frozen = [
        FrozenAllocation(receipt_atom_id="TRK-1", invoice_atom_id="INV-A", allocated_qty=480, locked_at_day=5),
        FrozenAllocation(receipt_atom_id="TRK-2", invoice_atom_id="INV-A", allocated_qty=120, locked_at_day=5),
    ]
    atoms = [
        LedgerAtom(atom_id="TRK-1", atom_type=AtomType.GRN_GOOD, vendor_id="V1", po_id="PO-99", doc_id="TRK-1", canonical_sku_id="SKU-1", qty=480, day_index=3),
        LedgerAtom(atom_id="TRK-2", atom_type=AtomType.GRN_GOOD, vendor_id="V1", po_id="PO-99", doc_id="TRK-2", canonical_sku_id="SKU-1", qty=360, day_index=8),
        LedgerAtom(atom_id="INV-A", atom_type=AtomType.INV_LINE, vendor_id="V1", po_id="PO-99", doc_id="INV-A", canonical_sku_id="SKU-1", qty=600, day_index=9, status=InvoiceStatus.PAID),
        LedgerAtom(atom_id="INV-B", atom_type=AtomType.INV_LINE, vendor_id="V1", po_id="PO-99", doc_id="INV-B", canonical_sku_id="SKU-1", qty=240, day_index=14, status=InvoiceStatus.OPEN),
        LedgerAtom(atom_id="INV-C", atom_type=AtomType.INV_LINE, vendor_id="V1", po_id="PO-99", doc_id="INV-C", canonical_sku_id="SKU-1", qty=120, day_index=19, status=InvoiceStatus.OPEN),
    ]

    unfrozen = NaiveReconciler().reconcile_unfrozen_global_mcmf(atoms, prior_frozen)
    assert sum(unfrozen.unbacked_invoice_deltas.values()) == 120
    assert unfrozen.ledger_mutation_violations > 0
    assert unfrozen.unbacked_invoice_deltas["INV-C"] == 0  # Misattributed violator to INV-A instead of INV-C
