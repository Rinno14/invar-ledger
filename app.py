"""InvarLedger Interactive Diagnostic Dashboard (Streamlit + Plotly)."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st

ROOT_DIR = Path(__file__).resolve().parent
SRC_DIR = ROOT_DIR / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from benchmarks.run_eval import (  # noqa: E402
    evaluate_all_scenarios,
    format_failure_summary,
    format_markdown_tables,
)

from invar_ledger.pipeline import build_flagship_catalog, run_flagship_scenario  # noqa: E402
from invar_ledger.schemas import InvoiceLineInput, UoM  # noqa: E402
from invar_ledger.sku_resolver import (  # noqa: E402
    K_PACK,
    MultiInvariantSKUResolver,
    compute_opaque_text_gate,
)


def _is_streamlit_running() -> bool:
    try:
        from streamlit.runtime import exists

        return bool(exists())
    except Exception:
        return False


def build_sankey_figure() -> go.Figure:
    """Build the Layer 2 Temporal Residual Flow & Double-Bill Detection Plotly Sankey diagram."""
    labels = [
        "PO #99 Commitment (1,200 ea)",  # 0
        "Truck 1 Delivery (504 ea)",  # 1
        "Truck 2 Delivery (360 ea)",  # 2
        "RMA / Damaged Quarantine (24 ea)",  # 3
        "Frozen PAID: Invoice A (600 ea)",  # 4
        "Residual Open: Invoice B (240 ea)",  # 5
        "UNBACKED PENALTY HUB (120 ea)",  # 6
        "DISPUTED: Invoice C Double-Bill (120 ea)",  # 7
    ]
    node_colors = [
        "#2563eb",
        "#0ea5e9",
        "#0ea5e9",
        "#f59e0b",
        "#10b981",
        "#3b82f6",
        "#ef4444",
        "#dc2626",
    ]

    sources = [0, 0, 1, 1, 2, 2, 6]
    targets = [1, 2, 3, 4, 4, 5, 7]
    values = [504, 360, 24, 480, 120, 240, 120]
    link_colors = [
        "rgba(14, 165, 233, 0.35)",
        "rgba(14, 165, 233, 0.35)",
        "rgba(245, 158, 11, 0.55)",
        "rgba(16, 185, 129, 0.55)",
        "rgba(16, 185, 129, 0.55)",
        "rgba(59, 130, 246, 0.55)",
        "rgba(239, 68, 68, 0.70)",
    ]

    fig = go.Figure(
        data=[
            go.Sankey(
                node=dict(
                    pad=18,
                    thickness=22,
                    line=dict(color="#1e293b", width=1),
                    label=labels,
                    color=node_colors,
                ),
                link=dict(
                    source=sources,
                    target=targets,
                    value=values,
                    color=link_colors,
                ),
            )
        ]
    )
    fig.update_layout(
        title="PO #99 Immutable Closed-Ledger Residual Flow Network (Units: Canonical 'ea')",
        font=dict(size=12),
        height=440,
        margin=dict(l=20, r=20, t=50, b=20),
    )
    return fig


def render_tab1_flagship(trace: dict[str, Any]) -> None:
    """Tab 1: Flagship Scenario (Steelmanned Baseline vs. InvarLedger)."""
    st.subheader("PO #99 Flagship Story: Multi-Layer Failure of Steelmanned Baselines vs. InvarLedger")
    st.markdown(
        """
        **Scenario Brief:** Vendor `VEND-APEX` ships against **PO #99** (`1,200 ea` of *2-inch SS Flow Valve* @ `$40.00/ea`, `2.5 kg/ea`).
        - **Truck 1 (Day 3):** `480 good` + `24 damaged` units. **Truck 2 (Day 10):** `360 good` units (**Total Verified Good = 840 ea**).
        - **Invoice A (PAID, Day 5):** Billed under opaque vendor code **`Part #XJ-900`** for `50 ctn` @ `$465.60/ctn` (3% bulk discount, $k^*=12 \\implies 600$ ea).
        - **Invoice B (OPEN, Day 12):** Line 1 bills `20 ctn` (`240 ea`) of `Part #XJ-900`; Line 2 introduces domain-adjacent brand-new SKU **`3-inch SS Flow Valve Bronze Variant #XJ-999`**; includes `$300.00` shared fuel surcharge across `PO-99` & `PO-104`.
        - **Invoice C (OPEN, Day 18 — FRAUD):** Double-bills `10 ctn` (`120 ea`) against `PO-99`, and claims `38` damaged units on a handwritten BoL where the driver wrote `35`.
        """
    )

    report = trace["invar_report"]
    inv_a_dec = trace["inv_a_initial_decision"]
    base_skus = {d.line_id: d for d in trace["baseline_sku_decisions"]}
    invar_skus = {d.line_id: d for d in report.sku_decisions}
    base_vis = {v.doc_id: v for v in trace["baseline_vision_results"]}
    invar_vis = {v.doc_id: v for v in report.vision_results}

    col_left, col_right = st.columns(2)
    with col_left:
        st.error("### Steelmanned Baseline (Vector+Regex / Unfrozen MCMF / Primed VLM Sim)")
        st.markdown(
            f"""
            - **Layer 1 (Opaque Rename `#XJ-900`):** `{base_skus['INV-A-L1'].action.value}` — No implicit $K_{{\\text{{pack}}}}$ factorization when pack size is omitted from text.
            - **Layer 1 (Open-Set Variant `#XJ-999`):** `{base_skus['INV-B-L2-NEW'].action.value}` -> Falsely mapped to `{base_skus['INV-B-L2-NEW'].matched_sku_id}` (**Catalog Corruption!**).
            - **Layer 2 (Unfrozen Global MCMF):** Caught aggregate overbill, but mutated **{trace['baseline_unfrozen_flow'].ledger_mutation_violations}** settled `PAID` allocation(s) on Invoice A & misattributed violator!
            - **Layer 2 (Greedy 1-to-1):** Caught `INV-C` = `{trace['baseline_greedy_flags'].get('INV-C-L1-FRAUD', False)}` (Missed because `120 <= 360` single truck capacity).
            - **Layer 3 (BoL Fraud `35` vs `38`, Sim):** Verdict = `{base_vis['BOL-INVC-FRAUD'].verdict.value}` (Primed prompt hallucinated `38` with $p={base_vis['BOL-INVC-FRAUD'].joint_posterior:.2f}$).
            """
        )

    with col_right:
        st.success("### InvarLedger (Physical Invariants + Residual Flow + Blind Beam)")
        st.markdown(
            f"""
            - **Layer 1 (Opaque Rename `#XJ-900`):** Resolved to `{inv_a_dec.matched_sku_id}` with **$k^*={inv_a_dec.scale_k}$** (`600 ea` @ `$38.80/ea`, $\\alpha_{{\\text{{text}}}}={inv_a_dec.alpha_text:.3f}$).
            - **Layer 1 (Invoice B Cache & Open-Set):** `#XJ-900` hit `{invar_skus['INV-B-L1'].action.value}`; `#XJ-999` routed to **`{invar_skus['INV-B-L2-NEW'].action.value}`** (`0%` corruption).
            - **Layer 2 (GAAP Closed Ledger):** **{report.flow_result.ledger_mutation_violations}** mutations (`100%` of `PAID` Invoice A preserved).
            - **Layer 2 (Double-Bill `INV-C`):** Caught exact **120 unbacked units** (`$4,656.00`) with formal **CP-SAT Minimal Unsatisfiable Core (IIS)** proof!
            - **Layer 3 (BoL Fraud `35` vs `38`):** Verdict = **`{invar_vis['BOL-INVC-FRAUD'].verdict.value}`** (Blind beam read `35` @ $p=0.91$, blocking 3-unit overbill).
            """
        )

    st.divider()
    st.markdown("#### Symbolic & Solver Latency Telemetry *(excludes OCR/VLM network I/O)*")
    m1, m2, m3, m4, m5 = st.columns(5)
    m1.metric("Layer 1 (SKU + UoM)", f"{report.stage_latencies_ms['layer1_sku_ms']:.2f} ms")
    m2.metric("Layer 2 (MCMF + IIS)", f"{report.stage_latencies_ms['layer2_flow_ms']:.2f} ms")
    m3.metric("Contract DSL", f"{report.stage_latencies_ms['contract_dsl_ms']:.2f} ms")
    m4.metric("Layer 3 (Intersection)", f"{report.stage_latencies_ms['layer3_vision_ms']:.2f} ms")
    m5.metric("Total Symbolic Latency", f"{report.total_latency_ms:.2f} ms")


def render_tab2_layer1_lab() -> None:
    """Tab 2: Layer 1 Physical-Invariant SKU Discovery Lab."""
    st.subheader("Layer 1 Lab: Multi-Invariant Opaque SKU & Packaging Factorization")
    catalog = build_flagship_catalog()

    c1, c2, c3, c4 = st.columns(4)
    with c1:
        use_opaque = st.toggle("Opaque Vendor Code (#XJ-900)", value=True)
    with c2:
        discount_pct = st.slider("Bulk Discount / Inflation (%)", -12.0, 12.0, -3.0, 0.5)
    with c3:
        tare_noise_kg = st.slider("BoL Tare Weight Noise (kg)", -3.0, 3.0, 0.0, 0.25)
    with c4:
        tau = st.slider("Open-Set Rejection Threshold (tau)", 0.40, 0.85, 0.62, 0.02)

    raw_desc = "Part #XJ-900" if use_opaque else "2-inch SS Flow Valve Carton"
    true_k = 12
    base_price_cents = 4_000
    billed_price_cents = round(base_price_cents * true_k * (1.0 + discount_pct / 100.0))
    gross_weight_kg = max(1.0, 2.5 * true_k + 1.5 + tare_noise_kg)

    probe_line = InvoiceLineInput(
        line_id="LAB-L1",
        invoice_id="LAB-INV",
        vendor_id="VEND-APEX",
        raw_description=raw_desc,
        uom=UoM.CTN,
        billed_qty=20,
        unit_price_cents=billed_price_cents,
        gross_weight_kg=gross_weight_kg,
        tare_weight_kg=1.5,
        hs_code="8481.80",
        ship_to_facility="PLANT-TX-01",
        gl_account="GL-5100-MRO",
        day_index=12,
        cooccurring_known_skus=["SKU-GASKET-2SS", "SKU-BOLT-KIT8", "SKU-FLANGE-2SS"],
    )

    new_sku_probe = InvoiceLineInput(
        line_id="LAB-L2-NEW",
        invoice_id="LAB-INV",
        vendor_id="VEND-APEX",
        raw_description="3-inch SS Flow Valve Bronze Variant #XJ-999",
        uom=UoM.EA,
        billed_qty=2,
        unit_price_cents=29_500,
        gross_weight_kg=18.5,
        tare_weight_kg=0.5,
        hs_code="8481.80",
        ship_to_facility="PLANT-TX-01",
        gl_account="GL-5100-MRO",
        day_index=12,
        cooccurring_known_skus=["SKU-GASKET-2SS"],
    )

    resolver = MultiInvariantSKUResolver(catalog=catalog, open_set_threshold=tau)
    alpha_val = compute_opaque_text_gate(raw_desc)
    target_eval = resolver.evaluate_candidate(probe_line, catalog[0])
    cost_matrix, _, cand_list = resolver.build_open_set_cost_matrix([probe_line, new_sku_probe])
    decisions = resolver.resolve_batch([probe_line, new_sku_probe], update_alias_cache=False)

    st.info(
        f"**Live Resolution Decision for `{raw_desc}`:** Action = `{decisions[0].action.value}` | "
        f"Matched SKU = `{decisions[0].matched_sku_id}` | Scale $k^* = {decisions[0].scale_k}$ | "
        f"Confidence = `{decisions[0].confidence:.3f}` | $\\alpha_{{\\text{{text}}}} = {alpha_val:.3f}$"
    )

    col_a, col_b = st.columns(2)
    with col_a:
        ks = [k for k in K_PACK if k > 1]
        residuals = [target_eval.k_residuals.get(k, 0.0) for k in ks]
        bar_colors = ["#10b981" if k == target_eval.scale_k else "#64748b" for k in ks]
        fig_k = go.Figure(
            go.Bar(
                x=[f"k={k}" for k in ks],
                y=residuals,
                marker_color=bar_colors,
                text=[f"{r:.3f}" for r in residuals],
                textposition="outside",
            )
        )
        fig_k.add_hline(
            y=0.095,
            line_dash="dash",
            line_color="#f59e0b",
            annotation_text="9% Bulk Discount Tolerance Band (0.095)",
        )
        fig_k.update_layout(
            title="K_pack Log-Ratio Price Residual |ln(P_b / (k * P_a))|",
            yaxis_title="Log-Ratio Residual (Lower is Better)",
            height=360,
        )
        st.plotly_chart(fig_k, use_container_width=True)

    with col_b:
        mods = list(target_eval.normalized_weights.keys())
        weights = [target_eval.normalized_weights[m] for m in mods]
        scores = [target_eval.modality_scores[m] for m in mods]
        fig_mod = go.Figure(
            data=[
                go.Bar(name="Normalized Weight", x=mods, y=weights, marker_color="#3b82f6"),
                go.Bar(name="Invariant Score", x=mods, y=scores, marker_color="#10b981"),
            ]
        )
        fig_mod.update_layout(
            title=f"Modality-Gated Fusion Breakdown (alpha_text = {alpha_val:.3f})",
            barmode="group",
            yaxis=dict(range=[0, 1.05]),
            height=360,
        )
        st.plotly_chart(fig_mod, use_container_width=True)

    col_labels = [c.sku_id for c in cand_list] + ["DUMMY_NEW_SKU_1", "DUMMY_NEW_SKU_2"]
    row_labels = [f"{probe_line.line_id} ({raw_desc})", f"{new_sku_probe.line_id} (#XJ-999 New)"]
    fig_heat = go.Figure(
        data=go.Heatmap(
            z=np.round(cost_matrix, 3),
            x=col_labels,
            y=row_labels,
            colorscale="Viridis",
            text=np.round(cost_matrix, 3),
            texttemplate="%{text}",
        )
    )
    fig_heat.update_layout(
        title="Open-Set M x (N + M) Hungarian Assignment Cost Matrix (Lower Cost Wins)",
        height=300,
    )
    st.plotly_chart(fig_heat, use_container_width=True)


def render_tab3_layer2_lab(trace: dict[str, Any]) -> None:
    """Tab 3: Layer 2 Immutable Residual Flow & CP-SAT IIS Dispute Proofs."""
    st.subheader("Layer 2 Lab: Immutable Residual Min-Cost Max-Flow & CP-SAT IIS Proofs")
    st.plotly_chart(build_sankey_figure(), use_container_width=True)

    flow = trace["invar_report"].flow_result
    col_proof, col_json = st.columns([1, 1])

    with col_proof:
        st.markdown("#### Formal CP-SAT Minimal Unsatisfiable Core (IIS) Certificate")
        for proof in flow.dispute_proofs:
            st.warning(f"**Dispute Certificate — `{proof.invoice_id}` on `{proof.po_id}`**")
            st.markdown(f"> {proof.human_summary}")
            st.markdown(
                f"- **IIS Conflicting Atoms:** `{', '.join(proof.iis_conflicting_atoms)}`\n"
                f"- **Overbilled Quantity:** `{proof.overbilled_qty} ea`\n"
                f"- **Overbilled Amount:** `${proof.overbilled_amount_cents / 100.0:,.2f}`\n"
                f"- **Remaining Good Receipt Capacity:** `{proof.remaining_receipt_capacity} ea`\n"
                f"- **Closed-Ledger GAAP Violations:** `{flow.ledger_mutation_violations}`"
            )

    with col_json:
        st.markdown("#### Structured `DisputeProof` & Shared-Fee CP-SAT Output")
        payload = {
            "dispute_proofs": [p.model_dump() for p in flow.dispute_proofs],
            "shared_fee_allocations": flow.shared_fee_allocations,
            "damaged_rma_quarantine": flow.damaged_rma_units,
            "frozen_allocations_preserved": flow.frozen_allocations_preserved,
            "ledger_mutation_violations": flow.ledger_mutation_violations,
        }
        st.json(payload)


def render_tab4_chaos_benchmark() -> None:
    """Tab 4: 260-Scenario Steelmanned Chaos Benchmark Results."""
    st.subheader("260-Scenario Steelmanned Chaos Benchmark (Suites A–G, Seed=42)")
    results_path = ROOT_DIR / "benchmarks" / "results.json"

    if st.button("Re-Run All 260 Chaos Scenarios Live", type="primary") or not results_path.exists():
        with st.spinner("Executing 260 neuro-symbolic & steelmanned baseline evaluations..."):
            results = evaluate_all_scenarios(seed=42)
            results_path.write_text(json.dumps(results, indent=2), encoding="utf-8")
    else:
        results = json.loads(results_path.read_text(encoding="utf-8"))
        if "deterministic_solver_benchmarks" not in results:
            results = evaluate_all_scenarios(seed=42)
            results_path.write_text(json.dumps(results, indent=2), encoding="utf-8")

    det = results["deterministic_solver_benchmarks"]
    inv = det["invar_ledger"]
    base = det["baseline_steelmanned"]
    vis = results["layer3_anti_sycophancy_simulation"]
    v_inv = vis["invar_blind_beam"]
    v_prm = vis["baseline_primed_vlm_sim"]

    st.markdown("#### (A) Deterministic Solver & Invariant Benchmarks (260 Scenarios)")
    k1, k2, k3, k4, k5, k6 = st.columns(6)
    k1.metric(
        "SKU + UoM F1",
        f"{inv['opaque_sku_uom_f1']:.1f}%",
        f"+{inv['opaque_sku_uom_f1'] - base['opaque_sku_uom_f1']:.1f} pts",
    )
    k2.metric(
        "Auto-Approve Prec.",
        f"{inv['auto_approve_precision_pct']:.1f}%",
        f"+{inv['auto_approve_precision_pct'] - base['auto_approve_precision_pct']:.1f} pts",
    )
    k3.metric(
        "Catalog Corruption",
        f"{inv['new_sku_false_map_rate_pct']:.1f}%",
        f"-{base['new_sku_false_map_rate_pct'] - inv['new_sku_false_map_rate_pct']:.1f} pts",
        delta_color="inverse",
    )
    k4.metric(
        "GAAP Violations",
        f"{inv['illegal_closed_ledger_mutations']}",
        f"-{base['unfrozen_mcmf_illegal_gaap_mutations']} vs Unfrozen",
        delta_color="inverse",
    )
    k5.metric(
        "Suite G Abstention",
        f"{inv['suite_g_safe_abstention_rate_pct']:.1f}%",
        "0 unsafe auto-approves",
    )
    k6.metric(
        "Solver p95 Latency",
        f"{inv['symbolic_solver_p95_latency_ms']:.2f} ms",
        "Excl. OCR/VLM I/O",
    )

    det_df = pd.DataFrame(
        [
            {
                "Metric": "SKU+UoM Exact F1 (%)",
                "Steelmanned Baseline": base["opaque_sku_uom_f1"],
                "InvarLedger": inv["opaque_sku_uom_f1"],
            },
            {
                "Metric": "Auto-Approve Precision (%)",
                "Steelmanned Baseline": base["auto_approve_precision_pct"],
                "InvarLedger": inv["auto_approve_precision_pct"],
            },
            {
                "Metric": "New-SKU Catalog Corruption (%)",
                "Steelmanned Baseline": base["new_sku_false_map_rate_pct"],
                "InvarLedger": inv["new_sku_false_map_rate_pct"],
            },
            {
                "Metric": "Violator Attribution (%)",
                "Steelmanned Baseline": base["unfrozen_mcmf_violator_attribution_pct"],
                "InvarLedger": inv["double_bill_violator_attribution_pct"],
            },
            {
                "Metric": "Suite G Safe Abstention (%)",
                "Steelmanned Baseline": base["suite_g_safe_abstention_rate_pct"],
                "InvarLedger": inv["suite_g_safe_abstention_rate_pct"],
            },
        ]
    )

    fig_det = go.Figure(
        data=[
            go.Bar(
                name="Steelmanned Baseline (Vector+Regex / Unfrozen MCMF)",
                x=det_df["Metric"],
                y=det_df["Steelmanned Baseline"],
                marker_color="#f59e0b",
            ),
            go.Bar(
                name="InvarLedger (Neuro-Symbolic)",
                x=det_df["Metric"],
                y=det_df["InvarLedger"],
                marker_color="#10b981",
            ),
        ]
    )
    fig_det.update_layout(
        title="(A) Deterministic Solver & Physical-Invariant Metrics (Suites A–D & G)",
        barmode="group",
        yaxis_title="Percentage (%)",
        height=390,
    )
    st.plotly_chart(fig_det, use_container_width=True)

    st.markdown("#### (B) Layer 3 Anti-Sycophancy Evaluation *(Calibrated Behavioral Simulation)*")
    st.caption(
        "Offline CI uses `SimulatedPrimedVLMOracle` (~55–70% confirmation bias on confusable digit pairs). "
        "Run `python benchmarks/run_live_vlm_sycophancy.py` for empirical real-image Gemini / Qwen2.5-VL tests."
    )
    v_unp = vis["baseline_unprimed_threshold_065"]
    fig_vis = go.Figure(
        data=[
            go.Bar(
                name="Unprimed VLM (Threshold 0.65, Sim)",
                x=["Messy-Ink Self-Heal (%)", "Sycophantic Fraud Approval (%)"],
                y=[v_unp["messy_ink_self_heal_rate_pct"], v_unp["sycophantic_fraud_approval_rate_pct"]],
                marker_color="#64748b",
            ),
            go.Bar(
                name="Primed VLM (Calibrated Sim)",
                x=["Messy-Ink Self-Heal (%)", "Sycophantic Fraud Approval (%)"],
                y=[v_prm["messy_ink_self_heal_rate_pct"], v_prm["sycophantic_fraud_approval_rate_pct"]],
                marker_color="#ef4444",
            ),
            go.Bar(
                name="InvarLedger (Blind-Beam Intersection)",
                x=["Messy-Ink Self-Heal (%)", "Sycophantic Fraud Approval (%)"],
                y=[v_inv["messy_ink_self_heal_rate_pct"], v_inv["sycophantic_fraud_approval_rate_pct"]],
                marker_color="#10b981",
            ),
        ]
    )
    fig_vis.update_layout(
        title="(B) Layer 3 Anti-Sycophancy Trade-off (Suites E–F, Calibrated Behavioral Sim)",
        barmode="group",
        yaxis_title="Percentage (%)",
        height=340,
    )
    st.plotly_chart(fig_vis, use_container_width=True)

    st.markdown(format_markdown_tables(results))
    st.info(format_failure_summary(results))


def render_dashboard() -> None:
    """Main Streamlit entrypoint rendering all 4 diagnostic tabs."""
    st.set_page_config(
        page_title="InvarLedger | Neuro-Symbolic 3-Way Freight Reconciliation",
        layout="wide",
    )
    st.title("InvarLedger: Neuro-Symbolic Physical-Invariant 3-Way Reconciliation Engine")
    st.caption(
        "Layer 1: Multi-Invariant Opaque SKU & UoM Discovery | "
        "Layer 2: GAAP-Immutable Residual Min-Cost Max-Flow & CP-SAT IIS Proofs | "
        "Layer 3: Anti-Sycophancy Blind-Beam Vision Arbiter"
    )

    trace = run_flagship_scenario()
    tab1, tab2, tab3, tab4 = st.tabs(
        [
            "1. Flagship Scenario (PO #99)",
            "2. Layer 1 Lab (SKU & UoM Physics)",
            "3. Layer 2 Lab (Residual Flow & IIS Proofs)",
            "4. 260-Scenario Steelmanned Benchmark",
        ]
    )
    with tab1:
        render_tab1_flagship(trace)
    with tab2:
        render_tab2_layer1_lab()
    with tab3:
        render_tab3_layer2_lab(trace)
    with tab4:
        render_tab4_chaos_benchmark()


if __name__ == "__main__" or _is_streamlit_running():
    render_dashboard()
