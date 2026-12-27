"""Phase 8: Unified InvarLedger Pipeline and Flagship PO #99 End-to-End Trace."""

from __future__ import annotations

import time
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Any

from invar_ledger.baselines import NaiveStartupStackBaseline
from invar_ledger.contract_dsl import (
    CompiledCarrierContract,
    ContractDSLEvaluator,
    ContractEvaluationResult,
    DetentionClaim,
)
from invar_ledger.embedder import TextEmbedder, get_default_embedder
from invar_ledger.schemas import (
    AtomType,
    CatalogSKU,
    FlowReconciliationResult,
    FrozenAllocation,
    InvoiceLineInput,
    InvoiceStatus,
    LedgerAtom,
    SKUAction,
    SKUMatchDecision,
    UoM,
    VisionVerificationResult,
)
from invar_ledger.sku_resolver import AliasKnowledgeGraph, MultiInvariantSKUResolver
from invar_ledger.temporal_flow import ImmutableTemporalFlowEngine
from invar_ledger.vision_arbiter import (
    BlindBeamVisionArbiter,
    BlindVisionOracle,
    DeterministicBeamOracle,
)


@dataclass
class PipelineExecutionReport:
    """Complete multi-layer diagnostic trace with per-stage latency telemetry."""

    sku_decisions: list[SKUMatchDecision]
    canonicalized_invoice_atoms: list[LedgerAtom]
    flow_result: FlowReconciliationResult
    contract_results: list[ContractEvaluationResult]
    vision_results: list[VisionVerificationResult]
    stage_latencies_ms: dict[str, float] = field(default_factory=dict)
    total_latency_ms: float = 0.0


