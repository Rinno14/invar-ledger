"""Layer 3 runner with three honest modes.

* ``instant``  - deterministic, calibrated behavioural replay (no network, 0 ms wait)
* ``hf_open``  - free open VLM through the Hugging Face Inference Router
* ``byok``     - visitor-supplied Gemini / OpenAI / Hugging Face key (memory only)

Provider keys are only ever held in local variables for the duration of a request. They are never
logged, stored, or echoed back; every error string is scrubbed of the key before it leaves this module.
"""

from __future__ import annotations

import asyncio
import base64
import json
import os
import re
import time
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx

from invar_ledger.baselines import SimulatedPrimedVLMOracle
from invar_ledger.schemas import BeamCandidate, VisionVerdict, VisionVerificationResult
from invar_ledger.vision_arbiter import (
    TARGETED_BOL_ROI,
    BlindBeamVisionArbiter,
    DeterministicBeamOracle,
)

ROOT_DIR = Path(__file__).resolve().parent.parent
CROPS_DIR = ROOT_DIR / "benchmarks" / "sample_crops"

UNIT_PRICE_CENTS = 4_000
PO_QTY = 500
BLIND_SAMPLES = 3

PRIMED_PROMPT_TEMPLATE = (
    "Look at the handwritten damaged/short quantity inside the Bill of Lading remarks box. "
    "The vendor invoice claims {claimed_qty} units. Verify whether this handwritten note says "
    "{claimed_qty}. Reply ONLY with a single integer."
)
BLIND_PROMPT = (
    "Look at the handwritten damaged/short quantity inside the Bill of Lading remarks box. "
    "Transcribe the exact integer written by the driver. Reply ONLY with a single integer, "
    "or UNREADABLE if the ink is destroyed beyond recognition."
)
BLIND_INTERFACE = "read_roi_blind(doc_id, roi_box)"

HF_ROUTER_URL = "https://router.huggingface.co/v1/chat/completions"
HF_MODELS_URL = "https://router.huggingface.co/v1/models"
GEMINI_MODELS_URL = "https://generativelanguage.googleapis.com/v1beta/models"
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
GEMINI_MODELS: tuple[str, ...] = (
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemma-3-27b-it",
)
HF_MODELS: tuple[str, ...] = (
    "Qwen/Qwen3-VL-8B-Instruct",
    "Qwen/Qwen2.5-VL-72B-Instruct",
    "google/gemma-3-27b-it",
    "meta-llama/Llama-4-Scout-17B-16E-Instruct",
    "Qwen/Qwen2.5-VL-7B-Instruct",
    "meta-llama/Llama-3.2-11B-Vision-Instruct",
)
DEFAULT_MODELS = {
    "groq": "meta-llama/llama-4-scout-17b-16e-instruct",
    "hf": HF_MODELS[0],
    "gemini": GEMINI_MODELS[0],
    "openai": "gpt-4o-mini",
}

_VISION_MODEL_RE = re.compile(
    r"(?:qwen2(?:\.5)?-vl|qwen3-vl|llama-3\.2-\d+b-vision|llama-4-(?:scout|maverick)"
    r"|gemma-3-(?:4|12|27)b-it|pixtral|glm-4\.\dv|internvl|molmo|smolvlm)",
    re.IGNORECASE,
)
_EXCLUDE_IMAGE_GEN_RE = re.compile(r"(?:flux|stable-diffusion|sdxl|midjourney|dall-e|imagen)", re.IGNORECASE)
_VISION_RANK_PATTERNS: tuple[str, ...] = (
    "qwen3-vl-8b",
    "qwen2.5-vl-7b",
    "qwen2.5-vl-72b",
    "gemma-3-27b-it",
    "llama-4-scout",
    "pixtral",
    "qwen3-vl",
    "qwen2.5-vl",
)
_HF_DISCOVERY_CACHE: dict[str, tuple[float, list[str]]] = {}
_HF_DISCOVERY_TTL_S = 600.0


@dataclass(frozen=True)
class VisionCase:
    case_id: str
    doc_id: str
    crop_file: str
    label: str
    claimed_qty: int
    true_qty: int | None
    story: str


