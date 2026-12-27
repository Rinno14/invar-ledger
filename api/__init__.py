"""InvarLedger FastAPI service wrapping the verified `invar_ledger` Python engine."""

from __future__ import annotations

__all__ = ["app"]


def __getattr__(name: str):  # pragma: no cover - lazy import keeps `import api` cheap
    if name == "app":
        from api.main import app

        return app
    raise AttributeError(name)