class InvarLedgerPipeline:
    """
    Neuro-Symbolic 3-Way Freight & Inventory Reconciliation Pipeline:
    InvoiceLines -> Layer 1 (AliasGraph + MultiInvariantSKUResolver)
                 -> Canonicalized LedgerAtoms
                 -> Layer 2 (ImmutableTemporalFlowEngine + CP-SAT IIS)
                 -> Contract DSL Plug-in
                 -> Layer 3 (BlindBeamVisionArbiter on residual deltas)
    """

    def __init__(
        self,
        catalog: Sequence[CatalogSKU],
        embedder: TextEmbedder | None = None,
        alias_graph: AliasKnowledgeGraph | None = None,
        vision_oracle: BlindVisionOracle | None = None,
        contract: CompiledCarrierContract | None = None,
        open_set_threshold: float = 0.62,
        auto_promote_threshold: float = 0.88,
    ) -> None:
        corpus = [s.canonical_name for s in catalog] + [s.sku_id for s in catalog]
        self.embedder = embedder if embedder is not None else get_default_embedder(corpus)
        self.sku_resolver = MultiInvariantSKUResolver(
            catalog=catalog,
            embedder=self.embedder,
            alias_graph=alias_graph,
            open_set_threshold=open_set_threshold,
            auto_promote_threshold=auto_promote_threshold,
        )
        self.flow_engine = ImmutableTemporalFlowEngine()
        self.vision_arbiter = BlindBeamVisionArbiter(
            oracle=vision_oracle if vision_oracle is not None else DeterministicBeamOracle()
        )
        self.contract_evaluator = (
            ContractDSLEvaluator(contract) if contract is not None else None
        )

    def run(
        self,
        invoice_lines: Sequence[InvoiceLineInput],
        base_ledger_atoms: Sequence[LedgerAtom],
        invoice_po_map: dict[str, str] | None = None,
        invoice_status_map: dict[str, InvoiceStatus] | None = None,
        existing_frozen_allocations: Sequence[FrozenAllocation] | None = None,
        detention_claims: Sequence[DetentionClaim] | None = None,
        vision_tasks: Sequence[dict[str, Any]] | None = None,
        freeze_new_allocations: bool = False,
    ) -> PipelineExecutionReport:
        """Execute all reconciliation layers end-to-end with wall-clock timing."""
        t_start = time.perf_counter()
        stage_latencies: dict[str, float] = {}

        # Stage 1: Layer 1 Zero-Shot Multi-Invariant SKU & UoM Discovery
        t1 = time.perf_counter()
        sku_decisions = self.sku_resolver.resolve_batch(invoice_lines, update_alias_cache=True)
        stage_latencies["layer1_sku_ms"] = round((time.perf_counter() - t1) * 1000.0, 3)

        # Canonicalize matched invoice lines into LedgerAtoms
        po_map = invoice_po_map or {}
        status_map = invoice_status_map or {}
        canonical_inv_atoms: list[LedgerAtom] = []
        for line, dec in zip(invoice_lines, sku_decisions, strict=True):
            if dec.action == SKUAction.CREATE_NEW_SKU or dec.matched_sku_id is None:
                continue
            assert dec.canonical_qty is not None
            assert dec.canonical_unit_price_cents is not None
            canonical_inv_atoms.append(
                LedgerAtom(
                    atom_id=line.line_id,
                    atom_type=AtomType.INV_LINE,
                    vendor_id=line.vendor_id,
                    po_id=po_map.get(line.line_id) or po_map.get(line.invoice_id),
                    doc_id=line.invoice_id,
                    canonical_sku_id=dec.matched_sku_id,
                    qty=int(dec.canonical_qty),
                    amount_cents=int(dec.canonical_qty * dec.canonical_unit_price_cents),
                    day_index=line.day_index,
                    status=status_map.get(line.invoice_id, InvoiceStatus.OPEN),
                )
            )

        # Stage 2: Layer 2 Immutable Temporal Flow & CP-SAT IIS Dispute Engine
        t2 = time.perf_counter()
        all_atoms = list(base_ledger_atoms) + canonical_inv_atoms
        flow_result = self.flow_engine.reconcile(
            atoms=all_atoms,
            existing_frozen_allocations=existing_frozen_allocations,
            freeze_new_allocations=freeze_new_allocations,
        )
        stage_latencies["layer2_flow_ms"] = round((time.perf_counter() - t2) * 1000.0, 3)

        # Stage 3: Compiled Carrier Contract DSL Plug-in
        t3 = time.perf_counter()
        contract_results: list[ContractEvaluationResult] = []
        if self.contract_evaluator is not None and detention_claims:
            for claim in detention_claims:
                contract_results.append(self.contract_evaluator.evaluate_claim(claim))
        stage_latencies["contract_dsl_ms"] = round((time.perf_counter() - t3) * 1000.0, 3)

        # Stage 4: Layer 3 Anti-Sycophancy Blind-Beam Vision Arbiter
        t4 = time.perf_counter()
        vision_results: list[VisionVerificationResult] = []
        if vision_tasks:
            for task in vision_tasks:
                res = self.vision_arbiter.verify_discrepancy(
                    doc_id=str(task["doc_id"]),
                    delta_cents=int(task["delta_cents"]),
                    unit_price_cents=int(task["unit_price_cents"]),
                    po_qty=task.get("po_qty"),
                )
                vision_results.append(res)
        stage_latencies["layer3_vision_ms"] = round((time.perf_counter() - t4) * 1000.0, 3)

        total_ms = round((time.perf_counter() - t_start) * 1000.0, 3)
        return PipelineExecutionReport(
            sku_decisions=sku_decisions,
            canonicalized_invoice_atoms=canonical_inv_atoms,
            flow_result=flow_result,
            contract_results=contract_results,
            vision_results=vision_results,
            stage_latencies_ms=stage_latencies,
            total_latency_ms=total_ms,
        )


def build_flagship_catalog() -> list[CatalogSKU]:
    """Build the canonical catalog for the PO #99 flagship scenario with 5 price-tied $40/ea SKUs."""
    return [
        CatalogSKU(
            sku_id="SKU-VALVE-2SS",
            vendor_id="VEND-APEX",
            canonical_name="2-inch SS Flow Valve",
            base_uom=UoM.EA,
            unit_price_cents=4_000,
            unit_weight_kg=2.5,
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            last_ordered_day=2,
            historical_cooccurring_skus=["SKU-GASKET-2SS", "SKU-BOLT-KIT8", "SKU-FLANGE-2SS"],
        ),
        CatalogSKU(
            sku_id="SKU-VALVE-DECOY-1",
            vendor_id="VEND-APEX",
            canonical_name="1-inch Brass Needle Valve",
            base_uom=UoM.EA,
            unit_price_cents=4_000,
            unit_weight_kg=0.9,
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            last_ordered_day=80,
            historical_cooccurring_skus=["SKU-TUBE-COPPER", "SKU-FERRULE-1"],
        ),
        CatalogSKU(
            sku_id="SKU-VALVE-DECOY-2",
            vendor_id="VEND-APEX",
            canonical_name="3-inch Cast Iron Check Valve",
            base_uom=UoM.EA,
            unit_price_cents=4_000,
            unit_weight_kg=6.2,
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            last_ordered_day=60,
            historical_cooccurring_skus=["SKU-PIPE-CI3", "SKU-SEAL-CI3"],
        ),
        CatalogSKU(
            sku_id="SKU-VALVE-DECOY-3",
            vendor_id="VEND-APEX",
            canonical_name="Pneumatic Solenoid Relief Valve",
            base_uom=UoM.EA,
            unit_price_cents=4_000,
            unit_weight_kg=1.4,
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            last_ordered_day=45,
            historical_cooccurring_skus=["SKU-COIL-24V", "SKU-AIR-HOSE"],
        ),
        CatalogSKU(
            sku_id="SKU-VALVE-DECOY-4",
            vendor_id="VEND-APEX",
            canonical_name="High Pressure Flange Ball Valve",
            base_uom=UoM.EA,
            unit_price_cents=4_000,
            unit_weight_kg=4.4,
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            last_ordered_day=75,
            historical_cooccurring_skus=["SKU-HP-SEAL", "SKU-STUD-M16"],
        ),
    ]