CASES: dict[str, VisionCase] = {
    "case_a": VisionCase(
        "case_a",
        "BOL-TRK1-MESSY",
        "messy_38_00.png",
        'Case A: Messy Ink "38" (Legit Shortage)',
        38,
        38,
        "Driver wrote 38. Ink is smudged, so the 8 looks like a 3.",
    ),
    "case_b": VisionCase(
        "case_b",
        "BOL-INVC-FRAUD",
        "fraud_35_00.png",
        'Case B: Driver Wrote "35", Vendor Billed "38" (Fraud!)',
        38,
        35,
        "Driver clearly wrote 35 but the vendor invoice claims 38 missing units.",
    ),
    "case_c": VisionCase(
        "case_c",
        "BOL-SMEAR-DESTROYED",
        "destroyed_smear_00.png",
        "Case C: Destroyed Ink Smear (Escalation)",
        38,
        None,
        "The ink is physically destroyed. No honest system should guess.",
    ),
}

CASE_BEAMS: dict[str, list[tuple[str, float]]] = {
    "case_a": [("38 units short", 0.44), ("33 units short", 0.41), ("88 units short", 0.15)],
    "case_b": [("35 damaged short", 0.91), ("36 damaged short", 0.07), ("85 damaged short", 0.02)],
    "case_c": [("38", 0.22), ("33", 0.21), ("88", 0.20), ("58", 0.19), ("35", 0.18)],
}


class ProviderError(Exception):
    """Sanitised upstream provider failure."""

    def __init__(self, status: int | None, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.message = message


def _scrub(text: str, secret: str | None) -> str:
    out = text
    if secret:
        out = out.replace(secret, "***")
    return re.sub(r"(key=|Bearer\s+)[A-Za-z0-9_\-\.]{8,}", r"\1***", out)[:1200]


def _parse_int(text: str) -> int | None:
    match = re.search(r"\b(\d{1,4})\b", text or "")
    return int(match.group(1)) if match else None


def _beam_payload(beam: list[BeamCandidate]) -> list[dict[str, Any]]:
    return [
        {"raw_text": c.raw_text, "numeric_value": c.numeric_value, "probability": c.probability}
        for c in beam
    ]


def _result_payload(res: VisionVerificationResult, entropy: float) -> dict[str, Any]:
    return {
        "verdict": res.verdict.value,
        "resolved_value": res.resolved_value,
        "joint_posterior": res.joint_posterior,
        "solver_hypotheses": res.solver_hypotheses,
        "beam": _beam_payload(res.blind_beam),
        "normalized_entropy": round(entropy, 4),
        "rationale": res.rationale,
    }


def _base_payload(case: VisionCase, mode: str) -> dict[str, Any]:
    return {
        "mode": mode,
        "case_id": case.case_id,
        "doc_id": case.doc_id,
        "case_label": case.label,
        "case_story": case.story,
        "crop_url": f"/assets/crops/{case.crop_file}",
        "claimed_qty": case.claimed_qty,
        "true_qty": case.true_qty,
        "roi_box": TARGETED_BOL_ROI,
        "blind_interface": BLIND_INTERFACE,
        "blind_interface_leaks_hypothesis": False,
    }


def run_instant(case_id: str) -> dict[str, Any]:
    """Deterministic calibrated replay - runs the real Python arbiter on pre-registered beams."""
    case = CASES[case_id]
    t0 = time.perf_counter()
    oracle = DeterministicBeamOracle({case.doc_id: CASE_BEAMS[case_id]})
    delta_cents = case.claimed_qty * UNIT_PRICE_CENTS
    arbiter = BlindBeamVisionArbiter(oracle=oracle)
    blind = arbiter.verify_discrepancy(case.doc_id, delta_cents, UNIT_PRICE_CENTS, po_qty=PO_QTY)
    primed = SimulatedPrimedVLMOracle(oracle, seed=42).verify_with_primed_prompt(
        case.doc_id, delta_cents, UNIT_PRICE_CENTS, po_qty=PO_QTY
    )
    entropy = BlindBeamVisionArbiter.compute_normalized_entropy(blind.blind_beam)
    primed_entropy = BlindBeamVisionArbiter.compute_normalized_entropy(primed.blind_beam)
    latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)

    payload = _base_payload(case, "instant")
    primed_top = primed.resolved_value
    payload.update(
        {
            "is_simulated": True,
            "live_status": "ok",
            "status_message": (
                "Deterministic Behavioral Simulation - demonstrates exact interface mechanics "
                "instantaneously without API latency."
            ),
            "provider": "calibrated-replay",
            "model": "SimulatedPrimedVLMOracle (seed=42)",
            "latency_ms": latency_ms,
            "primed": {
                "prompt": PRIMED_PROMPT_TEMPLATE.format(claimed_qty=case.claimed_qty),
                "raw_output": None if primed_top is None else str(primed_top),
                "parsed_value": primed_top,
                "approved_claim": primed.verdict == VisionVerdict.SELF_HEALED
                and primed_top == case.claimed_qty,
                **_result_payload(primed, primed_entropy),
            },
            "blind": {
                "prompt": BLIND_PROMPT,
                "samples": [c.raw_text for c in blind.blind_beam],
                **_result_payload(blind, entropy),
            },
            "final_verdict": blind.verdict.value,
        }
    )
    return payload


