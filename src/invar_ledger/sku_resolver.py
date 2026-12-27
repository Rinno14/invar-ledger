"""Layer 1: Zero-Shot Multi-Invariant Opaque SKU & UoM Discovery Engine."""

from __future__ import annotations

import math
import re
from collections.abc import Sequence
from dataclasses import dataclass

import numpy as np
from scipy.optimize import linear_sum_assignment

from invar_ledger.embedder import TextEmbedder, get_default_embedder
from invar_ledger.schemas import (
    UOM_RANK,
    CatalogSKU,
    InvoiceLineInput,
    SKUAction,
    SKUMatchDecision,
    UoM,
)

K_PACK: tuple[int, ...] = (1, 2, 4, 5, 6, 8, 10, 12, 16, 20, 24, 25, 36, 48, 50, 100, 144)

K_PRIOR_WEIGHTS: dict[int, float] = {
    1: 1.00,
    2: 0.86,
    4: 0.85,
    5: 0.86,
    6: 1.00,
    8: 0.85,
    10: 1.00,
    12: 1.00,
    16: 0.82,
    20: 0.86,
    24: 1.00,
    25: 0.84,
    36: 0.84,
    48: 0.84,
    50: 1.00,
    100: 1.00,
    144: 0.84,
}

DOMAIN_NOUNS: frozenset[str] = frozenset(
    {
        "valve",
        "flange",
        "gasket",
        "steel",
        "stainless",
        "ss",
        "pump",
        "bolt",
        "pipe",
        "inch",
        "mm",
        "tape",
        "motor",
        "sensor",
        "bearing",
        "seal",
        "hose",
        "clamp",
        "bronze",
        "brass",
        "copper",
        "iron",
        "carbon",
        "ptfe",
        "viton",
        "teflon",
        "hydraulic",
        "pneumatic",
        "actuator",
        "solenoid",
        "gauge",
        "coupler",
        "fitting",
        "adapter",
        "union",
        "washer",
        "nut",
        "fastener",
        "transducer",
        "diaphragm",
        "elbow",
        "tee",
        "reducer",
        "bushing",
        "coupling",
        "strainer",
        "regulator",
        "manifold",
        "cylinder",
        "filter",
        "cartridge",
        "impeller",
        "shaft",
        "housing",
        "assembly",
        "schedule",
        "pressure",
        "flow",
        "ball",
        "check",
        "butterfly",
    }
)

GENERIC_CODE_PREFIXES: frozenset[str] = frozenset(
    {"part", "pn", "p/n", "item", "sku", "ref", "code", "no", "id", "lot", "cat", "mat", "mfg"}
)


@dataclass
class AliasEntry:
    """Stored alias mapping in the deterministic AliasKnowledgeGraph."""

    canonical_sku_id: str
    scale_k: int
    confirmations: int
    active: bool = True


