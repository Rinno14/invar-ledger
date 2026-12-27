"""Strict Pydantic v2 domain schemas for InvarLedger 3-way reconciliation."""

from __future__ import annotations

from enum import Enum

from pydantic import BaseModel, ConfigDict, Field


class UoM(str, Enum):
    """Units of Measure with strict partial ordering from atomic unit to pallet."""

    EA = "ea"
    PK = "pk"
    BX = "bx"
    CTN = "ctn"
    CS = "cs"
    PLT = "plt"


UOM_RANK: dict[UoM, int] = {
    UoM.EA: 0,
    UoM.PK: 1,
    UoM.BX: 2,
    UoM.CTN: 3,
    UoM.CS: 4,
    UoM.PLT: 5,
}


class InvoiceStatus(str, Enum):
    """Lifecycle status of an invoice in the financial ledger."""

    OPEN = "OPEN"
    PAID = "PAID"
    DISPUTED = "DISPUTED"


class AtomType(str, Enum):
    """Types of physical or financial ledger entries."""

    PO_COMMIT = "PO_COMMIT"
    GRN_GOOD = "GRN_GOOD"
    GRN_DAMAGED = "GRN_DAMAGED"
    INV_LINE = "INV_LINE"
    SHARED_FEE = "SHARED_FEE"


class SKUAction(str, Enum):
    """Resolution action decided by Layer 1 Multi-Invariant SKU Resolver."""

    ALIAS_CACHE_HIT = "ALIAS_CACHE_HIT"
    AUTO_MATCHED = "AUTO_MATCHED"
    MATCHED_NEEDS_REVIEW = "MATCHED_NEEDS_REVIEW"
    CREATE_NEW_SKU = "CREATE_NEW_SKU"


class VisionVerdict(str, Enum):
    """Verdict emitted by Layer 3 Anti-Sycophancy Blind-Beam Vision Arbiter."""

    SELF_HEALED = "SELF_HEALED"
    CONFIRMED_DISCREPANCY_FRAUD = "CONFIRMED_DISCREPANCY_FRAUD"
    HUMAN_ESCALATION = "HUMAN_ESCALATION"


class ContractVerdict(str, Enum):
    """Deterministic or advisory outcome from the Compiled Carrier Contract DSL."""

    APPROVED_DETERMINISTIC = "APPROVED_DETERMINISTIC"
    REJECTED_DETERMINISTIC = "REJECTED_DETERMINISTIC"
    NON_COMPILABLE_ADVISORY = "NON_COMPILABLE_ADVISORY"


class StrictDomainModel(BaseModel):
    """Base model forbidding unexpected fields."""

    model_config = ConfigDict(extra="forbid")


class CatalogSKU(StrictDomainModel):
    """Canonical enterprise catalog item definition."""

    sku_id: str
    vendor_id: str
    canonical_name: str
    base_uom: UoM
    unit_price_cents: int = Field(gt=0)
    unit_weight_kg: float = Field(gt=0.0)
    hs_code: str | None = None
    ship_to_facility: str
    gl_account: str
    last_ordered_day: int = 0
    historical_cooccurring_skus: list[str] = Field(default_factory=list)


class InvoiceLineInput(StrictDomainModel):
    """Raw incoming vendor invoice line item requiring SKU resolution and UoM scaling."""

    line_id: str
    invoice_id: str
    vendor_id: str
    raw_description: str
    uom: UoM
    billed_qty: int = Field(gt=0)
    unit_price_cents: int = Field(gt=0)
    gross_weight_kg: float | None = None
    tare_weight_kg: float = 0.0
    hs_code: str | None = None
    ship_to_facility: str
    gl_account: str
    day_index: int
    cooccurring_known_skus: list[str] = Field(default_factory=list)


class SKUMatchDecision(StrictDomainModel):
    """Explainable decision record output by Layer 1 SKU & UoM resolver."""

    line_id: str
    raw_description: str
    action: SKUAction
    matched_sku_id: str | None = None
    scale_k: int | None = None
    canonical_qty: int | None = None
    canonical_unit_price_cents: int | None = None
    confidence: float
    alpha_text: float
    modality_scores: dict[str, float] = Field(default_factory=dict)
    active_modalities: list[str] = Field(default_factory=list)
    rationale: str


class LedgerAtom(StrictDomainModel):
    """Canonicalized node in the temporal physical/financial flow network."""

    atom_id: str
    atom_type: AtomType
    vendor_id: str
    po_id: str | None = None
    candidate_po_ids: list[str] = Field(default_factory=list)
    doc_id: str
    canonical_sku_id: str | None = None
    qty: int = 0
    amount_cents: int = 0
    day_index: int
    status: InvoiceStatus = InvoiceStatus.OPEN


class FrozenAllocation(BaseModel):
    """Immutable closed-ledger allocation locking receipt capacity to a PAID invoice."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    receipt_atom_id: str
    invoice_atom_id: str
    allocated_qty: int = Field(gt=0)
    locked_at_day: int


class DisputeProof(StrictDomainModel):
    """Minimal Unsatisfiable Core (IIS) mathematical dispute certificate."""

    invoice_id: str
    po_id: str
    canonical_sku_id: str
    overbilled_qty: int
    overbilled_amount_cents: int
    iis_conflicting_atoms: list[str]
    settled_allocations_cited: list[FrozenAllocation]
    remaining_receipt_capacity: int
    human_summary: str


class FlowReconciliationResult(StrictDomainModel):
    """Output of Layer 2 Immutable Temporal Flow & CP-SAT IIS Dispute Engine."""

    new_allocations: list[FrozenAllocation]
    frozen_allocations_preserved: int
    unbacked_invoice_deltas: dict[str, int]
    shared_fee_allocations: dict[str, dict[str, int]]
    dispute_proofs: list[DisputeProof]
    ledger_mutation_violations: int
    solve_time_ms: float
    damaged_rma_units: dict[str, int] = Field(default_factory=dict)


class BeamCandidate(StrictDomainModel):
    """Single blind OCR/VLM beam reading candidate with token probability."""

    raw_text: str
    numeric_value: int | None = None
    probability: float = Field(ge=0.0, le=1.0)


class VisionVerificationResult(StrictDomainModel):
    """Output of Layer 3 Anti-Sycophancy Blind-Beam Vision Arbiter."""

    doc_id: str
    roi_box: str
    solver_hypotheses: list[int]
    blind_beam: list[BeamCandidate]
    verdict: VisionVerdict
    resolved_value: int | None = None
    joint_posterior: float
    rationale: str