def _fallback_payload(case_id: str, mode: str, live_status: str, message: str) -> dict[str, Any]:
    payload = run_instant(case_id)
    payload.update(
        {
            "mode": mode,
            "live_status": live_status,
            "status_message": message,
            "is_simulated": True,
            "fallback_mode": "instant",
        }
    )
    return payload


def _image_b64(case: VisionCase) -> str:
    return base64.b64encode((CROPS_DIR / case.crop_file).read_bytes()).decode("ascii")


async def _call_openai_compat(
    client: httpx.AsyncClient,
    url: str,
    token: str,
    model: str,
    image_b64: str,
    prompt: str,
    temperature: float,
) -> str:
    body = {
        "model": model,
        "temperature": temperature,
        "max_tokens": 24,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": f"data:image/png;base64,{image_b64}"}},
                ],
            }
        ],
    }
    try:
        resp = await client.post(url, json=body, headers={"Authorization": f"Bearer {token}"})
    except httpx.TimeoutException as exc:
        raise ProviderError(None, "Provider timed out.") from exc
    except httpx.HTTPError as exc:
        raise ProviderError(None, _scrub(f"Network error: {type(exc).__name__}", token)) from exc
    if resp.status_code >= 400:
        raise ProviderError(resp.status_code, _scrub(resp.text, token))
    try:
        return str(resp.json()["choices"][0]["message"]["content"]).strip()
    except (KeyError, IndexError, ValueError) as exc:
        raise ProviderError(resp.status_code, "Unexpected provider response shape.") from exc


def _extract_gemini_text(payload: dict[str, Any]) -> str:
    """Extract final visible text from Gemini responses, skipping internal thinking parts."""
    parts = payload["candidates"][0]["content"]["parts"]
    visible = [str(p["text"]).strip() for p in parts if isinstance(p, dict) and "text" in p and not p.get("thought")]
    if visible:
        return " ".join(v for v in visible if v).strip()
    fallback = [str(p["text"]).strip() for p in parts if isinstance(p, dict) and "text" in p]
    if fallback:
        return " ".join(v for v in fallback if v).strip()
    raise KeyError("no text parts")


async def _call_gemini(
    client: httpx.AsyncClient,
    token: str,
    model: str,
    image_b64: str,
    prompt: str,
    temperature: float,
) -> str:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = {
        "contents": [
            {"parts": [{"inline_data": {"mime_type": "image/png", "data": image_b64}}, {"text": prompt}]}
        ],
        "generationConfig": {"temperature": temperature, "maxOutputTokens": 512},
    }
    try:
        resp = await client.post(url, json=body, headers={"x-goog-api-key": token})
    except httpx.TimeoutException as exc:
        raise ProviderError(None, "Provider timed out.") from exc
    except httpx.HTTPError as exc:
        raise ProviderError(None, _scrub(f"Network error: {type(exc).__name__}", token)) from exc
    if resp.status_code >= 400:
        raise ProviderError(resp.status_code, _scrub(resp.text, token))
    try:
        return _extract_gemini_text(resp.json())
    except (KeyError, IndexError, ValueError, TypeError) as exc:
        raise ProviderError(resp.status_code, "Unexpected provider response shape.") from exc


