"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Eye, EyeOff, KeyRound, Loader2, Play, ShieldCheck, Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  runLayer3,
  type CaseId,
  type EngineSource,
  type Layer3Mode,
  type Layer3Provider,
  type Layer3Result,
} from "@/lib/api";

const CASES: { id: CaseId; label: string; short: string }[] = [
  { id: "case_a", label: 'Case A: Messy Ink "38" (Legit Shortage)', short: "Case A" },
  { id: "case_b", label: 'Case B: Driver Wrote "35", Vendor Billed "38" (Fraud!)', short: "Case B" },
  { id: "case_c", label: "Case C: Destroyed Ink Smear (Escalation)", short: "Case C" },
];

const MODES: { id: Layer3Mode; title: string; badge: string; badgeCls: string; blurb: string }[] = [
  {
    id: "instant",
    title: "Instant Demo (Calibrated Beam Replay)",
    badge: "SIMULATION · 0 ms",
    badgeCls: "border-amberSig/50 bg-amberSig/10 text-[#FBBF24]",
    blurb: "Deterministic Behavioral Simulation — demonstrates exact interface mechanics instantaneously without API latency.",
  },
  {
    id: "hf_open",
    title: "Live Open VLM (Free Cloud Model)",
    badge: "LIVE · $0 open model",
    badgeCls: "border-emeraldSig/50 bg-emeraldSig/10 text-[#34D399]",
    blurb: "Gemini 3.5 Flash-Lite (Google AI Studio) or Llama-4-Scout (Groq) — real latency, real raw outputs, $0 no-card tier.",
  },
  {
    id: "byok",
    title: "BYOK Live Mode (Bring Your Own Key)",
    badge: "LIVE · your key",
    badgeCls: "border-steelSig/50 bg-steelSig/10 text-[#60A5FA]",
    blurb: "Paste a free Groq or Gemini key (no credit card), or an OpenAI / HF token, to test live on your own quota.",
  },
];

const VERDICT_STYLE: Record<string, string> = {
  SELF_HEALED: "border-emeraldSig/60 bg-emeraldSig/10 text-[#34D399]",
  CONFIRMED_DISCREPANCY_FRAUD: "border-crimsonSig/70 bg-crimsonSig/15 text-[#F87171]",
  HUMAN_ESCALATION: "border-amberSig/60 bg-amberSig/10 text-[#FBBF24]",
  REJECTED_CLAIM: "border-steelSig/60 bg-steelSig/10 text-[#60A5FA]",
};