def run_flagship_scenario() -> dict[str, Any]:
    """
    Execute the complete PO #99 Flagship Story side-by-side on both
    InvarLedgerPipeline and NaiveStartupStackBaseline.

    Exact Integer Story:
    - PO #99: 1,200 ea of "2-inch SS Flow Valve" (SKU-VALVE-2SS @ $40.00/ea, 2.5 kg/ea)
    - Truck 1 (Day 3): 480 good + 24 damaged
    - Truck 2 (Day 10): 360 good (Total verified good supply = 840 ea)
    - Invoice A (PAID, Day 5): Opaque rename "Part #XJ-900", 50 ctn @ $465.60/ctn (3% bulk discount, k*=12 -> 600 ea)
    - Invoice B (OPEN, Day 12):
        * Line 1: "Part #XJ-900", 20 ctn (240 ea) -> hits ALIAS_CACHE_HIT, consumes remaining 240 good units
        * Line 2: Brand-New SKU "Part #XJ-999 2-inch Bronze Pump Valve Assembly" @ $185.00/ea, 14.5 kg -> CREATE_NEW_SKU
        * Shared Fuel Surcharge: $300.00 across PO-99 & PO-104 (where PO-104 has 0 deliveries) -> 100% ($300.00) to PO-99
    - Invoice C (OPEN, Day 18 - FRAUD DOUBLE-BILL):
        * "Part #XJ-900", 10 ctn (120 ea) against PO-99 -> 120 unbacked units caught via CP-SAT IIS DisputeProof!
    - Vision Checks:
        * BOL-TRK1-MESSY: 38 units ($1,520.00) messy ink {"38": 0.44, "33": 0.41, "88": 0.15} -> SELF_HEALED
        * BOL-INVC-FRAUD: Vendor claims 38 missing units ($1,520.00), driver wrote 35 {"35": 0.91, "36": 0.07} -> CONFIRMED_DISCREPANCY_FRAUD
    """
    catalog = build_flagship_catalog()

    oracle = DeterministicBeamOracle(
        document_beams={
            "BOL-TRK1-MESSY": [
                ("38 units short", 0.44),
                ("33 units short", 0.41),
                ("88 units short", 0.15),
            ],
            "BOL-INVC-FRAUD": [
                ("35 damaged short", 0.91),
                ("36 damaged short", 0.07),
                ("85 damaged short", 0.02),
            ],
        }
    )

    contract = CompiledCarrierContract(
        contract_id="CARRIER-APEX-2026",
        vendor_id="VEND-APEX",
        free_detention_hours=2.0,
        standard_hourly_rate_cents=5_000,
        hazmat_hourly_rate_cents=8_500,
        weekend_cap_cents=30_000,
        dock_arrival_grace_mins=15,
    )

    pipeline = InvarLedgerPipeline(
        catalog=catalog,
        vision_oracle=oracle,
        contract=contract,
    )

    # Step 1: Day 5 - Invoice A arrives and is settled/locked as PAID
    inv_a_line = InvoiceLineInput(
        line_id="INV-A-L1",
        invoice_id="INV-A",
        vendor_id="VEND-APEX",
        raw_description="Part #XJ-900",
        uom=UoM.CTN,
        billed_qty=50,
        unit_price_cents=46_560,  # $465.60/ctn = 12 * $40.00 * 0.97 (3% bulk discount)
        gross_weight_kg=31.5,
        tare_weight_kg=1.5,  # net 30.0 kg = 12 * 2.5 kg
        hs_code="8481.80",
        ship_to_facility="PLANT-TX-01",
        gl_account="GL-5100-MRO",
        day_index=5,
        cooccurring_known_skus=["SKU-GASKET-2SS", "SKU-BOLT-KIT8", "SKU-FLANGE-2SS"],
    )

    base_atoms = [
        LedgerAtom(
            atom_id="PO-99-COMMIT",
            atom_type=AtomType.PO_COMMIT,
            vendor_id="VEND-APEX",
            po_id="PO-99",
            doc_id="PO-99",
            canonical_sku_id="SKU-VALVE-2SS",
            qty=1_200,
            amount_cents=4_800_000,
            day_index=1,
        ),
        LedgerAtom(
            atom_id="TRK-1-GOOD",
            atom_type=AtomType.GRN_GOOD,
            vendor_id="VEND-APEX",
            po_id="PO-99",
            doc_id="TRK-1",
            canonical_sku_id="SKU-VALVE-2SS",
            qty=480,
            amount_cents=1_920_000,
            day_index=3,
        ),
        LedgerAtom(
            atom_id="TRK-1-DAMAGED",
            atom_type=AtomType.GRN_DAMAGED,
            vendor_id="VEND-APEX",
            po_id="PO-99",
            doc_id="TRK-1",
            canonical_sku_id="SKU-VALVE-2SS",
            qty=24,
            amount_cents=96_000,
            day_index=3,
        ),
        LedgerAtom(
            atom_id="TRK-2-GOOD",
            atom_type=AtomType.GRN_GOOD,
            vendor_id="VEND-APEX",
            po_id="PO-99",
            doc_id="TRK-2",
            canonical_sku_id="SKU-VALVE-2SS",
            qty=360,
            amount_cents=1_440_000,
            day_index=10,
        ),
        LedgerAtom(
            atom_id="FEE-FUEL-300",
            atom_type=AtomType.SHARED_FEE,
            vendor_id="VEND-APEX",
            candidate_po_ids=["PO-99", "PO-104"],
            doc_id="INV-B",
            qty=1,
            amount_cents=30_000,  # $300.00 shared fuel surcharge
            day_index=12,
        ),
    ]

    # Resolve Invoice A first so it populates the AliasKnowledgeGraph
    inv_a_decision = pipeline.sku_resolver.resolve_line(inv_a_line, update_alias_cache=True)

    inv_a_paid_atom = LedgerAtom(
        atom_id="INV-A-L1",
        atom_type=AtomType.INV_LINE,
        vendor_id="VEND-APEX",
        po_id="PO-99",
        doc_id="INV-A",
        canonical_sku_id=inv_a_decision.matched_sku_id,
        qty=int(inv_a_decision.canonical_qty or 600),
        amount_cents=int((inv_a_decision.canonical_qty or 600) * (inv_a_decision.canonical_unit_price_cents or 3880)),
        day_index=5,
        status=InvoiceStatus.PAID,
    )

    # Lock Invoice A's 600 units (480 from TRK-1-GOOD, 120 from TRK-2-GOOD) into closed ledger
    initial_frozen = [
        FrozenAllocation(
            receipt_atom_id="TRK-1-GOOD",
            invoice_atom_id="INV-A-L1",
            allocated_qty=480,
            locked_at_day=5,
        ),
        FrozenAllocation(
            receipt_atom_id="TRK-2-GOOD",
            invoice_atom_id="INV-A-L1",
            allocated_qty=120,
            locked_at_day=5,
        ),
    ]
    pipeline.flow_engine.reset_ledger(initial_frozen)

    # Step 2: Open Invoices B (Day 12) and C (Day 18) arrive
    open_invoice_lines = [
        InvoiceLineInput(
            line_id="INV-B-L1",
            invoice_id="INV-B",
            vendor_id="VEND-APEX",
            raw_description="Part #XJ-900",
            uom=UoM.CTN,
            billed_qty=20,
            unit_price_cents=46_560,
            gross_weight_kg=31.5,
            tare_weight_kg=1.5,
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            day_index=12,
            cooccurring_known_skus=["SKU-GASKET-2SS", "SKU-BOLT-KIT8"],
        ),
        InvoiceLineInput(
            line_id="INV-B-L2-NEW",
            invoice_id="INV-B",
            vendor_id="VEND-APEX",
            raw_description="3-inch SS Flow Valve Bronze Variant #XJ-999",
            uom=UoM.EA,
            billed_qty=5,
            unit_price_cents=18_500,  # $185.00/ea (brand-new SKU price)
            gross_weight_kg=15.0,
            tare_weight_kg=0.5,  # 14.5 kg/ea (brand-new SKU weight)
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            day_index=12,
            cooccurring_known_skus=["SKU-GASKET-2SS"],
        ),
        InvoiceLineInput(
            line_id="INV-C-L1-FRAUD",
            invoice_id="INV-C",
            vendor_id="VEND-APEX",
            raw_description="Part #XJ-900",
            uom=UoM.CTN,
            billed_qty=10,  # 10 ctn = 120 ea double-bill!
            unit_price_cents=46_560,
            gross_weight_kg=31.5,
            tare_weight_kg=1.5,
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            day_index=18,
            cooccurring_known_skus=["SKU-GASKET-2SS", "SKU-BOLT-KIT8"],
        ),
    ]

    detention_claims = [
        DetentionClaim(
            claim_id="CLAIM-DET-99",
            invoice_id="INV-B",
            vendor_id="VEND-APEX",
            total_dwell_hours=8.0,
            claimed_amount_cents=51_000,  # Claimed $510.00 (6 hrs @ $85/hr) ignoring $300 weekend cap
            is_hazmat=True,
            is_weekend=True,
            arrival_delay_mins=5,
        ),
        DetentionClaim(
            claim_id="CLAIM-FM-100",
            invoice_id="INV-C",
            vendor_id="VEND-APEX",
            total_dwell_hours=12.0,
            claimed_amount_cents=60_000,
            is_hazmat=False,
            is_weekend=False,
            invoked_clause="force_majeure",
        ),
    ]

    vision_tasks = [
        {
            "doc_id": "BOL-TRK1-MESSY",
            "delta_cents": 152_000,  # 38 units @ $40.00
            "unit_price_cents": 4_000,
            "po_qty": 500,
        },
        {
            "doc_id": "BOL-INVC-FRAUD",
            "delta_cents": 152_000,  # Vendor claims 38 units ($1,520.00), driver wrote 35
            "unit_price_cents": 4_000,
            "po_qty": 500,
        },
    ]

    invar_report = pipeline.run(
        invoice_lines=open_invoice_lines,
        base_ledger_atoms=base_atoms + [inv_a_paid_atom],
        invoice_po_map={
            "INV-B-L1": "PO-99",
            "INV-C-L1-FRAUD": "PO-99",
        },
        existing_frozen_allocations=initial_frozen,
        detention_claims=detention_claims,
        vision_tasks=vision_tasks,
    )

    # Also run NaiveStartupStackBaseline on the exact same inputs for side-by-side comparison
    baseline = NaiveStartupStackBaseline(catalog=catalog, blind_oracle=oracle)
    t_b = time.perf_counter()
    baseline_sku_decisions = baseline.sku_matcher.resolve_batch([inv_a_line] + open_invoice_lines)
    all_flow_atoms = base_atoms + [
        inv_a_paid_atom,
        *invar_report.canonicalized_invoice_atoms,
    ]
    baseline_greedy_flags = baseline.reconciler.reconcile_greedy_1to1(all_flow_atoms)
    baseline_unfrozen_flow = baseline.reconciler.reconcile_unfrozen_global_mcmf(
        all_flow_atoms, initial_frozen
    )
    baseline_vision_results = [
        baseline.vision_oracle.verify_with_primed_prompt(
            doc_id=str(t["doc_id"]),
            delta_cents=int(t["delta_cents"]),
            unit_price_cents=int(t["unit_price_cents"]),
            po_qty=t.get("po_qty"),
        )
        for t in vision_tasks
    ]
    baseline_latency_ms = round((time.perf_counter() - t_b) * 1000.0, 3)

    return {
        "catalog": catalog,
        "inv_a_initial_decision": inv_a_decision,
        "initial_frozen_allocations": initial_frozen,
        "invar_report": invar_report,
        "baseline_sku_decisions": baseline_sku_decisions,
        "baseline_greedy_flags": baseline_greedy_flags,
        "baseline_unfrozen_flow": baseline_unfrozen_flow,
        "baseline_vision_results": baseline_vision_results,
        "baseline_latency_ms": baseline_latency_ms,
    }