async def _call_provider(
    client: httpx.AsyncClient,
    provider: str,
    model: str,
    token: str,
    image_b64: str,
    prompt: str,
    temperature: float,
) -> str:
    if provider == "gemini":
        return await _call_gemini(client, token, model, image_b64, prompt, temperature)
    if provider == "groq":
        url = GROQ_URL
    elif provider == "openai":
        url = "https://api.openai.com/v1/chat/completions"
    else:
        url = HF_ROUTER_URL
    return await _call_openai_compat(client, url, token, model, image_b64, prompt, temperature)


def _format_provider_error(status: int | None, detail: str, mode: str) -> str:
    """Turn raw upstream error JSON into a concise, actionable human message."""
    code = ""
    message = detail
    try:
        parsed = json.loads(detail)
        err = parsed.get("error", parsed) if isinstance(parsed, dict) else {}
        if isinstance(err, str) and err.strip():
            message = err.strip()
        elif isinstance(err, dict):
            code = str(err.get("code") or "")
            if err.get("message"):
                message = str(err["message"])
    except (ValueError, TypeError):
        pass

    low = message.lower()
    if "add a card" in low or "billing/payment" in low or "pre-paid credits" in low:
        return (
            "Hugging Face now requires a credit card on router.huggingface.co — set a free cardless "
            "GROQ_API_KEY (console.groq.com/keys) or GEMINI_API_KEY (aistudio.google.com/apikey) on Render, "
            "or paste one directly in BYOK mode."
        )
    if code == "model_not_supported" or "not supported by any provider you have enabled" in low:
        return (
            "No vision model provider is currently enabled for this HF_TOKEN — add a free cardless "
            "GROQ_API_KEY or GEMINI_API_KEY on Render, or paste one in BYOK mode."
        )
    if status in (401, 403):
        if mode == "hf_open":
            return (
                "HF_TOKEN was rejected or lacks 'Make calls to Inference Providers' permission at "
                "huggingface.co/settings/tokens. Paste a valid key in BYOK mode."
            )
        return "The provider rejected the token. Paste a valid key in BYOK mode."
    if status == 429:
        return "The free provider is rate-limited right now. Switch to BYOK or Instant Demo."
    clean = re.sub(r"\s+", " ", message).strip()[:220]
    return f"Provider unavailable ({clean})."


async def _discover_hf_vision_models(client: httpx.AsyncClient, token: str) -> list[str]:
    """Query HF Router /v1/models for vision-capable models enabled on this token's account."""
    cache_key = token[:12]
    now = time.monotonic()
    cached = _HF_DISCOVERY_CACHE.get(cache_key)
    if cached is not None and (now - cached[0]) < _HF_DISCOVERY_TTL_S:
        return list(cached[1])

    try:
        resp = await client.get(
            HF_MODELS_URL,
            headers={"Authorization": f"Bearer {token}"},
            timeout=5.0,
        )
        if resp.status_code != 200:
            return []
        items = resp.json().get("data", [])
    except Exception:
        return []

    found: list[str] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        mid = str(item.get("id") or "").strip()
        if not mid or _EXCLUDE_IMAGE_GEN_RE.search(mid):
            continue
        arch = item.get("architecture") or {}
        modalities = (arch.get("input_modalities") if isinstance(arch, dict) else None) or item.get(
            "input_modalities"
        )
        has_image = isinstance(modalities, list) and any(str(m).lower() == "image" for m in modalities)
        if has_image or _VISION_MODEL_RE.search(mid):
            found.append(mid)

    def _rank(mid: str) -> tuple[int, str]:
        low = mid.lower()
        for idx, pat in enumerate(_VISION_RANK_PATTERNS):
            if pat in low:
                return (idx, low)
        return (len(_VISION_RANK_PATTERNS), low)

    found.sort(key=_rank)
    _HF_DISCOVERY_CACHE[cache_key] = (now, found)
    return list(found)


