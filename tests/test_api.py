"""API tests: the HTTP layer must reproduce the verified engine exactly."""

from __future__ import annotations

import pytest
from api.main import app
from fastapi.testclient import TestClient

client = TestClient(app)


def _rows(resp_json: dict) -> dict[str, dict]:
    return {r["line_id"]: r for r in resp_json["rows"]}


def test_health() -> None:
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["solvers_ready"] is True
    assert "OR-Tools" in body["solver_stack"]
    assert isinstance(body["hf_token_configured"], bool)


def test_flagship() -> None:
    r = client.get("/api/flagship")
    assert r.status_code == 200
    body = r.json()
    proof = body["flow_result"]["dispute_proofs"][0]
    assert proof["invoice_id"] == "INV-C-L1-FRAUD"
    assert proof["overbilled_qty"] == 120
    assert proof["overbilled_amount_cents"] == 465_600
    assert body["flow_result"]["ledger_mutation_violations"] == 0
    verdicts = {v["doc_id"]: v["verdict"] for v in body["vision_results"]}
    assert verdicts["BOL-INVC-FRAUD"] == "CONFIRMED_DISCREPANCY_FRAUD"
    assert body["total_latency_ms"] > 0


def test_layer1_default_tau() -> None:
    r = client.post("/api/layer1/simulate", json={"tau": 0.62})
    assert r.status_code == 200
    body = r.json()
    rows = _rows(body)
    assert rows["LAB-L1"]["matched_sku_id"] == "SKU-VALVE-2SS"
    assert rows["LAB-L1"]["scale_k"] == 12
    assert rows["LAB-L2"]["action"] == "CREATE_NEW_SKU"
    assert rows["LAB-L3"]["action"] == "CREATE_NEW_SKU"
    assert rows["LAB-L3"]["is_catalog_corruption"] is False
    assert rows["LAB-L3"]["status"] == "SAFE"
    assert body["text_muted"] is True
    assert body["text_weight_pct"] == 0.0
    assert body["k_star"] == 12
    cm = body["cost_matrix"]
    assert len(cm["values"]) == 3 and len(cm["values"][0]) == 8
    # the L3 borderline cost sits near 0.48
    assert 0.46 <= rows["LAB-L3"]["best_candidate_cost"] <= 0.50


def test_layer1_tau_flip_on_lab_l3() -> None:
    safe = _rows(client.post("/api/layer1/simulate", json={"tau": 0.62}).json())["LAB-L3"]
    unsafe_body = client.post("/api/layer1/simulate", json={"tau": 0.48}).json()
    unsafe = _rows(unsafe_body)["LAB-L3"]
    assert safe["status"] == "SAFE"
    assert unsafe["is_catalog_corruption"] is True
    assert unsafe["matched_sku_id"] == "SKU-VALVE-DECOY-2"
    assert unsafe["badge"].startswith("ALERT: CATALOG CORRUPTION")
    # genuinely unrelated pump stays rejected even at a loose tau
    assert _rows(unsafe_body)["LAB-L2"]["action"] == "CREATE_NEW_SKU"


def test_layer1_descriptive_label_reenables_text() -> None:
    body = client.post("/api/layer1/simulate", json={"is_opaque": False}).json()
    assert body["text_muted"] is False
    assert body["text_weight_pct"] > 0


def test_layer2_lock_on_vs_off() -> None:
    on = client.post("/api/layer2/flow", json={"lock_paid_ledger": True}).json()
    off = client.post("/api/layer2/flow", json={"lock_paid_ledger": False}).json()
    assert on["gaap_violations"] == 0 and on["attribution_correct"] is True
    assert on["violator_invoice"] == "INV-C"
    assert on["dispute_proof"]["overbilled_qty"] == 120
    assert off["gaap_violations"] == 1 and off["attribution_correct"] is False
    assert off["violator_invoice"] == "INV-A"
    assert off["dispute_proof"] is None
    penalty_on = [lk for lk in on["links"] if lk["source"] == "penalty"]
    assert penalty_on == [{"source": "penalty", "target": "invC", "value": 120, "kind": "unbacked"}]


@pytest.mark.parametrize(
    ("case_id", "verdict"),
    [("case_a", "SELF_HEALED"), ("case_b", "CONFIRMED_DISCREPANCY_FRAUD"), ("case_c", "HUMAN_ESCALATION")],
)
def test_layer3_instant(case_id: str, verdict: str) -> None:
    r = client.post("/api/layer3/verify", json={"mode": "instant", "case_id": case_id})
    assert r.status_code == 200
    body = r.json()
    assert body["is_simulated"] is True
    assert body["final_verdict"] == verdict
    assert body["blind_interface_leaks_hypothesis"] is False
    assert "38" not in body["blind"]["prompt"]


