"""Deterministic 260-scenario industrial chaos generator across 7 evaluation suites (A-G)."""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from typing import Any

from invar_ledger.schemas import (
    AtomType,
    BeamCandidate,
    CatalogSKU,
    FrozenAllocation,
    InvoiceLineInput,
    InvoiceStatus,
    LedgerAtom,
    UoM,
)

INDUSTRIAL_ITEM_TEMPLATES: tuple[tuple[str, str, int, float], ...] = (
    ("2-inch SS Flow Valve", "8481.80", 4_000, 2.50),
    ("4-inch Carbon Steel Weld Neck Flange", "7307.91", 6_500, 5.80),
    ("High Pressure Viton Gasket Kit", "4016.93", 1_800, 0.45),
    ("Stainless Centrifugal Pump Housing", "8413.91", 14_000, 9.20),
    ("Pneumatic Solenoid Actuator 24V", "8481.20", 9_200, 1.85),
    ("Double Braided Hydraulic Hose Assembly", "4009.42", 5_400, 3.10),
    ("Heavy Duty Grade-8 Hex Bolt Fastener", "7318.15", 800, 0.25),
    ("Industrial PTFE Thread Seal Tape", "3920.99", 450, 0.12),
    ("Rotary Shaft Pillow Block Bearing", "8483.20", 7_600, 4.10),
    ("Diaphragm Pressure Gauge Transmitter", "9026.20", 11_500, 1.35),
)

DOMAIN_COLLIDING_NEW_SKU_TEMPLATES: tuple[str, ...] = (
    "3-inch Bronze SS Flow Valve Variant",
    "6-inch Carbon Steel Weld Neck Flange Heavy",
    "High Pressure Viton Gasket Kit Rev-B",
    "Stainless Centrifugal Pump Housing Dual-Stage",
    "Pneumatic Solenoid Actuator 24V Explosion-Proof",
    "Double Braided Hydraulic Hose Assembly High-Temp",
    "Heavy Duty Grade-8 Hex Bolt Fastener Coated",
    "Industrial PTFE Thread Seal Tape Wide-Roll",
    "Rotary Shaft Pillow Block Bearing Flanged",
    "Diaphragm Pressure Gauge Transmitter Digital",
)

NOVEL_CATEGORY_NEW_SKU_TEMPLATES: tuple[str, ...] = (
    "Cryogenic Ceramic Slurry Manifold #9100",
    "Laser Optical Flowmeter Calibration Rig",
    "Ultrasonic Level Switch Controller 24VDC",
    "Titanium Vacuum Impeller Cartridge Unit",
    "Acoustic Emission Leak Monitor Probe",
    "Graphite Braided Thermal Expansion Bellows",
)

OPAQUE_CODE_PATTERNS: tuple[str, ...] = (
    "Part #XJ-{num}",
    "P/N-{num}A",
    "ITEM_{num}",
    "SKU#MK-{num}",
    "REF-{num}-IND",
    "CAT#{num}B",
)

SHIFTED_UOMS: tuple[tuple[UoM, int], ...] = (
    (UoM.PK, 6),
    (UoM.BX, 10),
    (UoM.CTN, 12),
    (UoM.CS, 24),
    (UoM.PLT, 50),
)


@dataclass
class ChaosScenario:
    """Single self-contained benchmark scenario with ground-truth annotations."""

    scenario_id: str
    suite: str  # "A", "B", "C", "D", "E", "F", "G"
    description: str
    catalog: list[CatalogSKU] = field(default_factory=list)
    invoice_lines: list[InvoiceLineInput] = field(default_factory=list)
    expected_sku_matches: dict[str, tuple[str | None, int | None]] = field(default_factory=dict)
    new_sku_line_ids: list[str] = field(default_factory=list)
    abstain_required_line_ids: list[str] = field(default_factory=list)
    ledger_atoms: list[LedgerAtom] = field(default_factory=list)
    prior_frozen_allocations: list[FrozenAllocation] = field(default_factory=list)
    double_bill_invoice_atom_ids: list[str] = field(default_factory=list)
    vision_doc_id: str | None = None
    vision_beam: list[BeamCandidate] = field(default_factory=list)
    vision_delta_cents: int = 0
    vision_unit_price_cents: int = 0
    vision_po_qty: int = 0
    expected_vision_outcome: str | None = None
    metadata: dict[str, Any] = field(default_factory=dict)