class AliasKnowledgeGraph:
    """O(1) deterministic alias cache keyed by (vendor_id, raw_description.lower(), uom)."""

    def __init__(self, auto_promote_threshold: float = 0.88, min_confirmations: int = 2) -> None:
        self.auto_promote_threshold = auto_promote_threshold
        self.min_confirmations = min_confirmations
        self._store: dict[tuple[str, str, UoM], AliasEntry] = {}

    @staticmethod
    def _normalize_key(vendor_id: str, raw_description: str, uom: UoM) -> tuple[str, str, UoM]:
        return (vendor_id.strip().lower(), raw_description.strip().lower(), uom)

    def lookup(self, vendor_id: str, raw_description: str, uom: UoM) -> AliasEntry | None:
        key = self._normalize_key(vendor_id, raw_description, uom)
        entry = self._store.get(key)
        if entry is not None and entry.active:
            return entry
        return None

    def register_alias(
        self,
        vendor_id: str,
        raw_description: str,
        uom: UoM,
        canonical_sku_id: str,
        scale_k: int,
        confirmations: int = 2,
    ) -> AliasEntry:
        key = self._normalize_key(vendor_id, raw_description, uom)
        entry = AliasEntry(
            canonical_sku_id=canonical_sku_id,
            scale_k=scale_k,
            confirmations=confirmations,
            active=True,
        )
        self._store[key] = entry
        return entry

    def record_observation(
        self,
        vendor_id: str,
        raw_description: str,
        uom: UoM,
        canonical_sku_id: str,
        scale_k: int,
        confidence: float,
    ) -> AliasEntry:
        key = self._normalize_key(vendor_id, raw_description, uom)
        existing = self._store.get(key)
        if existing is not None and existing.canonical_sku_id == canonical_sku_id and existing.scale_k == scale_k:
            existing.confirmations += 1
            if existing.confirmations >= self.min_confirmations or confidence >= self.auto_promote_threshold:
                existing.active = True
            return existing

        is_active = confidence >= self.auto_promote_threshold or self.min_confirmations <= 1
        entry = AliasEntry(
            canonical_sku_id=canonical_sku_id,
            scale_k=scale_k,
            confirmations=1,
            active=is_active,
        )
        self._store[key] = entry
        return entry

    def __len__(self) -> int:
        return sum(1 for e in self._store.values() if e.active)


def compute_opaque_text_gate(raw_description: str) -> float:
    """Compute alpha_text(b) in [0, 1] measuring semantic richness vs. opaque vendor part codes."""
    text = raw_description.strip()
    if not text:
        return 0.0

    raw_tokens = text.split()
    if not raw_tokens:
        return 0.0

    code_like_count = 0
    domain_word_count = 0
    meaningful_alpha_chars = 0

    for tok in raw_tokens:
        clean_lower = tok.lower().strip(".,;:()[]{}\"'")
        if not clean_lower:
            continue

        sub_words = [w for w in re.split(r"[^a-zA-Z]+", clean_lower) if w]
        has_domain_word = any(w in DOMAIN_NOUNS for w in sub_words)
        if has_domain_word:
            domain_word_count += sum(1 for w in sub_words if w in DOMAIN_NOUNS)

        has_digit = any(ch.isdigit() for ch in clean_lower)
        has_code_sym = any(ch in "#/_-" for ch in clean_lower)

        if clean_lower in GENERIC_CODE_PREFIXES:
            code_like_count += 1
        elif (has_digit or has_code_sym) and not has_domain_word:
            code_like_count += 1
        else:
            alpha_only = "".join(ch for ch in clean_lower if ch.isalpha())
            if clean_lower not in GENERIC_CODE_PREFIXES and len(alpha_only) >= 3:
                meaningful_alpha_chars += len(alpha_only)

    total_tokens = len(raw_tokens)
    code_ratio = code_like_count / max(1, total_tokens)

    if domain_word_count == 0 and (code_ratio >= 0.5 or meaningful_alpha_chars <= 5):
        return round(max(0.01, 0.04 * (1.0 - code_ratio)), 4)

    domain_score = min(1.0, domain_word_count / 2.5)
    alpha_len_score = min(1.0, meaningful_alpha_chars / 18.0)
    non_code_score = 1.0 - 0.85 * code_ratio

    alpha = (0.55 * domain_score + 0.30 * alpha_len_score + 0.15 * non_code_score) * non_code_score
    return round(float(np.clip(alpha, 0.0, 1.0)), 4)


@dataclass
class CandidateEvaluation:
    """Detailed per-candidate multi-invariant scoring breakdown."""

    sku: CatalogSKU
    scale_k: int
    total_score: float
    hard_feasible: bool
    alpha_text: float
    modality_scores: dict[str, float]
    active_modalities: list[str]
    normalized_weights: dict[str, float]
    strong_invariant_count: int
    uncertainty_haircut_applied: bool
    eps_price: float
    eps_weight: float | None
    k_residuals: dict[int, float]
    rationale: str


