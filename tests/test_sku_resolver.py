"""Unit tests for Layer 1: Zero-Shot Multi-Invariant Opaque SKU & UoM Discovery."""

from __future__ import annotations

import time

import pytest

from invar_ledger.pipeline import build_flagship_catalog
from invar_ledger.schemas import InvoiceLineInput, SKUAction, UoM
from invar_ledger.sku_resolver import (
    MultiInvariantSKUResolver,
    compute_opaque_text_gate,
)


def test_opaque_text_gate_separation() -> None:
    """Opaque vendor codes must yield alpha_text < 0.1 while descriptive names yield high alpha_text."""
    alpha_opaque = compute_opaque_text_gate("Part #XJ-900")
    alpha_pn = compute_opaque_text_gate("P/N-442A")
    alpha_item = compute_opaque_text_gate("ITEM_881")
    alpha_rich = compute_opaque_text_gate("2-inch SS Flow Valve Stainless Steel")

    assert alpha_opaque < 0.10
    assert alpha_pn < 0.10
    assert alpha_item < 0.10
    assert alpha_rich >= 0.75


def test_opaque_xj900_resolves_with_uom_factorization() -> None:
    """Opaque #XJ-900 @ $465.60/ctn (3% bulk discount) resolves to 2-inch SS Flow Valve @ $40/ea with k*=12."""
    catalog = build_flagship_catalog()
    resolver = MultiInvariantSKUResolver(catalog=catalog)

    line = InvoiceLineInput(
        line_id="L-XJ900",
        invoice_id="INV-100",
        vendor_id="VEND-APEX",
        raw_description="Part #XJ-900",
        uom=UoM.CTN,
        billed_qty=50,
        unit_price_cents=46_560,  # $465.60/ctn (3% discount off 12 * $40.00 = $480.00)
        gross_weight_kg=31.5,
        tare_weight_kg=1.5,  # Net 30.0 kg = 12 * 2.5 kg
        hs_code="8481.80",
        ship_to_facility="PLANT-TX-01",
        gl_account="GL-5100-MRO",
        day_index=5,
        cooccurring_known_skus=["SKU-GASKET-2SS", "SKU-BOLT-KIT8", "SKU-FLANGE-2SS"],
    )

    decision = resolver.resolve_line(line)
    assert decision.alpha_text < 0.10
    assert decision.matched_sku_id == "SKU-VALVE-2SS"
    assert decision.scale_k == 12
    assert decision.canonical_qty == 600
    assert decision.canonical_unit_price_cents == 3_880
    assert decision.action == SKUAction.AUTO_MATCHED
    assert decision.confidence >= 0.88


def test_five_price_tied_valves_disambiguated_by_weight_and_po_context() -> None:
    """5 different $40/ea valves are accurately disambiguated via BoL physical weight + PO co-occurrence."""
    catalog = build_flagship_catalog()
    assert len(catalog) == 5
    assert all(sku.unit_price_cents == 4_000 for sku in catalog)

    resolver = MultiInvariantSKUResolver(catalog=catalog)

    for idx, target_sku in enumerate(catalog):
        k_pack = 10
        line = InvoiceLineInput(
            line_id=f"L-TIE-{idx}",
            invoice_id=f"INV-TIE-{idx}",
            vendor_id="VEND-APEX",
            raw_description=f"SKU#MK-{700 + idx}",
            uom=UoM.BX,
            billed_qty=4,
            unit_price_cents=40_000,  # 10 * $40.00
            gross_weight_kg=target_sku.unit_weight_kg * k_pack + 0.5,
            tare_weight_kg=0.5,
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            day_index=90,
            cooccurring_known_skus=list(target_sku.historical_cooccurring_skus),
        )
        decision = resolver.resolve_line(line, update_alias_cache=False)
        assert decision.matched_sku_id == target_sku.sku_id
        assert decision.scale_k == k_pack