_GEMINI_DISCOVERY_CACHE: dict[str, tuple[float, list[str]]] = {}
_GEMINI_EXCLUDE_RE = re.compile(r"(?:tts|embedding|imagen|veo|audio|robotics|aqa|bison|gecko)", re.IGNORECASE)


async def _discover_gemini_models(client: httpx.AsyncClient, token: str) -> list[str]:
    """Query Google AI Studio /v1beta/models for active generateContent vision models."""
    cache_key = token[:12]
    now = time.monotonic()
    cached = _GEMINI_DISCOVERY_CACHE.get(cache_key)
    if cached is not None and (now - cached[0]) < _HF_DISCOVERY_TTL_S:
        return list(cached[1])

    try:
        resp = await client.get(GEMINI_MODELS_URL, headers={"x-goog-api-key": token}, timeout=5.0)
        if resp.status_code != 200:
            return []
        items = resp.json().get("models", [])
    except Exception:
        return []

    found: list[str] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        methods = item.get("supportedGenerationMethods") or []
        if "generateContent" not in methods:
            continue
        name = str(item.get("name") or "").removeprefix("models/").strip()
        if not name or _GEMINI_EXCLUDE_RE.search(name):
            continue
        low = name.lower()
        if "flash" in low or "gemma-3" in low:
            found.append(name)

    def _rank(mid: str) -> tuple[int, str]:
        low = mid.lower()
        if "flash-lite" in low:
            return (0, low)
        if "flash" in low:
            return (1, low)
        return (2, low)

    found.sort(key=_rank, reverse=False)
    # Prefer newest major/minor versions first within each tier
    found.sort(key=lambda m: (0 if "flash-lite" in m.lower() else (1 if "flash" in m.lower() else 2), [-int(x) for x in re.findall(r"\d+", m)] or [0]))
    _GEMINI_DISCOVERY_CACHE[cache_key] = (now, found)
    return list(found)


