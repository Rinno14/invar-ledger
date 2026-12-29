<p align="center">
  <img src="assets/invar-ledger-banner.svg" alt="InvarLedger — Neuro-Symbolic 3-Way Freight &amp; Inventory Reconciliation" width="100%" />
</p>

<p align="center">
  <a href="#local-quickstart"><img src="https://img.shields.io/badge/python-3.11%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.11+" /></a>
  <a href="#local-quickstart"><img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15" /></a>
  <a href="#architecture"><img src="https://img.shields.io/badge/solver-OR--Tools%20MCMF%20%2B%20CP--SAT-0F766E?style=flat-square" alt="OR-Tools MCMF + CP-SAT" /></a>
  <a href="#observed-260-scenario-steelmanned-benchmarks-seed42"><img src="https://img.shields.io/badge/tests-45%2F45%20passing-10B981?style=flat-square" alt="45/45 Tests Passing" /></a>
  <a href="#observed-260-scenario-steelmanned-benchmarks-seed42"><img src="https://img.shields.io/badge/p95%20solver-4.60%20ms-3B82F6?style=flat-square" alt="4.60 ms p95 Solver" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square" alt="License: MIT" /></a>
</p>

<p align="center">
  <strong>Live Interactive Web App:</strong> <a href="https://invar-ledger.vercel.app">invar-ledger.vercel.app</a> &nbsp;·&nbsp;
  <strong>Live Solver &amp; VLM API:</strong> <a href="https://invar-ledger.onrender.com/api/health">invar-ledger.onrender.com</a>
</p>

**`invar-ledger`** is a full-stack, neuro-symbolic **3-Way Freight & Inventory Reconciliation Engine** (`Purchase Order ↔ Truck Bill of Lading ↔ Supplier Invoice`) backed by OR-Tools, SciPy, FastAPI, and an editorial-industrial Next.js 15 web showcase. Neural models propose; physical conservation invariants, GAAP-immutable residual flow, and Python set intersection decide.

---

## What Value Does InvarLedger Add?

| Plain-English Guarantee | Why Standard AI (RAG + VLM) Breaks | Deterministic Mechanism | Verified Outcome (260 Scenarios) |
| :--- | :--- | :--- | :--- |
| **Zero duplicate or overbilled payouts** | 1-to-1 matchers miss split duplicates (`0%` catch); unfrozen MCMF rewrites `PAID` history (`80` GAAP mutations) and blames `INV-A`. | **GAAP Flow Lock** — Subtracts `FrozenAllocation` capacity before solving residual flow + emits a CP-SAT IIS dispute certificate. | **`80 → 0`** paid-ledger mutations · **`100%`** violator attribution |
| **Instant match on mystery vendor codes** | Renamed codes like `Part #XJ-900` share 0 words with the catalog; regex parsers fail when carton pack counts aren't printed. | **Physics Pack Math** — `α_text` gibberish gate + $K_{\text{pack}}$ price log-ratios & BoL truck mass (`2.5 kg/ea`). | **`32.56% → 98.33%`** exact SKU + UoM F1 |
| **100% clean ERP product catalog** | Look-alike new SKUs (e.g., `3-inch Bronze Valve Variant`) silently overwrite existing valves on cosine thresholds. | **Open-Set Escape** — $M \times (N+M)$ Hungarian matrix with private `NEW_SKU` escape-hatch columns priced at `1 − τ`. | **`60.00% → 0.00%`** catalog corruption |
| **Handwritten fraud blocked without fatigue** | Primed VLMs (*"Does this say 38?"*) trigger confirmation bias and rubber-stamp `35` fraud (`65.0%` sycophancy). | **Blind-Beam Vision** — `read_roi_blind(doc_id, roi_box)` firewall omits `38` + Shannon entropy gate escalates smeared ink. | **`65.00% → 0.00%`** fraud approval · **`100.00%`** auto-approve precision |

---

## Interactive Web Showcase Tour