def test_open_set_rejection_two_brand_new_skus_same_invoice() -> None:
    """2 brand-new SKUs on the same invoice BOTH resolve to CREATE_NEW_SKU via M dedicated dummy columns."""
    catalog = build_flagship_catalog()
    resolver = MultiInvariantSKUResolver(catalog=catalog)

    lines = [
        InvoiceLineInput(
            line_id="L-NEW-1",
            invoice_id="INV-OPENSET",
            vendor_id="VEND-APEX",
            raw_description="Part #XJ-991 Custom Titanium Cryogenic Pump",
            uom=UoM.EA,
            billed_qty=2,
            unit_price_cents=31_500,
            gross_weight_kg=19.4,
            tare_weight_kg=0.4,
            hs_code="8413.70",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            day_index=15,
            cooccurring_known_skus=[],
        ),
        InvoiceLineInput(
            line_id="L-NEW-2",
            invoice_id="INV-OPENSET",
            vendor_id="VEND-APEX",
            raw_description="Part #XJ-992 Ceramic Lined Slurry Manifold",
            uom=UoM.EA,
            billed_qty=3,
            unit_price_cents=74_200,
            gross_weight_kg=42.0,
            tare_weight_kg=1.0,
            hs_code="8481.80",
            ship_to_facility="PLANT-TX-01",
            gl_account="GL-5100-MRO",
            day_index=15,
            cooccurring_known_skus=[],
        ),
    ]

    decisions = resolver.resolve_batch(lines)
    assert len(decisions) == 2
    assert decisions[0].action == SKUAction.CREATE_NEW_SKU
    assert decisions[0].matched_sku_id is None
    assert decisions[1].action == SKUAction.CREATE_NEW_SKU
    assert decisions[1].matched_sku_id is None


def test_missing_modality_renormalization_and_uncertainty_haircut() -> None:
    """Single-line invoice with gross_weight_kg=None renormalizes weights to 1.0 and applies uncertainty haircut."""
    catalog = [build_flagship_catalog()[0]]
    resolver = MultiInvariantSKUResolver(catalog=catalog)

    single_line = InvoiceLineInput(
        line_id="L-SINGLE-MISSING",
        invoice_id="INV-SINGLE",
        vendor_id="VEND-APEX",
        raw_description="Part #XJ-900",
        uom=UoM.CTN,
        billed_qty=10,
        unit_price_cents=48_000,  # Exact 12 * $40.00
        gross_weight_kg=None,  # Missing BoL weight
        hs_code="8481.80",
        ship_to_facility="PLANT-TX-01",
        gl_account="GL-5100-MRO",
        day_index=15,
        cooccurring_known_skus=[],  # Missing PO context (single-line invoice)
    )

    ev = resolver.evaluate_candidate(single_line, catalog[0])
    assert "bol_weight" not in ev.active_modalities
    assert "po_context" not in ev.active_modalities
    assert "text" not in ev.active_modalities
    assert set(ev.active_modalities) == {"price_ratio", "temporal"}
    assert pytest.approx(sum(ev.normalized_weights.values()), abs=1e-9) == 1.0
    assert ev.strong_invariant_count == 1
    assert ev.uncertainty_haircut_applied is True

    decision = resolver.resolve_line(single_line)
    assert decision.matched_sku_id == "SKU-VALVE-2SS"
    assert decision.scale_k == 12
    assert decision.action == SKUAction.MATCHED_NEEDS_REVIEW


