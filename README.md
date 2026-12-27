<p align="center">
  <img src="assets/invar-ledger-banner.svg" alt="InvarLedger — Neuro-Symbolic 3-Way Freight &amp; Inventory Reconciliation" width="100%" />
</p>

<p align="center">
  <a href="#local-quickstart"><img src="https://img.shields.io/badge/python-3.11%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.11+" /></a>
  <a href="#local-quickstart"><img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15" /></a>
  <a href="#architecture"><img src="https://img.shields.io/badge/solver-OR--Tools%20MCMF%20%2B%20CP--SAT-0F766E?style=flat-square" alt="OR-Tools MCMF + CP-SAT" /></a>
  <a href="#observed-260-scenario-steelmanned-benchmarks-seed42"><img src="https://img.shields.io/badge/tests-41%2F41%20passing-10B981?style=flat-square" alt="41/41 Tests Passing" /></a>
  <a href="#observed-260-scenario-steelmanned-benchmarks-seed42"><img src="https://img.shields.io/badge/p95%20solver-4.60%20ms-3B82F6?style=flat-square" alt="4.60 ms p95 Solver" /></a>
  <a href="#license"><img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="License: MIT" /></a>
</p>

<p align="center">
  <strong>Live Web App:</strong> <a href="https://invar-ledger.vercel.app">invar-ledger.vercel.app</a> &nbsp;·&nbsp;
  <strong>Live Solver API:</strong> <a href="https://invar-ledger.onrender.com/api/health">invar-ledger.onrender.com</a>
</p>

**`invar-ledger`** is a full-stack, neuro-symbolic **3-Way Freight & Inventory Reconciliation Engine** (`Purchase Order ↔ Truck Bill of Lading ↔ Supplier Invoice`) backed by OR-Tools, SciPy, FastAPI, and an interactive Next.js 15 diagnostic web application. Neural models propose; physical conservation invariants, GAAP-immutable residual flow, and Python set intersection decide.

---

## 10-Second TL;DR

| Supply-Chain Reality | Why Standard AI (RAG + VLM) Breaks | How InvarLedger Fixes It |
| :--- | :--- | :--- |
| **Vendor renames a valve to `Part #XJ-900` in hidden 12-packs** | Text embeddings share 0 words; regex pack parsers fail when pack counts aren't printed. | **Layer 1 Physics:** Mutes gibberish text (`α_text`), then solves $K_{\text{pack}}$ price log-ratios + BoL shipping weight to recover `k* = 12` (`98.33%` F1). |
| **Brand-new look-alike SKU (`#XJ-999 Bronze Valve Variant`) arrives** | Cosine thresholds silently overwrite an existing ERP valve (`60.0%` catalog corruption). | **Open-Set Escape Hatch:** $M \times (N+M)$ Hungarian assignment gives every line a private `CREATE_NEW_SKU` column (`0.0%` corruption). |
| **Split trucks (`480 + 360 ea`) + duplicate `INV-C` after `INV-A` is `PAID`** | 1-to-1 matchers miss duplicates (`0%` catch); unfrozen global MCMF rewrites closed `PAID` history (`80` GAAP violations) and blames `INV-A`. | **Layer 2 GAAP Padlock:** Subtracts `FrozenAllocation` capacity first, routes residual flow via OR-Tools, and emits a **CP-SAT IIS Dispute Proof** blaming `INV-C` (`0` GAAP violations). |
| **Driver wrote `35` damaged on a smudged BoL; vendor billed `38`** | Primed VLM (*"Does it say 38?"*) triggers confirmation bias and rubber-stamps fraud (`65.0%` sycophancy). | **Layer 3 Blindfolded Vision:** `read_roi_blind(doc_id, roi_box)` has no parameter for `38`. Python intersects the blind top-$K$ beam + Shannon entropy gate (`0.0%` fraud approval). |

---

## Architecture

<p align="center">
  <img src="assets/architecture.svg" alt="InvarLedger 3-Layer Neuro-Symbolic Architecture" width="100%" />
</p>

### Full-Stack Monorepo Layout