def test_layer3_primed_vlm_is_sycophantic_on_fraud() -> None:
    body = client.post("/api/layer3/verify", json={"mode": "instant", "case_id": "case_b"}).json()
    assert body["primed"]["approved_claim"] is True
    assert "38" in body["primed"]["prompt"]
    assert body["final_verdict"] == "CONFIRMED_DISCREPANCY_FRAUD"


def test_layer3_hf_open_degrades_gracefully(monkeypatch: pytest.MonkeyPatch) -> None:
    for var in ("GROQ_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "HF_TOKEN", "HUGGINGFACEHUB_API_TOKEN"):
        monkeypatch.delenv(var, raising=False)
    r = client.post("/api/layer3/verify-live", json={"mode": "hf_open", "case_id": "case_b"})
    assert r.status_code == 200
    body = r.json()
    assert body["live_status"] == "requires_key_or_rate_limited"
    assert body["is_simulated"] is True
    assert "BYOK" in body["status_message"]


def test_layer3_byok_requires_key() -> None:
    r = client.post("/api/layer3/verify", json={"mode": "byok", "case_id": "case_a", "provider": "gemini"})
    assert r.status_code == 400


def test_layer3_rejects_unknown_case() -> None:
    r = client.post("/api/layer3/verify", json={"mode": "instant", "case_id": "nope"})
    assert r.status_code == 422


def test_layer3_byok_never_echoes_key(monkeypatch: pytest.MonkeyPatch) -> None:
    import api.vlm_providers as vp

    async def boom(*_a, **_k):
        raise vp.ProviderError(401, vp._scrub("bad key sk-SECRET-123456789", "sk-SECRET-123456789"))

    monkeypatch.setattr(vp, "_call_provider", boom)
    r = client.post(
        "/api/layer3/verify",
        json={"mode": "byok", "case_id": "case_a", "provider": "openai"},
        headers={"X-Provider-Key": "sk-SECRET-123456789"},
    )
    assert r.status_code == 200
    assert "sk-SECRET" not in r.text
    assert r.json()["live_status"] == "provider_error"


def test_layer3_hf_model_not_supported_clean_message(monkeypatch: pytest.MonkeyPatch) -> None:
    import api.vlm_providers as vp

    for var in ("GROQ_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"):
        monkeypatch.delenv(var, raising=False)
    monkeypatch.setenv("HF_TOKEN", "hf_test_token_123456")

    async def no_models(*_a, **_k):
        return []

    async def unsupported(*_a, **_k):
        raise vp.ProviderError(
            402,
            '{"error":"Add a card and verify it with 3D Secure to get $0.10 in monthly Inference Providers credits at https://huggingface.co/settings/billing/payment, or purchase pre-paid credits."}',
        )

    monkeypatch.setattr(vp, "_discover_hf_vision_models", no_models)
    monkeypatch.setattr(vp, "_call_provider", unsupported)
    r = client.post("/api/layer3/verify-live", json={"mode": "hf_open", "case_id": "case_a"})
    assert r.status_code == 200
    body = r.json()
    assert body["live_status"] == "requires_key_or_rate_limited"
    assert '{"error"' not in body["status_message"]
    assert "GROQ_API_KEY" in body["status_message"]
    assert "hf_test_token" not in r.text


def test_layer3_groq_free_priority(monkeypatch: pytest.MonkeyPatch) -> None:
    import api.vlm_providers as vp

    monkeypatch.setenv("GROQ_API_KEY", "gsk_test_free_key")
    seen: list[tuple[str, str]] = []

    async def fake_call(_client, provider, model, _token, _img, prompt, _temp):
        seen.append((provider, model))
        return "38" if "claims 38" in prompt else "35"

    monkeypatch.setattr(vp, "_call_provider", fake_call)
    r = client.post("/api/layer3/verify-live", json={"mode": "hf_open", "case_id": "case_b"})
    assert r.status_code == 200
    body = r.json()
    assert body["live_status"] == "ok"
    assert body["provider"] == "groq"
    assert body["final_verdict"] == "CONFIRMED_DISCREPANCY_FRAUD"
    assert seen and all(p == "groq" for p, _ in seen)


def test_layer3_gemini_thinking_parts_and_discovery(monkeypatch: pytest.MonkeyPatch) -> None:
    import api.vlm_providers as vp

    # Thinking part is skipped and visible answer is returned
    extracted = vp._extract_gemini_text(
        {
            "candidates": [
                {
                    "content": {
                        "parts": [
                            {"text": "Let me inspect the digits carefully...", "thought": True},
                            {"text": "35"},
                        ]
                    }
                }
            ]
        }
    )
    assert extracted == "35"

    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.setenv("GEMINI_API_KEY", "AIza_test_free_key")

    async def fake_gemini_discover(*_a, **_k):
        return ["gemini-3.5-flash-lite"]

    async def fake_call(_client, provider, model, _token, _img, prompt, _temp):
        if model != "gemini-3.5-flash-lite":
            raise vp.ProviderError(404, '{"error":{"code":404,"message":"not available"}}')
        return "38" if "claims 38" in prompt else "35"

    monkeypatch.setattr(vp, "_discover_gemini_models", fake_gemini_discover)
    monkeypatch.setattr(vp, "_call_provider", fake_call)
    r = client.post("/api/layer3/verify-live", json={"mode": "hf_open", "case_id": "case_b"})
    assert r.status_code == 200
    body = r.json()
    assert body["live_status"] == "ok"
    assert body["provider"] == "gemini"
    assert body["model"] == "gemini-3.5-flash-lite"
    assert body["final_verdict"] == "CONFIRMED_DISCREPANCY_FRAUD"


def test_layer3_case_c_mixed_unreadable_escalates(monkeypatch: pytest.MonkeyPatch) -> None:
    import api.vlm_providers as vp

    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.setenv("GEMINI_API_KEY", "AIza_test_free_key")
    blind_answers = iter(["UNREADABLE", "UNREADABLE", "38"])

    async def fake_call(_client, _provider, _model, _token, _img, prompt, _temp):
        if "claims 38" in prompt:
            return "38"
        return next(blind_answers)

    monkeypatch.setattr(vp, "_call_provider", fake_call)
    r = client.post("/api/layer3/verify-live", json={"mode": "hf_open", "case_id": "case_c"})
    assert r.status_code == 200
    body = r.json()
    assert body["live_status"] == "ok"
    assert body["final_verdict"] == "HUMAN_ESCALATION"
    assert body["blind"]["normalized_entropy"] == 1.0


def test_layer3_hf_discovery_picks_live_vision_model(monkeypatch: pytest.MonkeyPatch) -> None:
    import api.vlm_providers as vp

    for var in ("GROQ_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY"):
        monkeypatch.delenv(var, raising=False)
    monkeypatch.setenv("HF_TOKEN", "hf_live_token_987654")
    called_models: list[str] = []

    async def fake_discover(*_a, **_k):
        return ["google/gemma-3-27b-it"]

    async def fake_call(_client, _provider, model, _token, _img, prompt, _temp):
        called_models.append(model)
        return "38" if "claims 38" in prompt else "35"

    monkeypatch.setattr(vp, "_discover_hf_vision_models", fake_discover)
    monkeypatch.setattr(vp, "_call_provider", fake_call)
    r = client.post("/api/layer3/verify-live", json={"mode": "hf_open", "case_id": "case_b"})
    assert r.status_code == 200
    body = r.json()
    assert body["live_status"] == "ok"
    assert body["is_simulated"] is False
    assert body["model"] == "google/gemma-3-27b-it"
    assert body["final_verdict"] == "CONFIRMED_DISCREPANCY_FRAUD"
    assert called_models and all(m == "google/gemma-3-27b-it" for m in called_models)


def test_benchmark_cached() -> None:
    r = client.get("/api/benchmark")
    assert r.status_code == 200
    body = r.json()
    assert body["total_scenarios"] == 260
    inv = body["deterministic_solver_benchmarks"]["invar_ledger"]
    assert inv["auto_approve_precision_pct"] == 100.0
    assert inv["illegal_closed_ledger_mutations"] == 0
    assert {c["scenario_id"] for c in body["invar_failure_cases"]} == {"SUITE-C-014", "SUITE-C-029"}


def test_benchmark_live_run_matches_cached_quality_metrics() -> None:
    cached = client.get("/api/benchmark").json()["deterministic_solver_benchmarks"]["invar_ledger"]
    live = client.post("/api/benchmark/run").json()["deterministic_solver_benchmarks"]["invar_ledger"]
    for key in (
        "opaque_sku_uom_f1",
        "auto_approve_precision_pct",
        "new_sku_false_map_rate_pct",
        "illegal_closed_ledger_mutations",
        "double_bill_violator_attribution_pct",
    ):
        assert live[key] == cached[key]


def test_layer1_custom_line_sandbox() -> None:
    matched = client.post(
        "/api/layer1/simulate",
        json={
            "tau": 0.62,
            "custom_line": {
                "raw_description": "#WTF-771",
                "unit_price_dollars": 931.20,
                "net_weight_kg": 60.0,
                "uom": "CTN",
            },
        },
    )
    assert matched.status_code == 200
    c_match = matched.json()["custom_result"]
    assert c_match["matched_sku_id"] == "SKU-VALVE-2SS"
    assert c_match["scale_k"] == 24
    assert c_match["text_muted"] is True

    rejected = client.post(
        "/api/layer1/simulate",
        json={
            "tau": 0.62,
            "custom_line": {
                "raw_description": "Quantum Flux Pump",
                "unit_price_dollars": 715.0,
                "net_weight_kg": 42.0,
                "uom": "EA",
            },
        },
    )
    assert rejected.status_code == 200
    c_rej = rejected.json()["custom_result"]
    assert c_rej["action"] == "CREATE_NEW_SKU"
    assert c_rej["escape_wins"] is True