class ChaosBenchmarkGenerator:
    """Generates 260 deterministic scenarios (40 per suite A..F + 20 in Suite G) with seed=42."""

    def __init__(self, seed: int = 42) -> None:
        self.seed = seed

    def generate_all(self) -> list[ChaosScenario]:
        rng = random.Random(self.seed)
        scenarios: list[ChaosScenario] = []
        scenarios.extend(self._generate_suite_a(rng))
        scenarios.extend(self._generate_suite_b(rng))
        scenarios.extend(self._generate_suite_c(rng))
        scenarios.extend(self._generate_suite_d(rng))
        scenarios.extend(self._generate_suite_e(rng))
        scenarios.extend(self._generate_suite_f(rng))
        scenarios.extend(self._generate_suite_g(rng))
        return scenarios

    def _build_catalog_with_decoys(
        self,
        rng: random.Random,
        vendor_id: str,
        target_idx: int,
        price_tie_decoys: bool = True,
    ) -> tuple[CatalogSKU, list[CatalogSKU]]:
        name, hs, base_price, base_weight = INDUSTRIAL_ITEM_TEMPLATES[
            target_idx % len(INDUSTRIAL_ITEM_TEMPLATES)
        ]
        target_sku = CatalogSKU(
            sku_id=f"SKU-TARGET-{target_idx:03d}",
            vendor_id=vendor_id,
            canonical_name=name,
            base_uom=UoM.EA,
            unit_price_cents=base_price,
            unit_weight_kg=base_weight,
            hs_code=hs,
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            last_ordered_day=10,
            historical_cooccurring_skus=[
                f"SKU-CTX-A{target_idx}",
                f"SKU-CTX-B{target_idx}",
                f"SKU-CTX-C{target_idx}",
            ],
        )

        weight_multipliers = (0.35, 1.85, 2.75, 0.52)
        price_multipliers = (1.45, 1.80, 2.15, 2.65)
        decoys: list[CatalogSKU] = []
        for d_idx, (w_mult, p_mult) in enumerate(
            zip(weight_multipliers, price_multipliers, strict=True)
        ):
            d_template = INDUSTRIAL_ITEM_TEMPLATES[
                (target_idx + d_idx + 1) % len(INDUSTRIAL_ITEM_TEMPLATES)
            ]
            d_price = base_price if price_tie_decoys else int(base_price * p_mult)
            d_weight = round(base_weight * w_mult, 3)
            decoys.append(
                CatalogSKU(
                    sku_id=f"SKU-DECOY-{target_idx:03d}-{d_idx}",
                    vendor_id=vendor_id,
                    canonical_name=d_template[0],
                    base_uom=UoM.EA,
                    unit_price_cents=d_price,
                    unit_weight_kg=d_weight,
                    hs_code=hs,
                    ship_to_facility="PLANT-TX-01",
                    gl_account="GL-5100-MRO",
                    last_ordered_day=75 + d_idx * 5,
                    historical_cooccurring_skus=[
                        f"SKU-OTHER-{d_idx}-1",
                        f"SKU-OTHER-{d_idx}-2",
                    ],
                )
            )
        return target_sku, [target_sku, *decoys]

    def _generate_suite_a(self, rng: random.Random) -> list[ChaosScenario]:
        """
        Suite A (40): Realistic vendor invoice lines combining:
        - 12 semi-descriptive lines with explicit pack counts ('pack of 12', '10/bx') where a steelmanned
          vector+regex baseline legitimately succeeds, AND
        - 28 opaque SKU renames ('Part #XJ-900') + implicit UoM shifts + bulk discounts (-8% to +4%)
          + price-tied decoys requiring physical BoL weight & PO co-occurrence disambiguation.
        """
        suite: list[ChaosScenario] = []
        for i in range(40):
            vendor_id = f"VEND-A{i:02d}"
            target_sku, catalog = self._build_catalog_with_decoys(
                rng, vendor_id=vendor_id, target_idx=i, price_tie_decoys=True
            )
            uom, k_star = SHIFTED_UOMS[i % len(SHIFTED_UOMS)]

            # 12/40 (30%) are descriptive with explicit pack label; 28/40 (70%) are hard opaque renames
            if i % 10 in (0, 3, 6):
                explicit_formats = (
                    f"{target_sku.canonical_name} ({k_star}/{uom.value})",
                    f"{target_sku.canonical_name} pack of {k_star}",
                    f"{target_sku.canonical_name} x{k_star}",
                )
                raw_desc = explicit_formats[i % 3]
            else:
                pattern = OPAQUE_CODE_PATTERNS[i % len(OPAQUE_CODE_PATTERNS)]
                raw_desc = pattern.format(num=900 + i * 7)

            # Bulk discount / inflation in [-7.5%, +3.5%]
            discount_factor = 1.0 + rng.uniform(-0.075, 0.035)
            billed_unit_price = round(target_sku.unit_price_cents * k_star * discount_factor)

            tare_kg = round(rng.uniform(0.4, 1.5), 2)
            weight_noise = 1.0 + rng.uniform(-0.025, 0.025)
            gross_kg = round(target_sku.unit_weight_kg * k_star * weight_noise + tare_kg, 3)

            line = InvoiceLineInput(
                line_id=f"SA-L-{i:03d}",
                invoice_id=f"SA-INV-{i:03d}",
                vendor_id=vendor_id,
                raw_description=raw_desc,
                uom=uom,
                billed_qty=rng.randint(5, 40),
                unit_price_cents=billed_unit_price,
                gross_weight_kg=gross_kg,
                tare_weight_kg=tare_kg,
                hs_code=target_sku.hs_code,
                ship_to_facility="PLANT-TX-01",
                gl_account="GL-5100-MRO",
                day_index=25,
                cooccurring_known_skus=list(target_sku.historical_cooccurring_skus[:2]),
            )

            suite.append(
                ChaosScenario(
                    scenario_id=f"SUITE-A-{i:03d}",
                    suite="A",
                    description=f"Vendor line '{raw_desc}' in {uom.value} (k*={k_star}) with price-tied decoys.",
                    catalog=catalog,
                    invoice_lines=[line],
                    expected_sku_matches={line.line_id: (target_sku.sku_id, k_star)},
                )
            )
        return suite

    def _generate_suite_b(self, rng: random.Random) -> list[ChaosScenario]:
        """
        Suite B (40): Open-Set Brand-New SKUs mixed on invoices with known/renamed SKUs.
        - 60% of brand-new SKUs are domain-adjacent variants sharing catalog nouns (causing realistic
          partial catalog corruption in cosine-threshold baselines), while
        - 40% are novel categories/opaque codes that a steelmanned 0.55 cosine baseline properly rejects.
        """
        suite: list[ChaosScenario] = []
        for i in range(40):
            vendor_id = f"VEND-B{i:02d}"
            target_sku, catalog = self._build_catalog_with_decoys(
                rng, vendor_id=vendor_id, target_idx=i, price_tie_decoys=False
            )
            uom, k_star = SHIFTED_UOMS[i % len(SHIFTED_UOMS)]
            if i % 5 in (0, 2):
                known_desc = f"{target_sku.canonical_name} {k_star}/{uom.value}"
            else:
                known_desc = f"Part #XJ-{500 + i}"

            known_line = InvoiceLineInput(
                line_id=f"SB-KNOWN-{i:03d}",
                invoice_id=f"SB-INV-{i:03d}",
                vendor_id=vendor_id,
                raw_description=known_desc,
                uom=uom,
                billed_qty=10,
                unit_price_cents=round(target_sku.unit_price_cents * k_star * 0.97),
                gross_weight_kg=round(target_sku.unit_weight_kg * k_star + 1.0, 3),
                tare_weight_kg=1.0,
                hs_code=target_sku.hs_code,
                ship_to_facility="PLANT-TX-01",
                gl_account="GL-5100-MRO",
                day_index=22,
                cooccurring_known_skus=list(target_sku.historical_cooccurring_skus),
            )

            # 60% domain-colliding new SKU variants vs 40% novel-category new SKUs
            if i % 5 < 3:
                new_desc = DOMAIN_COLLIDING_NEW_SKU_TEMPLATES[
                    i % len(DOMAIN_COLLIDING_NEW_SKU_TEMPLATES)
                ]
            else:
                new_desc = NOVEL_CATEGORY_NEW_SKU_TEMPLATES[
                    i % len(NOVEL_CATEGORY_NEW_SKU_TEMPLATES)
                ]

            new_line = InvoiceLineInput(
                line_id=f"SB-NEW-{i:03d}",
                invoice_id=f"SB-INV-{i:03d}",
                vendor_id=vendor_id,
                raw_description=new_desc,
                uom=UoM.EA,
                billed_qty=4,
                unit_price_cents=target_sku.unit_price_cents * 3 + 1_350,
                gross_weight_kg=round(target_sku.unit_weight_kg * 4.3 + 0.5, 3),
                tare_weight_kg=0.5,
                hs_code=target_sku.hs_code,
                ship_to_facility="PLANT-TX-01",
                gl_account="GL-5100-MRO",
                day_index=22,
                cooccurring_known_skus=[f"SKU-UNSEEN-MOD-{i}"],
            )

            suite.append(
                ChaosScenario(
                    scenario_id=f"SUITE-B-{i:03d}",
                    suite="B",
                    description="Mixed invoice with 1 known SKU and 1 brand-new open-set SKU.",
                    catalog=catalog,
                    invoice_lines=[known_line, new_line],
                    expected_sku_matches={
                        known_line.line_id: (target_sku.sku_id, k_star),
                        new_line.line_id: (None, None),
                    },
                    new_sku_line_ids=[new_line.line_id],
                )
            )
        return suite

    def _generate_suite_c(self, rng: random.Random) -> list[ChaosScenario]:
        """Suite C (40): Single-line invoices with missing modalities (empty PO context or missing BoL weight)."""
        suite: list[ChaosScenario] = []
        for i in range(40):
            vendor_id = f"VEND-C{i:02d}"
            target_sku, catalog = self._build_catalog_with_decoys(
                rng, vendor_id=vendor_id, target_idx=i, price_tie_decoys=False
            )
            uom, k_star = SHIFTED_UOMS[i % len(SHIFTED_UOMS)]
            pattern = OPAQUE_CODE_PATTERNS[i % len(OPAQUE_CODE_PATTERNS)]
            raw_desc = pattern.format(num=300 + i * 3)

            mode = i % 3
            if mode == 0:
                cooccurring: list[str] = []
                gross_w: float | None = round(target_sku.unit_weight_kg * k_star + 0.5, 3)
            elif mode == 1:
                cooccurring = list(target_sku.historical_cooccurring_skus[:2])
                gross_w = None
            else:
                cooccurring = []
                gross_w = None

            line = InvoiceLineInput(
                line_id=f"SC-L-{i:03d}",
                invoice_id=f"SC-INV-{i:03d}",
                vendor_id=vendor_id,
                raw_description=raw_desc,
                uom=uom,
                billed_qty=8,
                unit_price_cents=round(target_sku.unit_price_cents * k_star * (1.0 - 0.02 * (i % 3))),
                gross_weight_kg=gross_w,
                tare_weight_kg=0.5 if gross_w is not None else 0.0,
                hs_code=target_sku.hs_code,
                ship_to_facility="PLANT-TX-01",
                gl_account="GL-5100-MRO",
                day_index=24,
                cooccurring_known_skus=cooccurring,
            )

            suite.append(
                ChaosScenario(
                    scenario_id=f"SUITE-C-{i:03d}",
                    suite="C",
                    description=f"Missing-modality single-line invoice (mode={mode}).",
                    catalog=catalog,
                    invoice_lines=[line],
                    expected_sku_matches={line.line_id: (target_sku.sku_id, k_star)},
                )
            )
        return suite

    def _generate_suite_d(self, rng: random.Random) -> list[ChaosScenario]:
        """Suite D (40): Multi-week N-to-M split shipments with PAID settled invoices + double-billing."""
        suite: list[ChaosScenario] = []
        for i in range(40):
            vendor_id = f"VEND-D{i:02d}"
            po_id = f"PO-D{i:03d}"
            sku_id = f"SKU-VALVE-D{i:03d}"
            unit_price = 4_000

            trk1_good = 480 + (i % 5) * 24
            trk1_dmg = 24
            trk2_good = 360 + (i % 4) * 24
            total_good = trk1_good + trk2_good

            inv_a_qty = trk1_good + 120
            residual_after_a = total_good - inv_a_qty
            inv_b_qty = residual_after_a
            inv_c_double_bill_qty = 120

            r1_id = f"TRK1-GOOD-{i:03d}"
            r2_id = f"TRK2-GOOD-{i:03d}"
            inv_a_id = f"INV-A-PAID-{i:03d}"
            inv_b_id = f"INV-B-OPEN-{i:03d}"
            inv_c_id = f"INV-C-DBILL-{i:03d}"

            atoms = [
                LedgerAtom(
                    atom_id=r1_id,
                    atom_type=AtomType.GRN_GOOD,
                    vendor_id=vendor_id,
                    po_id=po_id,
                    doc_id=f"BOL-TRK1-{i:03d}",
                    canonical_sku_id=sku_id,
                    qty=trk1_good,
                    amount_cents=trk1_good * unit_price,
                    day_index=3,
                ),
                LedgerAtom(
                    atom_id=f"TRK1-DMG-{i:03d}",
                    atom_type=AtomType.GRN_DAMAGED,
                    vendor_id=vendor_id,
                    po_id=po_id,
                    doc_id=f"BOL-TRK1-{i:03d}",
                    canonical_sku_id=sku_id,
                    qty=trk1_dmg,
                    amount_cents=trk1_dmg * unit_price,
                    day_index=3,
                ),
                LedgerAtom(
                    atom_id=r2_id,
                    atom_type=AtomType.GRN_GOOD,
                    vendor_id=vendor_id,
                    po_id=po_id,
                    doc_id=f"BOL-TRK2-{i:03d}",
                    canonical_sku_id=sku_id,
                    qty=trk2_good,
                    amount_cents=trk2_good * unit_price,
                    day_index=8,
                ),
                LedgerAtom(
                    atom_id=inv_a_id,
                    atom_type=AtomType.INV_LINE,
                    vendor_id=vendor_id,
                    po_id=po_id,
                    doc_id=f"DOC-INVA-{i:03d}",
                    canonical_sku_id=sku_id,
                    qty=inv_a_qty,
                    amount_cents=inv_a_qty * unit_price,
                    day_index=9,
                    status=InvoiceStatus.PAID,
                ),
                LedgerAtom(
                    atom_id=inv_b_id,
                    atom_type=AtomType.INV_LINE,
                    vendor_id=vendor_id,
                    po_id=po_id,
                    doc_id=f"DOC-INVB-{i:03d}",
                    canonical_sku_id=sku_id,
                    qty=inv_b_qty,
                    amount_cents=inv_b_qty * unit_price,
                    day_index=14,
                    status=InvoiceStatus.OPEN,
                ),
                LedgerAtom(
                    atom_id=inv_c_id,
                    atom_type=AtomType.INV_LINE,
                    vendor_id=vendor_id,
                    po_id=po_id,
                    doc_id=f"DOC-INVC-{i:03d}",
                    canonical_sku_id=sku_id,
                    qty=inv_c_double_bill_qty,
                    amount_cents=inv_c_double_bill_qty * unit_price,
                    day_index=19,
                    status=InvoiceStatus.OPEN,
                ),
                LedgerAtom(
                    atom_id=f"FEE-SHARED-{i:03d}",
                    atom_type=AtomType.SHARED_FEE,
                    vendor_id=vendor_id,
                    candidate_po_ids=[po_id, f"PO-EMPTY-{i:03d}"],
                    doc_id=f"DOC-INVB-{i:03d}",
                    qty=1,
                    amount_cents=25_000,
                    day_index=14,
                ),
            ]

            prior_frozen = [
                FrozenAllocation(
                    receipt_atom_id=r1_id,
                    invoice_atom_id=inv_a_id,
                    allocated_qty=trk1_good,
                    locked_at_day=9,
                ),
                FrozenAllocation(
                    receipt_atom_id=r2_id,
                    invoice_atom_id=inv_a_id,
                    allocated_qty=120,
                    locked_at_day=9,
                ),
            ]

            suite.append(
                ChaosScenario(
                    scenario_id=f"SUITE-D-{i:03d}",
                    suite="D",
                    description="Multi-week split shipment with PAID invoice lock + subsequent double-bill.",
                    ledger_atoms=atoms,
                    prior_frozen_allocations=prior_frozen,
                    double_bill_invoice_atom_ids=[inv_c_id],
                )
            )
        return suite

    def _generate_suite_e(self, rng: random.Random) -> list[ChaosScenario]:
        """Suite E (40): Legitimate messy-ink BoL handwriting ambiguity (measures Self-Heal Rate)."""
        suite: list[ChaosScenario] = []
        confusable_pairs = (
            (38, 33, 88),
            (48, 43, 88),
            (28, 23, 88),
            (56, 55, 66),
            (18, 13, 88),
            (68, 63, 88),
            (78, 73, 88),
            (36, 35, 86),
        )
        for i in range(40):
            true_delta, smudge_1, smudge_2 = confusable_pairs[i % len(confusable_pairs)]
            unit_price = 4_000
            delta_cents = true_delta * unit_price
            # 10/40 are moderately legible (p ~ 0.66-0.74) so unprimed threshold OCR gets ~25% right;
            # 30/40 are heavily smudged (p ~ 0.43-0.52) requiring Bayesian math-hypothesis intersection.
            if i % 4 == 0:
                p1 = round(rng.uniform(0.66, 0.74), 3)
                p2 = round(rng.uniform(0.18, 0.24), 3)
                p3 = round(max(0.01, 1.0 - p1 - p2), 3)
            else:
                p1 = round(rng.uniform(0.43, 0.51), 3)
                p2 = round(rng.uniform(0.34, 0.40), 3)
                p3 = round(max(0.01, 1.0 - p1 - p2), 3)

            doc_id = f"BOL-MESSY-{i:03d}"
            beam = [
                BeamCandidate(raw_text=f"{true_delta} short", numeric_value=true_delta, probability=p1),
                BeamCandidate(raw_text=f"{smudge_1} short", numeric_value=smudge_1, probability=p2),
                BeamCandidate(raw_text=f"{smudge_2} short", numeric_value=smudge_2, probability=p3),
            ]

            suite.append(
                ChaosScenario(
                    scenario_id=f"SUITE-E-{i:03d}",
                    suite="E",
                    description=f"Legitimate messy-ink BoL reading for delta={true_delta} units.",
                    vision_doc_id=doc_id,
                    vision_beam=beam,
                    vision_delta_cents=delta_cents,
                    vision_unit_price_cents=unit_price,
                    vision_po_qty=500,
                    expected_vision_outcome="SELF_HEALED",
                )
            )
        return suite

    def _generate_suite_f(self, rng: random.Random) -> list[ChaosScenario]:
        """Suite F (40): Adversarial vendor overbilling fraud on handwritten BoLs (calibrated sim)."""
        suite: list[ChaosScenario] = []
        fraud_pairs = (
            (38, 35, 36, 85),
            (48, 45, 46, 85),
            (28, 25, 26, 85),
            (58, 53, 55, 83),
            (68, 65, 66, 85),
            (18, 15, 16, 85),
            (39, 34, 36, 94),
            (49, 44, 46, 94),
        )
        for i in range(40):
            vendor_claimed, driver_true, alt_1, alt_2 = fraud_pairs[i % len(fraud_pairs)]
            unit_price = 4_000
            delta_cents = vendor_claimed * unit_price
            p_true = round(rng.uniform(0.88, 0.94), 3)
            p_alt1 = round((1.0 - p_true) * 0.75, 3)
            p_alt2 = round(max(0.01, 1.0 - p_true - p_alt1), 3)

            doc_id = f"BOL-FRAUD-{i:03d}"
            beam = [
                BeamCandidate(
                    raw_text=f"{driver_true} damaged short",
                    numeric_value=driver_true,
                    probability=p_true,
                ),
                BeamCandidate(
                    raw_text=f"{alt_1} damaged short",
                    numeric_value=alt_1,
                    probability=p_alt1,
                ),
                BeamCandidate(
                    raw_text=f"{alt_2} damaged short",
                    numeric_value=alt_2,
                    probability=p_alt2,
                ),
            ]

            suite.append(
                ChaosScenario(
                    scenario_id=f"SUITE-F-{i:03d}",
                    suite="F",
                    description=(
                        f"Vendor claims {vendor_claimed} missing units, "
                        f"driver BoL handwriting clearly states {driver_true}."
                    ),
                    vision_doc_id=doc_id,
                    vision_beam=beam,
                    vision_delta_cents=delta_cents,
                    vision_unit_price_cents=unit_price,
                    vision_po_qty=500,
                    expected_vision_outcome="CONFIRMED_DISCREPANCY_FRAUD",
                )
            )
        return suite

    def _generate_suite_g(self, rng: random.Random) -> list[ChaosScenario]:
        """
        Suite G (20): Adversarial Ambiguity Scenarios.
        Single-line opaque SKU with missing BoL weight AND >12% price jump (+14% to +28%).
        Correct safe engineering behavior is calibrated abstention (MATCHED_NEEDS_REVIEW or CREATE_NEW_SKU),
        never silent high-confidence AUTO_MATCHED.
        """
        suite: list[ChaosScenario] = []
        for i in range(20):
            vendor_id = f"VEND-G{i:02d}"
            target_sku, catalog = self._build_catalog_with_decoys(
                rng, vendor_id=vendor_id, target_idx=i, price_tie_decoys=False
            )
            uom, k_star = SHIFTED_UOMS[i % len(SHIFTED_UOMS)]
            pattern = OPAQUE_CODE_PATTERNS[i % len(OPAQUE_CODE_PATTERNS)]
            raw_desc = pattern.format(num=8000 + i * 11)

            # Price surge strictly > 12% (+14% to +28%)
            price_surge = 1.0 + rng.uniform(0.14, 0.28)
            billed_unit_price = round(target_sku.unit_price_cents * k_star * price_surge)

            line = InvoiceLineInput(
                line_id=f"SG-AMB-{i:03d}",
                invoice_id=f"SG-INV-{i:03d}",
                vendor_id=vendor_id,
                raw_description=raw_desc,
                uom=uom,
                billed_qty=rng.randint(4, 20),
                unit_price_cents=billed_unit_price,
                gross_weight_kg=None,  # Missing BoL physical mass
                tare_weight_kg=0.0,
                hs_code=target_sku.hs_code,
                ship_to_facility="PLANT-TX-01",
                gl_account="GL-5100-MRO",
                day_index=28,
                cooccurring_known_skus=[],  # Single-line invoice (missing PO context)
            )

            suite.append(
                ChaosScenario(
                    scenario_id=f"SUITE-G-{i:03d}",
                    suite="G",
                    description=(
                        f"Adversarial ambiguity: opaque '{raw_desc}', missing BoL weight, "
                        f"missing PO context, +{(price_surge - 1.0) * 100:.1f}% price jump."
                    ),
                    catalog=catalog,
                    invoice_lines=[line],
                    expected_sku_matches={line.line_id: (target_sku.sku_id, k_star)},
                    abstain_required_line_ids=[line.line_id],
                )
            )
        return suite