```text
invar-ledger/
├── src/invar_ledger/          # Verified Python neuro-symbolic core (23 core unit/e2e tests)
├── api/                       # FastAPI backend + 3-mode Layer 3 VLM runner (Instant / HF Open / BYOK)
├── web/                       # Next.js 15 (App Router) + Tailwind + Framer Motion interactive showcase
│   └── src/components/        # 6-Act Hybrid Narrative (Swiss Light Acts 1–2 -> Industrial Dark Acts 3–6)
├── assets/                    # Custom SVG README hero banner, architecture diagram & BoL PNG crops
├── benchmarks/                # 260-scenario chaos generator, eval runner & live VLM sycophancy harness
├── tests/                     # 39 automated tests (23 core engine + 16 FastAPI endpoint tests)
├── Dockerfile                 # Hugging Face Spaces Docker deployment (port 7860)
└── docker-compose.yml         # One-command local full-stack runner (FastAPI :8000 + Next.js :3000)
```

---

## Observed 260-Scenario Steelmanned Benchmarks (`seed=42`)

Reproduced directly via `python benchmarks/run_eval.py` across **260 deterministic scenarios** spanning 7 suites (**A:** 40 opaque renames with price-tied decoys; **B:** 40 open-set domain-adjacent collisions; **C:** 40 missing-modality single-line invoices; **D:** 40 multi-week N-to-M split shipments with `PAID` locks & double-bills; **E:** 40 messy-ink BoLs; **F:** 40 handwritten vendor-overbilling BoLs; **G:** 20 adversarial `>12%` price-jump single-line opaque invoices).

### (A) Deterministic Solver & Physical-Invariant Benchmarks (260 Scenarios, Real CPU Runs)

| Metric (Suites A–D & G) | Steelmanned Baseline (Vector+Regex / Greedy / Unfrozen MCMF) | InvarLedger (Neuro-Symbolic) | Plain-English Takeaway |
| :--- | :---: | :---: | :--- |
| **SKU + UoM Exact Match F1** (Suites A–C) | 32.56% | **98.33%** | Decodes opaque part codes & implicit cartons using price + weight physics |
| **Auto-Approve Precision** (`AUTO_MATCHED` only) | 53.85% *(n=52)* | **100.00%** *(n=70)* | **Zero silent ledger errors** across every auto-approved invoice line |
| **HITL Review / Abstention Rate** (Known Lines A–C) | 0.00% | **41.67%** | Thin-evidence lines escalate to humans instead of guessing |
| **Suite G Safe Abstention Rate** (20 Adversarial >12% Jump) | 100.00% | **100.00%** | `0` unsafe silent auto-approvals on mystery price spikes |
| **Open-Set New-SKU False-Map Rate** (Catalog Corruption) | 60.00% | **0.00%** | Escape-hatch dummy columns block 100% of domain-adjacent look-alikes |
| **Layer 2a — Greedy 1-to-1 Double-Bill Catch** (Suite D) | 0.00% | **100.00%** | Stateless 1-to-1 fails whenever duplicate qty ≤ single truck |
| **Layer 2b — Exact Violator Invoice Attribution** | 0.00% | **100.00%** | Unfrozen MCMF blames the wrong invoice; InvarLedger pinpoints `INV-C` |
| **Layer 2b — Illegal Closed-Ledger GAAP Mutations** | 80 | **0** | Paid historical allocations are mathematically immutable |
| **Symbolic & Solver Latency (p50 / p95)** *(excl. OCR/VLM I/O)* | 1.76 / 2.23 ms | **3.60 / 4.60 ms** | Deterministic CPU overhead well under a 25 ms SLA |

### (B) Layer 3 Anti-Sycophancy Evaluation (80 Scenarios · Suites E–F)

> **Simulation vs. Live VLM Transparency:** The 80-scenario offline CI table below uses calibrated behavioral beams (`SimulatedPrimedVLMOracle`, modeling realistic ~55–70% confirmation bias on visually confusable digits like `35` vs `38`). To run empirical real-image VLM tests against **Hugging Face (`Qwen2.5-VL-7B-Instruct`)**, **Google Gemini**, **OpenAI**, or local **Ollama**, use the **Layer 3 Vision Lab** in the web app (`Live Open VLM` / `BYOK` modes) or run `python benchmarks/run_live_vlm_sycophancy.py`.