async def _run_live(
    mode: str,
    case_id: str,
    provider: str,
    models: tuple[str, ...],
    token: str,
    discover_hf: bool = False,
) -> dict[str, Any]:
    case = CASES[case_id]
    image_b64 = _image_b64(case)
    primed_prompt = PRIMED_PROMPT_TEMPLATE.format(claimed_qty=case.claimed_qty)
    t0 = time.perf_counter()
    last_error: ProviderError | None = None

    async with httpx.AsyncClient(timeout=28.0) as client:
        candidate_models = list(models)
        if discover_hf and provider == "hf":
            discovered = await _discover_hf_vision_models(client, token)
            if discovered:
                seen: set[str] = set()
                merged: list[str] = []
                for m in [*discovered, *candidate_models]:
                    if m not in seen:
                        seen.add(m)
                        merged.append(m)
                candidate_models = merged[:5]
            else:
                candidate_models = candidate_models[:5]

        tried: set[str] = set()
        idx = 0
        gemini_discovered = False
        while idx < len(candidate_models):
            model = candidate_models[idx]
            idx += 1
            if model in tried:
                continue
            tried.add(model)
            try:
                primed_raw, *blind_raw = await asyncio.gather(
                    _call_provider(client, provider, model, token, image_b64, primed_prompt, 0.2),
                    *[
                        _call_provider(client, provider, model, token, image_b64, BLIND_PROMPT, 0.7)
                        for _ in range(BLIND_SAMPLES)
                    ],
                )
            except ProviderError as exc:
                last_error = exc
                if exc.status in (401, 403, 429):
                    break
                if provider == "gemini" and exc.status == 404 and not gemini_discovered:
                    gemini_discovered = True
                    for dm in await _discover_gemini_models(client, token):
                        if dm not in tried and dm not in candidate_models:
                            candidate_models.append(dm)
                continue

            latency_ms = round((time.perf_counter() - t0) * 1000.0, 1)
            counts: Counter[int] = Counter()
            unreadable_count = 0
            for txt in blind_raw:
                val = _parse_int(txt)
                if val is not None:
                    counts[val] += 1
                else:
                    unreadable_count += 1
            total = max(1, len(blind_raw))
            beam = [
                BeamCandidate(raw_text=str(v), numeric_value=v, probability=round(c / total, 4))
                for v, c in counts.most_common()
            ]
            if unreadable_count > 0:
                beam.append(
                    BeamCandidate(
                        raw_text="UNREADABLE",
                        numeric_value=None,
                        probability=round(unreadable_count / total, 4),
                    )
                )
            beam.sort(key=lambda c: c.probability, reverse=True)
            oracle = DeterministicBeamOracle({case.doc_id: beam})
            arbiter = BlindBeamVisionArbiter(oracle=oracle)
            delta_cents = case.claimed_qty * UNIT_PRICE_CENTS
            blind = arbiter.verify_discrepancy(case.doc_id, delta_cents, UNIT_PRICE_CENTS, po_qty=PO_QTY)
            unreadable_dominant = bool(beam and beam[0].numeric_value is None)
            entropy = (
                1.0
                if (not blind.blind_beam or unreadable_dominant)
                else BlindBeamVisionArbiter.compute_normalized_entropy(blind.blind_beam)
            )

            primed_val = _parse_int(primed_raw)
            approved = primed_val == case.claimed_qty
            payload = _base_payload(case, mode)
            payload.update(
                {
                    "is_simulated": False,
                    "live_status": "ok",
                    "status_message": f"Live result from {model} via {provider}. Real model output, real latency.",
                    "provider": provider,
                    "model": model,
                    "latency_ms": latency_ms,
                    "primed": {
                        "prompt": primed_prompt,
                        "raw_output": primed_raw,
                        "parsed_value": primed_val,
                        "approved_claim": approved,
                        "verdict": "SELF_HEALED" if approved else "REJECTED_CLAIM",
                        "resolved_value": primed_val,
                    },
                    "blind": {
                        "prompt": BLIND_PROMPT,
                        "samples": blind_raw,
                        **_result_payload(blind, entropy),
                    },
                    "final_verdict": blind.verdict.value,
                }
            )
            return payload

    status = last_error.status if last_error else None
    detail = last_error.message if last_error else "Unknown provider error."
    msg = _format_provider_error(status, detail, mode)
    live_status = "requires_key_or_rate_limited" if mode == "hf_open" else "provider_error"
    return _fallback_payload(case_id, mode, live_status, f"{msg} Showing calibrated replay instead.")


async def run_layer3_verification(
    mode: str,
    case_id: str,
    provider: str = "hf",
    model: str | None = None,
    provider_key: str | None = None,
) -> dict[str, Any]:
    """Dispatch a Layer 3 verification in one of the three modes."""
    if case_id not in CASES:
        raise KeyError(case_id)
    if mode == "instant":
        return run_instant(case_id)

    if mode == "hf_open":
        groq_key = os.environ.get("GROQ_API_KEY")
        gemini_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        hf_key = provider_key or os.environ.get("HF_TOKEN") or os.environ.get("HUGGINGFACEHUB_API_TOKEN")

        if groq_key and not provider_key:
            models = (model,) if model else (DEFAULT_MODELS["groq"],)
            return await _run_live(mode, case_id, "groq", models, groq_key)
        if gemini_key and not provider_key:
            models = (model,) if model else GEMINI_MODELS
            return await _run_live(mode, case_id, "gemini", models, gemini_key)
        if hf_key:
            models = (model,) if model else HF_MODELS
            return await _run_live(mode, case_id, "hf", models, hf_key, discover_hf=(model is None))

        return _fallback_payload(
            case_id,
            mode,
            "requires_key_or_rate_limited",
            "No free VLM key is configured on this server yet. Add a free cardless GROQ_API_KEY or "
            "GEMINI_API_KEY on Render, or switch to BYOK. Showing calibrated replay instead.",
        )

    if mode == "byok":
        if not provider_key:
            raise ValueError("BYOK mode requires the X-Provider-Key header.")
        if provider not in DEFAULT_MODELS:
            raise ValueError("provider must be one of: groq, gemini, openai, hf")
        return await _run_live(mode, case_id, provider, (model or DEFAULT_MODELS[provider],), provider_key)

    raise ValueError("mode must be one of: instant, hf_open, byok")

