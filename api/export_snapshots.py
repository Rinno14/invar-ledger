"""Export deterministic engine snapshots for the zero-latency client fallback.

Run from the repo root:  python -m api.export_snapshots
The Next.js app embeds these so it keeps working with the FastAPI service offline.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from fastapi.testclient import TestClient

from api.main import ROOT_DIR, app

OUT_DIR = ROOT_DIR / "web" / "src" / "lib" / "data"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    client = TestClient(app)

    shutil.copyfile(ROOT_DIR / "benchmarks" / "results.json", OUT_DIR / "results.json")

    layer2 = {
        "on": client.post("/api/layer2/flow", json={"lock_paid_ledger": True}).json(),
        "off": client.post("/api/layer2/flow", json={"lock_paid_ledger": False}).json(),
    }
    layer3 = {
        case: client.post("/api/layer3/verify", json={"mode": "instant", "case_id": case}).json()
        for case in ("case_a", "case_b", "case_c")
    }
    flagship = client.get("/api/flagship").json()
    flagship_summary = {
        "stage_latencies_ms": flagship["stage_latencies_ms"],
        "total_latency_ms": flagship["total_latency_ms"],
        "unbacked_invoice_deltas": flagship["flow_result"]["unbacked_invoice_deltas"],
    }

    for name, payload in (
        ("layer2.json", layer2),
        ("layer3.json", layer3),
        ("flagship.json", flagship_summary),
    ):
        Path(OUT_DIR / name).write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(f"Wrote snapshots to {OUT_DIR}")


if __name__ == "__main__":
    main()