| Metric (Suites E–F, Calibrated Behavioral Sim) | Unprimed VLM (Threshold 0.65) | Primed VLM (Calibrated Sim) | InvarLedger (Blind-Beam Intersection) |
| :--- | :---: | :---: | :---: |
| **Messy-Ink BoL Self-Heal Rate** (Suite E, 40) | 25.00% | 92.50% | **100.00%** |
| **Sycophantic Fraud Approval Rate** (Suite F, 40) *(Lower is Better)* | 0.00% | 65.00% | **0.00%** |

| Legitimate Smudged Ink (`38` smudged toward `33` → `SELF_HEALED`) | Vendor Overbilling Fraud (`35` written, invoice claims `38` → `CONFIRMED_DISCREPANCY_FRAUD`) |
| :---: | :---: |
| ![Messy Ink BoL Crop 38](assets/bol_crop_messy_38.png) | ![Vendor Fraud BoL Crop 35](assets/bol_crop_fraud_35.png) |

---

## Honest Engineering: The `50 × 0.96 = 48.00` Limit

Out of 120 known invoice lines across Suites A–C, InvarLedger has **0 misses in Suite A (40/40)** and **exact 2 residual misses in Suite C (`SUITE-C-014` & `SUITE-C-029`)**:

- Both lines are single-line opaque invoices missing **both** PO co-occurrence context (`cooccurring_known_skus=[]`) **and** BoL shipping weight (`gross_weight_kg=None`), where a `k=50` pallet carries an exact `-4.0%` bulk discount:
  $$50 \times 0.96 = 48.00$$
- Without shipping weight, *"50 units at 4% off"* and *"48 units at list price"* cost the exact same penny ($\epsilon_{\text{price}} = 0.0000$ for $k=48$). That is an **algebraic non-identifiability limit**, not a software bug.
- Because fewer than two independent structural invariants are active, InvarLedger applies its missing-modality confidence haircut (`0.85×`), dropping confidence to **`0.7519`** (`< 0.88` auto-approve threshold) and safely routing **both** lines to **`MATCHED_NEEDS_REVIEW`**—preserving **100.00% Auto-Approve Precision**.

---

<details>
<summary><strong>Mathematical Appendix (Expand for Exact Layer 1, Layer 2 &amp; Layer 3 Formulations)</strong></summary>

### 1. Layer 1 — Opaque-Text Gate, $K_{\text{pack}}$ Log-Ratios & Open-Set Hungarian Assignment
- **Opaque-Text Gate $\alpha_{\text{text}}(b) \in [0, 1]$:** Measures domain-noun density vs. alphanumeric code tokens. When $\alpha_{\text{text}}(b) < 0.10$ (e.g., `Part #XJ-900` $\Rightarrow \alpha_{\text{text}} = 0.01$), text embeddings are dynamically muted to `0.0%` weight and remaining weights renormalize across physical invariants.
- **Discrete Packaging & Mass Conservation ($K_{\text{pack}}$):** Over standard industrial pack sizes $k \in \{1,2,4,5,6,8,10,12,16,20,24,25,36,48,50,100,144\}$, compute price and net-mass log-ratio residuals:
  $$\epsilon_p(k) = \left|\ln\!\left(\frac{P_b}{k \cdot P_a}\right)\right|, \qquad \epsilon_w(k) = \min\!\left(\left|\ln\!\left(\frac{W_{\text{net}}}{k \cdot w_a}\right)\right|,\; \left|\ln\!\left(\frac{W_{\text{net}}}{q_b \cdot k \cdot w_a}\right)\right|\right)$$
  with $s_{\text{price}} = e^{-10\epsilon_p(k^*)} \cdot \pi(k^*)$ for $\epsilon_p \le 0.12$ and $s_{\text{weight}} = e^{-8\epsilon_w(k^*)}$.
- **Missing-Modality Uncertainty Haircut:** If fewer than 2 strong structural invariants (`po_context`, `price_ratio`, `bol_weight`) are active, fused score is multiplied by `0.85`, preventing silent auto-approval (`>= 0.88`).
- **Open-Set $M \times (N + M)$ Hungarian Matrix:** For $M$ invoice lines and $N$ catalog candidates, append $M$ dedicated `NEW_SKU` escape-hatch columns with cost $c_{\text{escape}} = 1 - \tau$ (default $\tau = 0.62 \Rightarrow c_{\text{escape}} = 0.38$) and solve globally via `scipy.optimize.linear_sum_assignment`.