def test_alias_knowledge_graph_sub_millisecond_cache_hit() -> None:
    """Second occurrence of a promoted alias hits ALIAS_CACHE_HIT in <1ms."""
    catalog = build_flagship_catalog()
    resolver = MultiInvariantSKUResolver(catalog=catalog)

    line1 = InvoiceLineInput(
        line_id="L-FIRST",
        invoice_id="INV-1",
        vendor_id="VEND-APEX",
        raw_description="Part #XJ-900",
        uom=UoM.CTN,
        billed_qty=25,
        unit_price_cents=46_560,
        gross_weight_kg=31.5,
        tare_weight_kg=1.5,
        hs_code="8481.80",
        ship_to_facility="PLANT-TX-01",
        gl_account="GL-5100-MRO",
        day_index=5,
        cooccurring_known_skus=["SKU-GASKET-2SS", "SKU-BOLT-KIT8", "SKU-FLANGE-2SS"],
    )
    first_dec = resolver.resolve_line(line1, update_alias_cache=True)
    assert first_dec.action == SKUAction.AUTO_MATCHED

    line2 = InvoiceLineInput(
        line_id="L-SECOND",
        invoice_id="INV-2",
        vendor_id="VEND-APEX",
        raw_description="  part #xj-900 ",
        uom=UoM.CTN,
        billed_qty=10,
        unit_price_cents=46_560,
        gross_weight_kg=None,
        hs_code="8481.80",
        ship_to_facility="PLANT-TX-01",
        gl_account="GL-5100-MRO",
        day_index=12,
        cooccurring_known_skus=[],
    )
    t0 = time.perf_counter()
    second_dec = resolver.resolve_line(line2)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0

    assert second_dec.action == SKUAction.ALIAS_CACHE_HIT
    assert second_dec.matched_sku_id == "SKU-VALVE-2SS"
    assert second_dec.scale_k == 12
    assert second_dec.canonical_qty == 120
    assert elapsed_ms < 1.0


def test_steelmanned_baseline_regex_pack_parser_and_realistic_threshold() -> None:
    """Steelmanned NaiveVectorSKUMatcher parses explicit pack strings and uses 0.55 TF-IDF threshold."""
    from invar_ledger.baselines import NaiveVectorSKUMatcher, extract_explicit_pack_size

    assert extract_explicit_pack_size("2-inch SS Flow Valve (12/ctn)") == 12
    assert extract_explicit_pack_size("4-inch Flange pack of 24") == 24
    assert extract_explicit_pack_size("Stainless Gasket x10") == 10
    assert extract_explicit_pack_size("Part #XJ-900") == 1

    catalog = build_flagship_catalog()
    matcher = NaiveVectorSKUMatcher(catalog=catalog)
    assert matcher.static_threshold == 0.55

    explicit_line = InvoiceLineInput(
        line_id="L-EXPL",
        invoice_id="INV-EXPL",
        vendor_id="VEND-APEX",
        raw_description="2-inch SS Flow Valve (12/ctn)",
        uom=UoM.CTN,
        billed_qty=5,
        unit_price_cents=48_000,
        ship_to_facility="PLANT-TX-01",
        gl_account="GL-5100-MRO",
        day_index=10,
    )
    dec = matcher.resolve_batch([explicit_line])[0]
    assert dec.matched_sku_id == "SKU-VALVE-2SS"
    assert dec.scale_k == 12
    assert dec.canonical_qty == 60


def test_suite_g_adversarial_ambiguity_never_silently_auto_approves() -> None:
    """Single-line opaque SKU with missing BoL weight AND >12% price jump safely abstains."""
    catalog = build_flagship_catalog()
    resolver = MultiInvariantSKUResolver(catalog=catalog)

    adversarial_line = InvoiceLineInput(
        line_id="L-ADV-G",
        invoice_id="INV-ADV-G",
        vendor_id="VEND-APEX",
        raw_description="Part #XJ-8888",
        uom=UoM.CTN,
        billed_qty=6,
        unit_price_cents=round(4_000 * 12 * 1.18),  # +18% surge (>12%)
        gross_weight_kg=None,
        hs_code="8481.80",
        ship_to_facility="PLANT-TX-01",
        gl_account="GL-5100-MRO",
        day_index=20,
        cooccurring_known_skus=[],
    )
    dec = resolver.resolve_line(adversarial_line)
    assert dec.action in (SKUAction.MATCHED_NEEDS_REVIEW, SKUAction.CREATE_NEW_SKU)
    assert dec.action != SKUAction.AUTO_MATCHED