class MultiInvariantSKUResolver:
    """Layer 1 Zero-Shot Multi-Invariant Opaque SKU & UoM Discovery Resolver."""

    def __init__(
        self,
        catalog: Sequence[CatalogSKU],
        embedder: TextEmbedder | None = None,
        alias_graph: AliasKnowledgeGraph | None = None,
        open_set_threshold: float = 0.62,
        auto_promote_threshold: float = 0.88,
        price_beta: float = 10.0,
        weight_gamma: float = 8.0,
    ) -> None:
        self.catalog: list[CatalogSKU] = list(catalog)
        self.catalog_by_id: dict[str, CatalogSKU] = {s.sku_id: s for s in self.catalog}
        self.open_set_threshold = open_set_threshold
        self.auto_promote_threshold = auto_promote_threshold
        self.price_beta = price_beta
        self.weight_gamma = weight_gamma
        self.alias_graph = alias_graph if alias_graph is not None else AliasKnowledgeGraph(auto_promote_threshold)

        corpus = [s.canonical_name for s in self.catalog] + [s.sku_id for s in self.catalog]
        self.embedder: TextEmbedder = embedder if embedder is not None else get_default_embedder(corpus)
        self.embedder.fit(corpus)

        # Precompute catalog text embeddings and historical PO context centroids
        if self.catalog:
            names = [s.canonical_name for s in self.catalog]
            self._catalog_embeddings: dict[str, np.ndarray] = {
                s.sku_id: vec for s, vec in zip(self.catalog, self.embedder.encode(names), strict=True)
            }
        else:
            self._catalog_embeddings = {}

        self._context_centroids: dict[str, np.ndarray | None] = {}
        for s in self.catalog:
            if s.historical_cooccurring_skus:
                self._context_centroids[s.sku_id] = self._compute_sku_set_centroid(s.historical_cooccurring_skus)
            else:
                self._context_centroids[s.sku_id] = None

    def _compute_sku_set_centroid(self, sku_ids: Sequence[str]) -> np.ndarray | None:
        if not sku_ids:
            return None
        vecs: list[np.ndarray] = []
        missing_ids: list[str] = []
        for sid in sku_ids:
            if sid in self._catalog_embeddings:
                vecs.append(self._catalog_embeddings[sid])
            else:
                missing_ids.append(sid)
        if missing_ids:
            encoded_missing = self.embedder.encode(missing_ids)
            for row in encoded_missing:
                vecs.append(row)
        if not vecs:
            return None
        mean_vec = np.mean(np.stack(vecs, axis=0), axis=0)
        norm = float(np.linalg.norm(mean_vec))
        if norm > 1e-12:
            mean_vec = mean_vec / norm
        return mean_vec

    def prune_candidates(self, line: InvoiceLineInput) -> list[CatalogSKU]:
        """Filter catalog candidates C(b) using hard operational invariants."""
        candidates: list[CatalogSKU] = []
        for sku in self.catalog:
            if sku.vendor_id != line.vendor_id:
                continue
            if sku.ship_to_facility != line.ship_to_facility and sku.gl_account != line.gl_account:
                continue
            if line.hs_code and sku.hs_code:
                if line.hs_code.strip()[:4] != sku.hs_code.strip()[:4]:
                    continue
            candidates.append(sku)
        return candidates

    @staticmethod
    def _valid_pack_factors(line_uom: UoM, base_uom: UoM, raw_description: str) -> list[int]:
        rank_b = UOM_RANK[line_uom]
        rank_a = UOM_RANK[base_uom]
        if rank_b < rank_a:
            return []
        if rank_b > rank_a:
            return [k for k in K_PACK if k > 1]
        # rank_b == rank_a: check if an explicit pack multiplier is written in text
        explicit_match = re.search(r"\b(?:pack\s+of|pk\s*of|x)\s*(\d+)\b", raw_description.lower())
        if explicit_match:
            val = int(explicit_match.group(1))
            if val in K_PACK:
                return [1, val] if val != 1 else [1]
        return [1]

    def evaluate_candidate(
        self,
        line: InvoiceLineInput,
        sku: CatalogSKU,
        line_vec: np.ndarray | None = None,
        line_ctx_vec: np.ndarray | None = None,
        alpha_text: float | None = None,
    ) -> CandidateEvaluation:
        """Evaluate all physical, contextual, temporal, and semantic invariants for (b, a)."""
        if alpha_text is None:
            alpha_text = compute_opaque_text_gate(line.raw_description)
        if line_vec is None:
            line_vec = self.embedder.encode([line.raw_description])[0]

        valid_ks = self._valid_pack_factors(line.uom, sku.base_uom, line.raw_description)
        if not valid_ks:
            return CandidateEvaluation(
                sku=sku,
                scale_k=1,
                total_score=0.0,
                hard_feasible=False,
                alpha_text=alpha_text,
                modality_scores={},
                active_modalities=[],
                normalized_weights={},
                strong_invariant_count=0,
                uncertainty_haircut_applied=False,
                eps_price=float("inf"),
                eps_weight=None,
                k_residuals={},
                rationale=f"UoM partial-order violation: {line.uom.value} < {sku.base_uom.value}",
            )

        # 1. Discrete Packaging Prior, Log-Ratio Price Invariant & Joint Physical Weight Consistency
        k_residuals: dict[int, float] = {}
        weight_present = line.gross_weight_kg is not None and sku.unit_weight_kg > 0
        w_net = (
            max(0.01, line.gross_weight_kg - line.tare_weight_kg)
            if (weight_present and line.gross_weight_kg is not None)
            else 0.0
        )

        def _joint_k_loss(k: int) -> float:
            eps_p = k_residuals[k]
            prior_penalty = -0.10 * math.log(max(1e-6, K_PRIOR_WEIGHTS.get(k, 0.84)))
            if weight_present and eps_p <= 0.12:
                ew_unit = abs(math.log(w_net / float(k * sku.unit_weight_kg)))
                ew_tot = abs(math.log(w_net / float(max(1, line.billed_qty) * k * sku.unit_weight_kg)))
                eps_w = min(ew_unit, ew_tot)
                return 0.45 * eps_p + 0.55 * eps_w + prior_penalty
            return eps_p + prior_penalty

        for k in valid_ks:
            ratio = line.unit_price_cents / float(k * sku.unit_price_cents)
            k_residuals[k] = abs(math.log(max(1e-9, ratio)))

        k_star = min(valid_ks, key=_joint_k_loss)
        eps_price = k_residuals[k_star]
        if eps_price > 0.12:
            s_price = 0.0
            price_feasible = False
        else:
            s_price = float(math.exp(-self.price_beta * eps_price) * K_PRIOR_WEIGHTS.get(k_star, 0.84))
            price_feasible = True

        # 2. Physical BoL Weight Invariant (using exact same k_star)
        eps_weight: float | None = None
        weight_feasible = True
        s_weight = 0.0
        if weight_present and line.gross_weight_kg is not None:
            eps_unit = abs(math.log(w_net / float(k_star * sku.unit_weight_kg)))
            eps_total = abs(math.log(w_net / float(max(1, line.billed_qty) * k_star * sku.unit_weight_kg)))
            eps_weight = min(eps_unit, eps_total)
            if eps_weight > 0.15:
                s_weight = float(0.15 * math.exp(-self.weight_gamma * eps_weight))
                if eps_weight > 0.22:
                    weight_feasible = False
                    s_weight = 0.0
            else:
                s_weight = float(math.exp(-self.weight_gamma * eps_weight))

        # 3. Inductive PO Co-Occurrence Context Similarity
        ctx_present = len(line.cooccurring_known_skus) > 0
        s_ctx = 0.0
        if ctx_present:
            if line_ctx_vec is None:
                line_ctx_vec = self._compute_sku_set_centroid(line.cooccurring_known_skus)
            cand_ctx_vec = self._context_centroids.get(sku.sku_id)
            emb_sim = 0.0
            if line_ctx_vec is not None and cand_ctx_vec is not None:
                emb_sim = float(max(0.0, np.dot(line_ctx_vec, cand_ctx_vec)))

            b_set = set(line.cooccurring_known_skus)
            a_set = set(sku.historical_cooccurring_skus)
            if b_set and a_set:
                inter = len(b_set & a_set)
                union = len(b_set | a_set)
                jaccard = inter / float(union)
                recall = inter / float(len(b_set))
                set_sim = 0.5 * jaccard + 0.5 * recall
                s_ctx = float(np.clip(0.35 * emb_sim + 0.65 * set_sim, 0.0, 1.0))
            else:
                s_ctx = float(np.clip(0.5 * emb_sim, 0.0, 1.0))

        # 4. Temporal Death-Birth Substitution Signal
        same_invoice_collision = sku.sku_id in line.cooccurring_known_skus
        delta_days = line.day_index - sku.last_ordered_day
        if same_invoice_collision:
            s_temp = 0.0
        elif 0 < delta_days <= 45:
            s_temp = float(1.0 - 0.12 * (abs(delta_days - 15) / 30.0))
        elif delta_days > 45:
            s_temp = float(max(0.40, math.exp(-(delta_days - 45) / 60.0)))
        else:
            s_temp = 0.45

        # 5. Text Semantic Similarity
        cat_vec = self._catalog_embeddings.get(sku.sku_id)
        if cat_vec is not None:
            s_text = float(np.clip(np.dot(line_vec, cat_vec), 0.0, 1.0))
        else:
            s_text = 0.0

        # 6. Modality-Gated Fusion & Missing-Modality Dynamic Renormalization
        raw_weights: dict[str, float] = {}
        modality_scores: dict[str, float] = {}

        if alpha_text >= 0.10:
            raw_weights["text"] = alpha_text * 0.30
            modality_scores["text"] = round(s_text, 4)

        if ctx_present:
            raw_weights["po_context"] = 0.25
            modality_scores["po_context"] = round(s_ctx, 4)

        raw_weights["price_ratio"] = 0.25
        modality_scores["price_ratio"] = round(s_price, 4)

        if weight_present:
            raw_weights["bol_weight"] = 0.25
            modality_scores["bol_weight"] = round(s_weight, 4)

        raw_weights["temporal"] = 0.10
        modality_scores["temporal"] = round(s_temp, 4)

        weight_sum = sum(raw_weights.values())
        normalized_weights = {m: w / weight_sum for m, w in raw_weights.items()}
        active_modalities = list(normalized_weights.keys())

        fused_score = sum(normalized_weights[m] * modality_scores[m] for m in active_modalities)

        # Count independent strong structural invariants
        strong_invariants = [
            m for m in ("po_context", "price_ratio", "bol_weight") if m in active_modalities
        ]
        strong_count = len(strong_invariants)
        haircut_applied = False
        if strong_count < 2:
            fused_score *= 0.85
            haircut_applied = True

        # Mutual exclusivity or hard physical constraint checks
        hard_feasible = price_feasible and weight_feasible and not same_invoice_collision
        if same_invoice_collision:
            fused_score *= 0.20
        if not price_feasible or not weight_feasible:
            fused_score *= 0.30
        if alpha_text >= 0.65 and s_text < 0.15:
            # High semantic clarity but text completely mismatches candidate
            fused_score *= 0.45
            hard_feasible = False

        fused_score = float(np.clip(fused_score, 0.0, 1.0))
        rationale = (
            f"sku={sku.sku_id}, k*={k_star}, eps_p={eps_price:.4f}, "
            f"eps_w={eps_weight if eps_weight is not None else -1.0:.4f}, "
            f"alpha_text={alpha_text:.3f}, strong_invariants={strong_count}, "
            f"haircut={haircut_applied}, score={fused_score:.4f}"
        )

        return CandidateEvaluation(
            sku=sku,
            scale_k=k_star,
            total_score=fused_score,
            hard_feasible=hard_feasible,
            alpha_text=alpha_text,
            modality_scores=modality_scores,
            active_modalities=active_modalities,
            normalized_weights=normalized_weights,
            strong_invariant_count=strong_count,
            uncertainty_haircut_applied=haircut_applied,
            eps_price=eps_price,
            eps_weight=eps_weight,
            k_residuals=k_residuals,
            rationale=rationale,
        )

    def resolve_batch(
        self,
        lines: Sequence[InvoiceLineInput],
        update_alias_cache: bool = True,
    ) -> list[SKUMatchDecision]:
        """Resolve a batch of invoice lines using Alias Cache + Open-Set M x (N + M) Hungarian Assignment."""
        if not lines:
            return []

        decisions: list[SKUMatchDecision | None] = [None] * len(lines)
        unresolved_indices: list[int] = []

        # Step 1: O(1) Alias Knowledge Graph cache check
        for idx, line in enumerate(lines):
            cached = self.alias_graph.lookup(line.vendor_id, line.raw_description, line.uom)
            if cached is not None and cached.canonical_sku_id in self.catalog_by_id:
                alpha = compute_opaque_text_gate(line.raw_description)
                k = cached.scale_k
                decisions[idx] = SKUMatchDecision(
                    line_id=line.line_id,
                    raw_description=line.raw_description,
                    action=SKUAction.ALIAS_CACHE_HIT,
                    matched_sku_id=cached.canonical_sku_id,
                    scale_k=k,
                    canonical_qty=line.billed_qty * k,
                    canonical_unit_price_cents=round(line.unit_price_cents / k),
                    confidence=1.0,
                    alpha_text=alpha,
                    modality_scores={"alias_cache": 1.0},
                    active_modalities=["alias_cache"],
                    rationale=(
                        f"O(1) deterministic alias cache hit -> {cached.canonical_sku_id} "
                        f"(k*={k}, confirmations={cached.confirmations})"
                    ),
                )
            else:
                unresolved_indices.append(idx)

        if not unresolved_indices:
            return [d for d in decisions if d is not None]

        # Step 2: Group unresolved lines by invoice_id so Hungarian assignment operates per-invoice
        invoice_groups: dict[str, list[int]] = {}
        for idx in unresolved_indices:
            inv_id = lines[idx].invoice_id
            invoice_groups.setdefault(inv_id, []).append(idx)

        for inv_indices in invoice_groups.values():
            batch_lines = [lines[i] for i in inv_indices]
            cost_matrix, eval_grid, candidate_list = self.build_open_set_cost_matrix(batch_lines)
            row_ind, col_ind = linear_sum_assignment(cost_matrix)

            n_cands = len(candidate_list)
            for r, c in zip(row_ind, col_ind, strict=True):
                global_idx = inv_indices[r]
                line = lines[global_idx]
                alpha = compute_opaque_text_gate(line.raw_description)

                if c >= n_cands:
                    # Assigned to one of the M dedicated NEW_SKU dummy columns
                    best_eval = self._best_eval_for_row(eval_grid[r])
                    decisions[global_idx] = SKUMatchDecision(
                        line_id=line.line_id,
                        raw_description=line.raw_description,
                        action=SKUAction.CREATE_NEW_SKU,
                        matched_sku_id=None,
                        scale_k=None,
                        canonical_qty=None,
                        canonical_unit_price_cents=None,
                        confidence=round(1.0 - float(cost_matrix[r, c]), 4),
                        alpha_text=alpha,
                        modality_scores=best_eval.modality_scores if best_eval else {},
                        active_modalities=best_eval.active_modalities if best_eval else [],
                        rationale=(
                            f"Open-set rejection into dedicated NEW_SKU dummy column {c - n_cands} "
                            f"(max candidate score < tau={self.open_set_threshold:.2f})"
                        ),
                    )
                else:
                    ev = eval_grid[r][c]
                    assert ev is not None
                    k = ev.scale_k
                    conf = round(ev.total_score, 4)
                    if ev.uncertainty_haircut_applied or conf < self.auto_promote_threshold:
                        action = SKUAction.MATCHED_NEEDS_REVIEW
                    else:
                        action = SKUAction.AUTO_MATCHED

                    if update_alias_cache and action == SKUAction.AUTO_MATCHED:
                        self.alias_graph.record_observation(
                            line.vendor_id,
                            line.raw_description,
                            line.uom,
                            ev.sku.sku_id,
                            k,
                            conf,
                        )

                    decisions[global_idx] = SKUMatchDecision(
                        line_id=line.line_id,
                        raw_description=line.raw_description,
                        action=action,
                        matched_sku_id=ev.sku.sku_id,
                        scale_k=k,
                        canonical_qty=line.billed_qty * k,
                        canonical_unit_price_cents=round(line.unit_price_cents / k),
                        confidence=conf,
                        alpha_text=ev.alpha_text,
                        modality_scores=ev.modality_scores,
                        active_modalities=ev.active_modalities,
                        rationale=ev.rationale,
                    )

        return [d for d in decisions if d is not None]

    def resolve_line(self, line: InvoiceLineInput, update_alias_cache: bool = True) -> SKUMatchDecision:
        """Convenience method to resolve a single invoice line."""
        return self.resolve_batch([line], update_alias_cache=update_alias_cache)[0]

    def build_open_set_cost_matrix(
        self,
        batch_lines: Sequence[InvoiceLineInput],
    ) -> tuple[np.ndarray, list[list[CandidateEvaluation | None]], list[CatalogSKU]]:
        """Build the M x (N + M) Open-Set Hungarian assignment cost matrix."""
        m_lines = len(batch_lines)
        # Union of pruned candidates across the invoice batch
        cand_map: dict[str, CatalogSKU] = {}
        pruned_per_line: list[set[str]] = []
        for line in batch_lines:
            cands = self.prune_candidates(line)
            pruned_per_line.append({c.sku_id for c in cands})
            for c in cands:
                cand_map[c.sku_id] = c

        candidate_list = list(cand_map.values())
        n_cands = len(candidate_list)

        # Cost matrix has shape M x (N + M)
        dummy_cost = 1.0 - self.open_set_threshold
        cost_matrix = np.full((m_lines, n_cands + m_lines), 10.0, dtype=np.float64)
        eval_grid: list[list[CandidateEvaluation | None]] = [
            [None for _ in range(n_cands)] for _ in range(m_lines)
        ]

        line_vecs = self.embedder.encode([b.raw_description for b in batch_lines])

        for i, line in enumerate(batch_lines):
            alpha = compute_opaque_text_gate(line.raw_description)
            ctx_vec = self._compute_sku_set_centroid(line.cooccurring_known_skus)
            allowed_ids = pruned_per_line[i]

            for j, sku in enumerate(candidate_list):
                if sku.sku_id not in allowed_ids:
                    cost_matrix[i, j] = 2.0
                    continue
                ev = self.evaluate_candidate(
                    line=line,
                    sku=sku,
                    line_vec=line_vecs[i],
                    line_ctx_vec=ctx_vec,
                    alpha_text=alpha,
                )
                eval_grid[i][j] = ev
                incompat_penalty = 0.0 if ev.hard_feasible else 0.50
                cost_matrix[i, j] = (1.0 - ev.total_score) + incompat_penalty

            # Dedicated dummy column N + i for line i (plus high cost off-diagonal dummy cells)
            for d_idx in range(m_lines):
                cost_matrix[i, n_cands + d_idx] = dummy_cost if d_idx == i else dummy_cost + 1e-4

        return cost_matrix, eval_grid, candidate_list

    @staticmethod
    def _best_eval_for_row(row_evals: Sequence[CandidateEvaluation | None]) -> CandidateEvaluation | None:
        valid = [ev for ev in row_evals if ev is not None]
        if not valid:
            return None
        return max(valid, key=lambda ev: ev.total_score)