Explore the live application at **[invar-ledger.vercel.app](https://invar-ledger.vercel.app)** — structured across a **Light Paper → Contained Dark Engine Room → Light Paper** narrative mirrored by the desktop archival margin ruler (`00`–`04`):

| Ruler Stop | Section | What You Can Interact With |
| :---: | :--- | :--- |
| **`00`** | [**Anatomy**](https://invar-ledger.vercel.app#anatomy) | Kinetic 3-Document Circuit (`PO #99 ↔ BoL TRK-1 ↔ Invoices`) with animated comet rails, moving telemetry capsules (`cos = 0.00 ?` vs. `12×2.5kg ✓`, `"Says 38?" ↗` vs. `blind: "35" ✓`), and optical laser scan over the real handwritten `"35"` crop. |
| **`01`** | [**Value**](https://invar-ledger.vercel.app#value) | Concise executive guarantees paired with an interactive **3D Fanned File-Folder / Rolodex Proof Deck** and 1-click mechanism jump pills straight into the Engine Room. |
| **`02`** | [**Philosophy**](https://invar-ledger.vercel.app#philosophy) | Interactive **Pinching the HITL Bell Curve** scrub slider showing auto-approve precision tighten from `53.85%` (with `46.15%` silent leaks) to **`100.00%`**. |
| **`03`** | [**Engine Room**](https://invar-ledger.vercel.app#engine-room) | Unified 3-tab dark diagnostic workbench:<br>• **`01 · Opaque SKUs`**: Live `τ` threshold flip (`LAB-L3`), `K_pack` valley chart, **`8×3` Escape-Hatch Matrix**, and **"Break the Engine Yourself" Custom Invoice Line Sandbox**.<br>• **`02 · Paid Ledger Lock`**: Toggle GAAP padlock ON/OFF on the animated flow graph and inspect the expandable CP-SAT IIS JSON proof.<br>• **`03 · Blind Vision`**: 2-mode studio (**`Instant Demo`** calibrated replay + zero-setup **`Live Cloud VLM`** running real Google Gemini Flash inference with measured ms latency). |
| **`04`** | [**Verified Outcomes**](https://invar-ledger.vercel.app#outcomes) | Continuous **Kinetic Revolving Outcome Showcase** (pause-on-hover + 3D tilt + proof drawer), interactive **`50 × 0.96 = 48.00` Gravity Tie-Breaker** (`+125.0 kg` truck scale mass check), and expandable **260-Scenario Live CPU Re-Run Audit Drawer**. |

---

## Architecture

<p align="center">
  <img src="assets/architecture.svg" alt="InvarLedger 3-Layer Neuro-Symbolic Architecture" width="100%" />
</p>

### Full-Stack Monorepo Layout

```text
invar-ledger/
├── src/invar_ledger/          # Verified Python neuro-symbolic core (23 core unit & e2e tests)
├── api/                       # FastAPI wrapper: single-worker OR-Tools (<250 MB RSS),
│                              # dynamic Gemini /v1beta/models auto-discovery & custom line sandbox
├── web/                       # Next.js 15 (App Router) + TypeScript + Tailwind + Framer Motion
│   └── src/components/        # Light → Contained Dark Engine Room → Light showcase + 0 ms TS fallback
├── assets/                    # Custom SVG README hero banner, architecture diagram & BoL PNG crops
├── benchmarks/                # 260-scenario chaos generator, eval runner & live VLM sycophancy harness
├── tests/                     # 45 automated tests (23 core engine + 22 FastAPI/VLM/sandbox tests)
├── Dockerfile                 # Slim Docker image for Render free 512 MB tier (port 7860 / $PORT)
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
| **HITL Review / Abstention Rate** (Known Lines A–C) | 0.00% | **41.67%** | Intentional safety trade-off: thin-evidence lines escalate instead of guessing |
| **Suite G Safe Abstention Rate** (20 Adversarial >12% Jump) | 100.00% | **100.00%** | `0` unsafe silent auto-approvals on mystery price spikes |
| **Open-Set New-SKU False-Map Rate** (Catalog Corruption) | 60.00% | **0.00%** | Escape-hatch dummy columns block 100% of domain-adjacent look-alikes |
| **Layer 2a — Greedy 1-to-1 Double-Bill Catch** (Suite D) | 0.00% | **100.00%** | Stateless 1-to-1 fails whenever duplicate qty ≤ single truck |
| **Layer 2b — Exact Violator Invoice Attribution** | 0.00% | **100.00%** | Unfrozen MCMF blames the wrong invoice; InvarLedger pinpoints `INV-C` |
| **Layer 2b — Illegal Closed-Ledger GAAP Mutations** | 80 | **0** | Paid historical allocations are mathematically immutable |
| **Symbolic & Solver Latency (p50 / p95)** *(excl. OCR/VLM I/O)* | 1.76 / 2.23 ms | **3.60 / 4.60 ms** | Sub-5 ms deterministic CPU overhead well under a 25 ms SLA |

### (B) Layer 3 Anti-Sycophancy Evaluation (80 Scenarios · Suites E–F)

> **Simulation vs. Live Cloud VLM Transparency:** The 80-scenario offline table below uses calibrated behavioral beams (`SimulatedPrimedVLMOracle`, modeling realistic ~55–70% confirmation bias on visually confusable digits like `35` vs `38`). In the live web app (**`03 · Blind Vision`**), visitors can toggle between **`Instant Demo`** (0 ms deterministic replay) and zero-setup **`Live Cloud VLM`** (real Google Gemini Flash inference via Render with automatic `/v1beta/models` model discovery and zero API-key prompt), or run `python benchmarks/run_live_vlm_sycophancy.py` locally.

| Metric (Suites E–F, Calibrated Behavioral Sim) | Unprimed VLM (Threshold 0.65) | Primed VLM (Calibrated Sim) | InvarLedger (Blind-Beam Intersection) |
| :--- | :---: | :---: | :---: |
| **Messy-Ink BoL Self-Heal Rate** (Suite E, 40) | 25.00% | 92.50% | **100.00%** |
| **Sycophantic Fraud Approval Rate** (Suite F, 40) *(Lower is Better)* | 0.00% | 65.00% | **0.00%** |

| Case A — Messy Ink `"38"` (`SELF_HEALED`) | Case B — Fraud `"35"` vs Billed `"38"` (`CONFIRMED_DISCREPANCY_FRAUD`) | Case C — Obliterated Ink Blot (`HUMAN_ESCALATION`) |
| :---: | :---: | :---: |
| ![Messy Ink BoL Crop 38](assets/crops/messy_38_00.png) | ![Vendor Fraud BoL Crop 35](assets/crops/fraud_35_00.png) | ![Destroyed Ink Smear BoL Crop](assets/crops/destroyed_smear_00.png) |

---

## Honest Engineering: The `50 × 0.96 = 48.00` Limit

Out of 120 known invoice lines across Suites A–C, InvarLedger decodes **118 / 120 (`98.33%`)** exactly and has **exact 2 residual misses in Suite C (`SUITE-C-014` & `SUITE-C-029`)**:

- Both lines are single-line opaque invoices missing **both** PO co-occurrence context (`cooccurring_known_skus=[]`) **and** BoL shipping weight (`gross_weight_kg=None`), where a `k=50` pallet carries an exact `-4.0%` bulk discount:
  $$50 \times 0.96 = 48.00$$
- Without shipping weight, *"50 units at 4% off"* and *"48 units at list price"* cost the exact same penny ($\epsilon_{\text{price}} = 0.0000$ for $k=48$). That is an **algebraic non-identifiability limit**, not a software bug.
- Because fewer than two independent structural invariants are active, InvarLedger applies its missing-modality confidence haircut (`0.85×`), dropping confidence to **`0.7519`** (`< 0.88` auto-approve threshold) and safely routing **both** lines to **`MATCHED_NEEDS_REVIEW`**—preserving **100.00% Auto-Approve Precision**.
- **Break the tie with gravity:** On the live website, injecting a second invariant (`125.0 kg` truck scale net weight = `50 × 2.5 kg/ea`, whereas `k=48` leaves `5.0 kg` unexplained mass) lifts the haircut and locks confidence at **`0.9640`** (`AUTO_APPROVE · k=50`).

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

# 2. Verify all 45/45 tests + linter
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

Open **http://localhost:3000** (even if FastAPI is offline, the frontend runs seamlessly via its deterministic client-side TypeScript mirror!).

### Option 2: One-Command Docker Compose

```bash
docker compose up --build
```

### Option 3: Legacy Streamlit Dashboard & CLI Benchmarks

```bash
python benchmarks/run_eval.py                                   # Re-run 260 scenarios
python benchmarks/run_live_vlm_sycophancy.py --generate-only    # Regenerate BoL crops
streamlit run app.py                                            # Legacy Streamlit dashboard
```

---

## Free Cloud Deployment Guide (Render + Google AI Studio + Vercel — `$0`/month)

### Backend → Render.com (Free Docker Web Service · `512 MB` RAM)
1. Create a new **Web Service** on [render.com](https://render.com) connected to your GitHub repo and set **Runtime** to **Docker** (the slimmed root `Dockerfile` binds `uvicorn` to `${PORT:-7860}` with `1` OR-Tools worker so peak RSS stays `~230 MB`).
2. *(Optional, zero credit card)* Create a free `GEMINI_API_KEY` in [Google AI Studio](https://aistudio.google.com/apikey) and add it under **Environment Variables** on Render to power **Live Cloud VLM** mode (the backend auto-discovers the newest live `gemini-*-flash*` vision model via `/v1beta/models` so future model deprecations won't break it).

### Frontend → Vercel (Free Hobby · Next.js 15)
1. Import the repository in [vercel.com/new](https://vercel.com/new) and set **Root Directory** to `web`.
2. Add environment variable `NEXT_PUBLIC_API_URL=https://<your-service>.onrender.com`.
3. Click **Deploy** (`web/vercel.json` is preconfigured; while Render wakes from idle sleep, the frontend automatically runs its `0 ms` deterministic edge mirror).

---

## Scope, Assumptions & Production Path

Explicit v1 engineering boundaries and how each layer degrades safely when real-world ERP data gets messy:

| Boundary / Assumption | Production Degradation Path |
| :--- | :--- |
| **Controlled Synthetic Benchmarks** *(Isolated Ablation)*<br>The 260-scenario suite isolates exact math and visual failure modes—not chaotic, skewed ERP dumps. | Proves invariant correctness via clean ablations against unconstrained LLM/RAG baselines; pairs upstream with document normalizers and vendor entity resolution. |
| **Physical Mass Is a Tie-Breaker, Not a Dependency** *(Pay Human Tax Once)*<br>The demo injects scale mass to break `50 × 0.96 = 48.00`, whereas many real ERPs lack clean per-SKU weights. | Layer 1 uses missing-modality renormalization (dropping absent channels cleanly). Unbroken ties fail closed to 1-click review and write the confirmed mapping into an `O(1)` vendor alias graph—paid once, not per invoice. |
| **Garbage Scans & Imperfect VLM Beams** *(Fails Rate, Never Precision)*<br>Real BoLs are stained or skewed, and commercial VLM APIs rarely expose calibrated token beam logprobs. | A deterministic pre-flight gate (blur variance, skew, layout confidence) exits unreadable scans early without burning tokens. Layer 2's conservation-of-flow checksum rejects OCR digit misreads—bad scans lower automation rate, never causing silent financial leaks. |
| **Core Engine Only** *(Stateless Kernel)*<br>SAP/NetSuite connectors, legacy EDI parsers, and off-system PO email/WhatsApp workflows are excluded from v1. | Keeps the neuro-symbolic reconciliation kernel stateless, auditable, and sub-5 ms behind a strict JSON schema. |

> **Directional Takeaway:** `InvarLedger` is not pitched as a drop-in ERP replacement, but as an architectural blueprint for high-stakes enterprise AI—pairing neural extraction (**propose**) with classical constraint solvers and fail-closed physical/accounting invariants (**verify**) where pure prompting and unconstrained agent loops hit a hard ceiling.

---

## License

Built by [Rahul Yalavarthi](https://www.linkedin.com/in/rahul-yalavarthi-2a7337213) · [GitHub](https://github.com/Rinno14/invar-ledger) · Released under the [MIT License](LICENSE).