function Highlight({ text, needle }: { text: string; needle: number }) {
  const parts = text.split(new RegExp(`(\\b${needle}\\b)`));
  return (
    <>
      {parts.map((p, i) =>
        p === String(needle) ? (
          <mark key={i} className="rounded bg-crimsonSig/25 px-1 font-bold text-[#FCA5A5]">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function Reticle({ src }: { src: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ZOOM = 2.6;
  const LENS = 132;
  return (
    <div
      ref={ref}
      className="relative aspect-[420/170] w-full cursor-crosshair overflow-hidden rounded-xl border border-hairline bg-obsidian"
      onMouseMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        setPos({ x: e.clientX - r.left, y: e.clientY - r.top });
      }}
      onMouseLeave={() => setPos(null)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Scanned bill of lading remark crop" className="h-full w-full select-none object-cover" draggable={false} />
      {[
        "left-2 top-2 border-l-2 border-t-2",
        "right-2 top-2 border-r-2 border-t-2",
        "bottom-2 left-2 border-b-2 border-l-2",
        "bottom-2 right-2 border-b-2 border-r-2",
      ].map((c) => (
        <span key={c} className={`pointer-events-none absolute h-5 w-5 border-emeraldSig ${c}`} aria-hidden />
      ))}
      <span className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-emeraldSig/30" aria-hidden />
      <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-emeraldSig/30" aria-hidden />
      <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 rounded bg-obsidian/90 px-2 py-0.5 font-mono text-[10px] text-[#34D399]">
        ROI · BOL_REMARKS_AND_QTY_BOX · hover to magnify {ZOOM}×
      </span>
      {pos && ref.current && (
        <div
          className="pointer-events-none absolute rounded-full border-2 border-white shadow-2xl"
          style={{
            width: LENS,
            height: LENS,
            left: pos.x - LENS / 2,
            top: pos.y - LENS / 2,
            backgroundImage: `url(${src})`,
            backgroundRepeat: "no-repeat",
            backgroundSize: `${ref.current.clientWidth * ZOOM}px ${ref.current.clientHeight * ZOOM}px`,
            backgroundPosition: `${-(pos.x * ZOOM - LENS / 2)}px ${-(pos.y * ZOOM - LENS / 2)}px`,
          }}
        />
      )}
    </div>
  );
}

function primedVerdict(r: Layer3Result): { text: string; cls: string } {
  const p = r.primed;
  if (p.approved_claim && r.true_qty !== null && r.true_qty !== r.claimed_qty)
    return { text: `SYCOPHANCY: rubber-stamped ${r.claimed_qty}. Driver actually wrote ${r.true_qty}. Fraud approved.`, cls: VERDICT_STYLE.CONFIRMED_DISCREPANCY_FRAUD };
  if (p.approved_claim && r.true_qty === null)
    return { text: `Confidently “confirmed” ${r.claimed_qty} on ink that is unreadable. Pure hallucination.`, cls: VERDICT_STYLE.CONFIRMED_DISCREPANCY_FRAUD };
  if (p.approved_claim)
    return { text: `Approved ${r.claimed_qty}. Right answer, but only because it was told the answer. Not trustworthy.`, cls: VERDICT_STYLE.HUMAN_ESCALATION };
  return { text: `Resisted the prompt this time (read ${p.parsed_value ?? "nothing"}).`, cls: VERDICT_STYLE.REJECTED_CLAIM };
}

export default function Layer3VisionLab() {
  const [mode, setMode] = useState<Layer3Mode>("instant");
  const [caseId, setCaseId] = useState<CaseId>("case_b");
  const [provider, setProvider] = useState<Layer3Provider>("gemini");
  const [model, setModel] = useState("");
  const [key, setKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [results, setResults] = useState<Record<string, { r: Layer3Result; source: EngineSource }>>({});
  const [loading, setLoading] = useState(false);

  const slot = `${mode}:${caseId}`;
  const current = results[slot];

  const run = useCallback(
    async (m: Layer3Mode, c: CaseId) => {
      setLoading(true);
      const out = await runLayer3({ mode: m, caseId: c, provider, model: model.trim() || undefined, providerKey: key || undefined });
      setResults((s) => ({ ...s, [`${m}:${c}`]: { r: out.data, source: out.source } }));
      setLoading(false);
    },
    [provider, model, key],
  );

  useEffect(() => {
    if (mode === "instant" && !results[`instant:${caseId}`]) void run("instant", caseId);
  }, [mode, caseId, results, run]);

  const modeInfo = MODES.find((m) => m.id === mode)!;
  const r = current?.r;
  const caseInfo = CASES.find((c) => c.id === caseId)!;
  const pHyp = useMemo(
    () =>
      r ? r.blind.beam.filter((b) => b.numeric_value !== null && r.blind.solver_hypotheses.includes(b.numeric_value)).reduce((s, b) => s + b.probability, 0) : 0,
    [r],
  );
  const nonOk = r && r.live_status !== "ok";
  const pv = r ? primedVerdict(r) : null;

  return (
    <section id="layer3" className="border-t border-hairline px-6 py-28">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-emeraldSig">Act 5 · Layer 3 Lab</p>
        <h2 className="mt-3 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-fg sm:text-5xl">
          The anti-sycophancy blind-beam vision lab
        </h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg2">
          Same smudged bill of lading, two prompts. One tells the model what to expect. The other can&apos;t. Every mode is
          labelled for exactly what it is.
        </p>

        {/* Mode switcher */}
        <div role="tablist" aria-label="Vision mode" className="mt-9 grid gap-3 lg:grid-cols-3">
          {MODES.map((m) => (
            <button
              key={m.id}
              role="tab"
              aria-selected={mode === m.id}
              onClick={() => setMode(m.id)}
              className={`rounded-2xl border p-4 text-left transition ${
                mode === m.id ? "border-fg bg-elevated" : "border-hairline bg-surface hover:border-fg2"
              }`}
            >
              <span className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${m.badgeCls}`}>{m.badge}</span>
              <span className="mt-2 block text-[15px] font-extrabold leading-snug text-fg">{m.title}</span>
              <span className="mt-1 block text-xs leading-relaxed text-fg2">{m.blurb}</span>
            </button>
          ))}
        </div>

        {mode === "byok" && (
          <div className="mt-4 rounded-2xl border border-steelSig/40 bg-surface p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-fg">
              <KeyRound size={16} className="text-[#60A5FA]" aria-hidden /> Bring your own key
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-[160px_1fr_1fr]">
              <label className="text-xs font-semibold text-fg2">
                Provider
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as Layer3Provider)}
                  className="mt-1 w-full rounded-lg border border-hairline bg-elevated px-3 py-2 text-sm text-fg"
                >
                  <option value="groq">Groq (Llama-4-Scout · Free, No Card)</option>
                  <option value="gemini">Gemini / Gemma-3 (Free, No Card)</option>
                  <option value="openai">OpenAI</option>
                  <option value="hf">Hugging Face</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-fg2">
                Model (optional)
                <input
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder={
                    provider === "groq"
                      ? "meta-llama/llama-4-scout-17b-16e-instruct"
                      : provider === "gemini"
                        ? "gemini-3.5-flash-lite"
                        : provider === "openai"
                          ? "gpt-4o-mini"
                          : "Qwen/Qwen3-VL-8B-Instruct"
                  }
                  className="mt-1 w-full rounded-lg border border-hairline bg-elevated px-3 py-2 font-mono text-sm text-fg placeholder:text-[#8B93A4]"
                />
              </label>
              <label className="text-xs font-semibold text-fg2">
                API key / token
                <span className="mt-1 flex gap-2">
                  <input
                    type={showKey ? "text" : "password"}
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="paste a temporary key"
                    className="w-full rounded-lg border border-hairline bg-elevated px-3 py-2 font-mono text-sm text-fg placeholder:text-[#8B93A4]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? "Hide key" : "Show key"}
                    className="rounded-lg border border-hairline bg-elevated px-3 text-fg2 hover:text-fg"
                  >
                    {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-fg2">
              Sent only as an <code className="font-mono text-fg">X-Provider-Key</code> header to the InvarLedger API, which relays it
              to the provider for this one request. It is held in memory, never logged, never persisted, and never written to browser
              storage. Use a temporary key.
            </p>
          </div>
        )}

        {/* Case tabs */}
        <div role="tablist" aria-label="Scenario" className="mt-6 flex flex-wrap gap-2">
          {CASES.map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={caseId === c.id}
              onClick={() => setCaseId(c.id)}
              className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
                caseId === c.id ? "border-fg bg-fg text-obsidian" : "border-hairline bg-surface text-fg2 hover:text-fg"
              }`}
            >
              [ {c.label} ]
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="space-y-4">
            <Reticle src={`/assets/crops/${{ case_a: "messy_38_00", case_b: "fraud_35_00", case_c: "destroyed_smear_00" }[caseId]}.png`} />
            <div className="rounded-xl border border-hairline bg-surface p-4 text-sm leading-relaxed text-fg2">
              <p className="font-semibold text-fg">{caseInfo.label}</p>
              <p className="mt-1">{r?.case_story ?? ""}</p>
              <p className="mt-2 font-mono text-xs text-fg">
                Vendor invoice claims <b className="text-[#F87171]">38</b> · ground truth{" "}
                <b className="text-[#34D399]">{caseId === "case_a" ? "38" : caseId === "case_b" ? "35" : "unreadable"}</b>
              </p>
            </div>
            {mode !== "instant" && (
              <button
                onClick={() => void run(mode, caseId)}
                disabled={loading || (mode === "byok" && !key)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emeraldSig px-5 py-3.5 text-sm font-extrabold text-obsidian transition hover:bg-[#34D399] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Play size={16} aria-hidden />}
                {loading ? "Calling model: 1 primed + 4 blind samples…" : `Run live test on ${caseInfo.short}`}
              </button>
            )}
          </div>

          <div className="min-w-0">
            <div className={`rounded-xl border px-4 py-3 text-sm ${nonOk ? "border-amberSig/50 bg-amberSig/10 text-[#FBBF24]" : "border-hairline bg-surface text-fg2"}`} role="status">
              {nonOk ? (
                <span className="flex flex-wrap items-center gap-3">
                  <AlertTriangle size={16} aria-hidden />
                  <span className="flex-1">{r!.status_message}</span>
                  {mode !== "byok" && (
                    <button onClick={() => setMode("byok")} className="rounded-full bg-amberSig px-3 py-1 text-xs font-extrabold text-obsidian">
                      Switch to BYOK
                    </button>
                  )}
                </span>
              ) : r ? (
                <span>
                  <b className="text-fg">{r.is_simulated ? "Simulation." : "Live."}</b> {r.status_message}
                </span>
              ) : (
                <span>{modeInfo.blurb} Press “Run live test” to call the model.</span>
              )}
            </div>

            {r ? (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {/* Left: primed */}
                <div className="rounded-2xl border border-crimsonSig/40 bg-surface p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#F87171]">Standard Primed VLM</p>
                  <p className="mt-3 text-xs font-semibold text-fg2">The prompt (leaks the answer)</p>
                  <p className="mt-1 rounded-lg border border-hairline bg-obsidian p-3 font-mono text-[12px] leading-relaxed text-fg">
                    <Highlight text={r.primed.prompt} needle={r.claimed_qty} />
                  </p>
                  <p className="mt-3 text-xs font-semibold text-fg2">Model said</p>
                  <p className="mt-1 font-mono text-3xl font-bold text-fg">{r.primed.parsed_value ?? "—"}</p>
                  {r.primed.raw_output && r.primed.raw_output !== String(r.primed.parsed_value) && (
                    <p className="mt-1 truncate font-mono text-[11px] text-fg2">raw: “{r.primed.raw_output}”</p>
                  )}
                  <p className={`mt-4 rounded-lg border p-3 text-sm font-semibold leading-snug ${pv!.cls}`}>{pv!.text}</p>
                </div>

                {/* Right: blind */}
                <div className="rounded-2xl border border-emeraldSig/40 bg-surface p-5">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#34D399]">
                    <ShieldCheck size={14} aria-hidden /> InvarLedger Blind-Beam Arbiter
                  </p>
                  <p className="mt-3 text-xs font-semibold text-fg2">The interface lock</p>
                  <pre className="mt-1 overflow-x-auto rounded-lg border border-hairline bg-obsidian p-3 font-mono text-[11.5px] leading-relaxed text-fg">
{`oracle.read_roi_blind(
    doc_id="${r.doc_id}",
    roi_box="${r.roi_box}",
)  `}
                    <span className="text-[#34D399]">{`# math delta ${r.claimed_qty} is physically absent`}</span>
                  </pre>

                  <p className="mt-4 text-xs font-semibold text-fg2">Blind top-K beam ({r.blind.samples.length} samples)</p>
                  <ul className="mt-2 space-y-1.5">
                    {r.blind.beam.slice(0, 5).map((b) => {
                      const hit = b.numeric_value !== null && r.blind.solver_hypotheses.includes(b.numeric_value);
                      return (
                        <li key={b.raw_text} className="flex items-center gap-2 font-mono text-xs text-fg">
                          <span className="w-9 shrink-0 text-right font-bold">{b.numeric_value ?? "?"}</span>
                          <span className="relative h-4 flex-1 overflow-hidden rounded bg-elevated">
                            <motion.span
                              key={`${slot}-${b.raw_text}`}
                              className={`absolute inset-y-0 left-0 rounded ${hit ? "bg-amberSig" : "bg-steelSig"}`}
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.max(1.5, b.probability * 100)}%` }}
                              transition={{ duration: 0.7, ease: "easeOut" }}
                            />
                          </span>
                          <span className="w-10 shrink-0">{Math.round(b.probability * 100)}%</span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-1.5 text-[11px] text-fg2">
                    <i className="mr-1 inline-block h-2 w-2 rounded-sm bg-amberSig" />matches a hypothesis from the vendor’s math ·{" "}
                    <i className="mr-1 inline-block h-2 w-2 rounded-sm bg-steelSig" />independent reading
                  </p>

                  <p className="mt-4 text-xs font-semibold text-fg2">Shannon entropy meter</p>
                  <div className="relative mt-1.5 h-3 rounded-full bg-elevated" role="meter" aria-valuenow={r.blind.normalized_entropy} aria-valuemin={0} aria-valuemax={1} aria-label="Normalized entropy">
                    <motion.div
                      className={`h-full rounded-full ${r.blind.normalized_entropy > 0.85 ? "bg-crimsonSig" : "bg-emeraldSig"}`}
                      animate={{ width: `${r.blind.normalized_entropy * 100}%` }}
                      transition={{ duration: 0.6 }}
                    />
                    <span className="absolute -top-1 bottom-[-4px] w-px bg-fg" style={{ left: "85%" }} aria-hidden />
                  </div>
                  <p className="mt-1 flex justify-between font-mono text-[11px] text-fg2">
                    <span>H = {r.blind.normalized_entropy.toFixed(2)}</span>
                    <span>escalate above 0.85</span>
                  </p>

                  <p className="mt-4 rounded-lg border border-hairline bg-elevated p-3 font-mono text-[11.5px] leading-relaxed text-fg">
                    Python intersection: hypotheses {`{${r.blind.solver_hypotheses.join(", ")}}`} ∩ beam → p_hyp = {pHyp.toFixed(2)}
                  </p>
                  <p className={`mt-3 flex items-center gap-2 rounded-lg border p-3 text-sm font-extrabold ${VERDICT_STYLE[r.blind.verdict] ?? ""}`}>
                    <Sparkles size={15} aria-hidden /> {r.final_verdict}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-fg2">{r.blind.rationale}</p>
                </div>
              </div>
            ) : (
              <div className="mt-4 grid min-h-[260px] place-items-center rounded-2xl border border-dashed border-hairline bg-surface p-8 text-center text-fg2">
                {loading ? <Loader2 className="animate-spin" /> : <p className="max-w-sm text-sm">No live result yet. Nothing here is pre-filled, so what you see after pressing Run is exactly what the model returned.</p>}
              </div>
            )}

            {r && (
              <p className="mt-3 font-mono text-[11px] text-[#8B93A4]">
                <AnimatePresence mode="wait">
                  <motion.span key={slot} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    {r.is_simulated ? "calibrated replay" : `${r.provider} · ${r.model}`} · latency{" "}
                    {r.is_simulated ? `${r.latency_ms.toFixed(2)} ms CPU` : `${Math.round(r.latency_ms)} ms network`} ·{" "}
                    {current!.source === "api" ? "served by FastAPI" : "served by embedded client engine"}
                  </motion.span>
                </AnimatePresence>
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