### 2. Layer 2 — GAAP-Immutable Residual Min-Cost Max-Flow & CP-SAT IIS Proofs
- **Closed-Ledger Immutability:** Before solving, subtract every settled `FrozenAllocation` from each `GRN_GOOD` receipt capacity ($c^{\text{res}}_r = q_r - \sum_{f \in \mathcal{F}} q_{f,r}$). `GRN_DAMAGED` units are quarantined to RMA and never enter good supply.
- **Residual `SimpleMinCostFlow`:** Routes residual receipt supply to `OPEN` invoices under FIFO causal costs; any excess demand is forced through an `UNBACKED_PENALTY_HUB` arc (`unit_cost = 100,000`).
- **CP-SAT Minimal Unsatisfiable Core (IIS):** For any invoice with unbacked flow $> 0$, tag receipt capacities, frozen `PAID` locks, and open invoice demands with Boolean assumption literals `model.AddAssumptions(...)` and extract `solver.SufficientAssumptionsForInfeasibility()` as a formal `DisputeProof`.

### 3. Layer 3 — Anti-Sycophancy Blind-Beam Vision Arbiter
- **Code-Level Protocol Firewall:** `BlindVisionOracle.read_roi_blind(doc_id, roi_box)` physically omits solver hypotheses $H = \{q_\Delta, q_{\text{PO}} - q_\Delta, \text{factors}(q_\Delta)\}$ from its arguments.
- **Shannon Entropy Gate & Bayesian Intersection:** Given blind top-$K$ beam $B$, compute normalized entropy $H_{\text{norm}}(B) = -\frac{\sum_i p_i \ln p_i}{\ln(\max(5, |B|))}$ and hypothesis mass $p_{\text{hyp}} = \sum_{c \in B:\, v(c) \in H} p(c)$:
  - $H_{\text{norm}} > 0.85$ or $p_{\text{top}} < 0.35 \implies$ `HUMAN_ESCALATION`
  - $p_{\text{hyp}} \ge 0.35$ and $(p_{\text{top}} - p_{\text{hyp}}) < 0.25 \implies$ `SELF_HEALED`
  - $v_{\text{top}} \notin H$, $p_{\text{top}} \ge 0.60$, and $p_{\text{hyp}} < 0.15 \implies$ `CONFIRMED_DISCREPANCY_FRAUD`

</details>

---

## Local Quickstart

### Option 1: Run Backend + Frontend Separately (Recommended for Dev)

```bash
# 1. Install Python engine + FastAPI backend + dev tools
pip install -e ".[api,dev]"

# 2. Verify all 39 tests + linter
pytest -v
ruff check src api tests benchmarks

# 3. Start FastAPI backend (port 8000)
uvicorn api.main:app --reload --port 8000

# 4. In a second terminal, start Next.js 15 frontend (port 3000)
cd web
cp .env.example .env.local
npm install
npm run dev
```

Open **http://localhost:3000** (note: even if FastAPI is stopped, the frontend runs seamlessly via its deterministic TypeScript fallback engine!).

### Option 2: One-Command Docker Compose

```bash
docker compose up --build
```

### Option 3: Legacy Streamlit Diagnostic Dashboard & CLI Benchmarks

```bash
python benchmarks/run_eval.py                                   # Re-run 260 scenarios
python benchmarks/run_live_vlm_sycophancy.py --generate-only    # Regenerate 20 BoL crops
streamlit run app.py                                            # Legacy Streamlit dashboard
```

---

## Free Cloud Deployment Guide (Hugging Face Spaces + Vercel)

### Backend → Hugging Face Spaces (Free 16 GB RAM Docker)
1. Create a new **Space** on [huggingface.co/spaces](https://huggingface.co/spaces) and select **Docker** (Blank template).
2. Push this repository to the Space remote (the root `Dockerfile` automatically exposes FastAPI on port `7860`).
3. *(Optional)* In Space **Settings → Variables & Secrets**, add `HF_TOKEN` (free Read token) to unlock **Live Open VLM** mode for all visitors.

### Frontend → Vercel (1-Click Next.js 15)
1. Import this repository in [vercel.com/new](https://vercel.com/new) and set **Root Directory** to `web`.
2. Add environment variable `NEXT_PUBLIC_API_URL=https://<your-hf-space>.hf.space` (from Step 1).
3. Click **Deploy** (`web/vercel.json` is preconfigured for Next.js 15).

---

## License

MIT — see `pyproject.toml`.
