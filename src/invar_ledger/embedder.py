"""Pluggable text embedder with deterministic offline TF-IDF default and optional BGE-Base upgrade."""

from __future__ import annotations

import os
from collections.abc import Sequence
from typing import Protocol, runtime_checkable

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion
from sklearn.preprocessing import normalize

DEFAULT_DOMAIN_CORPUS: tuple[str, ...] = (
    "2-inch ss flow valve stainless steel industrial pipe fitting",
    "high pressure ball valve flange gasket bolt kit",
    "centrifugal bronze pump motor assembly housing",
    "hydraulic seal bearing clamp hose coupling sensor",
    "carbon steel weld neck flange 4-inch schedule 40",
    "ptfe thread seal tape teflon industrial plumbing",
    "pneumatic actuator solenoid control valve 24v dc",
    "viton o-ring elastomer gasket seal kit metric",
    "heavy duty hex bolt nut washer fastener grade 8",
    "pressure gauge transmitter transducer stainless diaphragm",
    "double braided hydraulic hose fitting adapter",
    "cast iron check valve wafer butterfly valve",
    "rotary shaft seal ball bearing pillow block",
    "copper tubing compression sleeve ferrule union",
    "polypropylene camlock quick disconnect coupler",
)


@runtime_checkable
class TextEmbedder(Protocol):
    """Protocol for dense unit-norm text embedding models."""

    def fit(self, corpus: Sequence[str]) -> TextEmbedder:
        """Optionally fit or adapt vocabulary on a catalog corpus."""
        ...

    def encode(self, texts: Sequence[str]) -> np.ndarray:
        """Encode texts into an (N, D) float64 array of unit-L2-normalized rows."""
        ...


class LocalDeterministicEmbedder:
    """Guaranteed-offline, <5ms word + char_wb TF-IDF embedder normalized to unit L2 norm."""

    def __init__(self, initial_corpus: Sequence[str] | None = None) -> None:
        self._vectorizer = FeatureUnion(
            transformer_list=[
                (
                    "word",
                    TfidfVectorizer(
                        analyzer="word",
                        ngram_range=(1, 2),
                        lowercase=True,
                        token_pattern=r"(?u)\b[a-zA-Z0-9_#-]{2,}\b",
                        sublinear_tf=True,
                    ),
                ),
                (
                    "char_wb",
                    TfidfVectorizer(
                        analyzer="char_wb",
                        ngram_range=(3, 5),
                        lowercase=True,
                        sublinear_tf=True,
                    ),
                ),
            ]
        )
        self._is_fitted = False
        self.fit(list(initial_corpus) if initial_corpus else [])

    def fit(self, corpus: Sequence[str]) -> LocalDeterministicEmbedder:
        combined = list(DEFAULT_DOMAIN_CORPUS) + [t for t in corpus if t and t.strip()]
        self._vectorizer.fit(combined)
        self._is_fitted = True
        return self

    def encode(self, texts: Sequence[str]) -> np.ndarray:
        if not self._is_fitted:
            self.fit([])
        if len(texts) == 0:
            dim = len(self._vectorizer.get_feature_names_out())
            return np.zeros((0, dim), dtype=np.float64)
        cleaned = [t if t and t.strip() else "empty_token" for t in texts]
        sparse_mat = self._vectorizer.transform(cleaned)
        normed = normalize(sparse_mat, norm="l2", axis=1, copy=False)
        dense = normed.toarray().astype(np.float64)
        return dense


class BGEEmbedder:
    """Optional wrapper around sentence_transformers BAAI/bge-base-en-v1.5."""

    def __init__(self, model_name: str = "BAAI/bge-base-en-v1.5") -> None:
        from sentence_transformers import SentenceTransformer

        self._model = SentenceTransformer(model_name)

    def fit(self, corpus: Sequence[str]) -> BGEEmbedder:
        return self

    def encode(self, texts: Sequence[str]) -> np.ndarray:
        if len(texts) == 0:
            return np.zeros((0, 768), dtype=np.float64)
        vecs = self._model.encode(
            list(texts),
            normalize_embeddings=True,
            show_progress_bar=False,
            convert_to_numpy=True,
        )
        return np.asarray(vecs, dtype=np.float64)


def get_default_embedder(corpus: Sequence[str] | None = None) -> TextEmbedder:
    """Return BGEEmbedder if INVAR_USE_BGE=1 and available, otherwise LocalDeterministicEmbedder."""
    if os.environ.get("INVAR_USE_BGE") == "1":
        try:
            embedder: TextEmbedder = BGEEmbedder()
            if corpus:
                embedder.fit(corpus)
            return embedder
        except Exception:
            pass
    return LocalDeterministicEmbedder(initial_corpus=corpus)
