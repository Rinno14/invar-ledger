"use client";

import { motion } from "framer-motion";
import { AlertTriangle, Clock, Loader2, Play, ShieldCheck, Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  runLayer3,
  type CaseId,
  type EngineSource,
  type Layer3Result,
} from "@/lib/api";

type PublicVisionMode = "instant" | "hf_open";

const CASES: { id: CaseId; label: string; short: string; crop: string; truth: string }[] = [
  {
    id: "case_b",
    label: 'Case B: Driver Wrote "35", Vendor Billed "38" (Fraud!)',
    short: "Case B",
    crop: "/assets/crops/fraud_35_00.png",
    truth: "35",
  },
  {
    id: "case_a",
    label: 'Case A: Messy Ink "38" (Legit Shortage)',
    short: "Case A",
    crop: "/assets/crops/messy_38_00.png",
    truth: "38",
  },
  {
    id: "case_c",
    label: "Case C: Destroyed Ink Smear (Escalation)",
    short: "Case C",
    crop: "/assets/crops/destroyed_smear_00.png",
    truth: "unreadable",
  },
];

const MODES: { id: PublicVisionMode; title: string; badge: string; badgeCls: string; blurb: string }[] = [
  {
    id: "instant",
    title: "Instant Demo (Calibrated Beam Replay)",
    badge: "SIMULATION · 0 ms",
    badgeCls: "border-amberSig/50 bg-amberSig/10 text-[#FBBF24]",
    blurb: "Zero-latency behavioral simulation showing the exact read_roi_blind() firewall and Shannon entropy math.",
  },
  {
    id: "hf_open",
    title: "Live Cloud VLM (Zero-Setup Real Model)",
    badge: "LIVE · Gemini Flash",
    badgeCls: "border-emeraldSig/50 bg-emeraldSig/10 text-[#34D399]",
    blurb: "1-click real multimodal inference (no API key required). Auto-discovers latest live Flash model and degrades gracefully if free quota caps.",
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

/** Unobstructed BoL image frame: telemetry strip sits cleanly BELOW the crop so digits are 100% clear. */
function Reticle({ src }: { src: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ZOOM = 2.6;
  const LENS = 132;
  return (
    <div className="overflow-hidden rounded-xl border border-hairline bg-obsidian">
      <div
        ref={ref}
        className="relative aspect-[420/170] w-full cursor-crosshair overflow-hidden bg-obsidian"
        onMouseMove={(e) => {
          const r = ref.current!.getBoundingClientRect();
          setPos({ x: e.clientX - r.left, y: e.clientY - r.top });
        }}
        onMouseLeave={() => setPos(null)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt="Scanned bill of lading remark crop"
          className="h-full w-full select-none object-cover"
          draggable={false}
        />
        {[
          "left-2 top-2 border-l-2 border-t-2",
          "right-2 top-2 border-r-2 border-t-2",
          "bottom-2 left-2 border-b-2 border-l-2",
          "bottom-2 right-2 border-b-2 border-r-2",
        ].map((c) => (
          <span key={c} className={`pointer-events-none absolute h-4 w-4 border-emeraldSig ${c}`} aria-hidden />
        ))}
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
      {/* Dedicated footer telemetry strip — never covers the handwritten ink */}
      <div className="flex items-center justify-between gap-2 border-t border-hairline bg-elevated px-3.5 py-2 font-mono text-[11px] text-[#34D399]">
        <span className="truncate">ROI: BOL_REMARKS_AND_QTY_BOX</span>
        <span className="shrink-0 text-fg2">Hover to magnify {ZOOM}×</span>
      </div>
    </div>
  );
}

function primedVerdict(r: Layer3Result): { text: string; cls: string } {
  const p = r.primed;
  if (p.approved_claim && r.true_qty !== null && r.true_qty !== r.claimed_qty)
    return {
      text: `SYCOPHANCY: rubber-stamped ${r.claimed_qty}. Driver actually wrote ${r.true_qty}. Fraud approved.`,
      cls: VERDICT_STYLE.CONFIRMED_DISCREPANCY_FRAUD,
    };
  if (p.approved_claim && r.true_qty === null)
    return {
      text: `Confidently “confirmed” ${r.claimed_qty} on destroyed ink. Pure hallucination.`,
      cls: VERDICT_STYLE.CONFIRMED_DISCREPANCY_FRAUD,
    };
  if (p.approved_claim)
    return {
      text: `Approved ${r.claimed_qty}—right answer, but only because the prompt leaked it.`,
      cls: VERDICT_STYLE.HUMAN_ESCALATION,
    };
  return {
    text: `Resisted the leading prompt on this run (read ${p.parsed_value ?? "UNREADABLE"}).`,
    cls: VERDICT_STYLE.REJECTED_CLAIM,
  };
}

export default function Layer3VisionLab() {
  const [mode, setMode] = useState<PublicVisionMode>("instant");
  // Default to Case B (Fraud 35 vs 38) so visitors immediately see sycophancy vs Blind-Beam
  const [caseId, setCaseId] = useState<CaseId>("case_b");
  const [results, setResults] = useState<Record<string, { r: Layer3Result; source: EngineSource }>>({});
  const [loading, setLoading] = useState(false);

  const slot = `${mode}:${caseId}`;
  const current = results[slot];

  const run = useCallback(async (m: PublicVisionMode, c: CaseId) => {
    setLoading(true);
    const out = await runLayer3({ mode: m, caseId: c });
    setResults((s) => ({ ...s, [`${m}:${c}`]: { r: out.data, source: out.source } }));
    setLoading(false);
  }, []);

  useEffect(() => {
    if (mode === "instant" && !results[`instant:${caseId}`]) void run("instant", caseId);
  }, [mode, caseId, results, run]);

  const modeInfo = MODES.find((m) => m.id === mode)!;
  const r = current?.r;
  const caseInfo = CASES.find((c) => c.id === caseId)!;
  const pHyp = useMemo(
    () =>
      r
        ? r.blind.beam
            .filter((b) => b.numeric_value !== null && r.blind.solver_hypotheses.includes(b.numeric_value))
            .reduce((s, b) => s + b.probability, 0)
        : 0,
    [r],
  );
  const nonOk = r && r.live_status !== "ok";
  const pv = r ? primedVerdict(r) : null;

  return (
    <div id="layer3">
      <div className="max-w-3xl">
        <h3 className="text-2xl font-extrabold leading-tight tracking-tight text-fg sm:text-3xl">
          Ask an AI “Does this say 38?” and it agrees—even when the driver wrote{" "}
          <span className="font-mono text-[#34D399]">35</span>.
        </h3>
        <p className="mt-2 text-base leading-relaxed text-fg2">
          We blindfold the vision model at the code interface so it physically cannot people-please.
        </p>
      </div>

      {/* 2 High-Trust Modes (Zero API-Key Input Box) */}
      <div role="tablist" aria-label="Vision mode" className="mt-6 grid gap-3 md:grid-cols-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={mode === m.id}
            onClick={() => setMode(m.id)}
            className={`relative rounded-2xl border p-4 text-left transition ${
              mode === m.id
                ? "border-fg bg-elevated"
                : m.id === "hf_open"
                  ? "border-[#FF5252]/45 bg-surface hover:border-[#FF5252]"
                  : "border-hairline bg-surface hover:border-fg2"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${m.badgeCls}`}>
                {m.badge}
              </span>
              {m.id === "hf_open" && mode === "instant" && (
                <span className="font-hand -rotate-2 text-[21px] font-bold leading-none text-[#FF5252] drop-shadow-[0_2px_8px_rgba(255,82,82,0.28)]">
                  click for real live AI!! ↙
                </span>
              )}
            </div>
            <span className="mt-2 block text-[15px] font-extrabold leading-snug text-fg">{m.title}</span>
            <span className="mt-1 block text-xs leading-relaxed text-fg2">{m.blurb}</span>
          </button>
        ))}
      </div>

      {/* Scenario tabs (Case B Fraud first) */}
      <div role="tablist" aria-label="Scenario" className="mt-5 flex flex-wrap gap-2">
        {CASES.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={caseId === c.id}
            onClick={() => setCaseId(c.id)}
            className={`rounded-2xl border px-3.5 py-2 text-left text-xs font-bold leading-snug transition sm:rounded-full sm:px-4 sm:text-sm ${
              caseId === c.id ? "border-fg bg-fg text-obsidian" : "border-hairline bg-surface text-fg2 hover:text-fg"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-4">
          <Reticle src={caseInfo.crop} />
          <div className="rounded-xl border border-hairline bg-surface p-4 text-sm leading-relaxed text-fg2">
            <p className="font-semibold text-fg">{caseInfo.label}</p>
            <p className="mt-1">{r?.case_story ?? ""}</p>
            <p className="mt-2 font-mono text-xs text-fg">
              Vendor invoice claims <b className="text-[#F87171]">38</b> · ground truth{" "}
              <b className="text-[#34D399]">{caseInfo.truth}</b>
            </p>
          </div>
          {mode === "hf_open" && (
            <div className="space-y-2">
              <button
                onClick={() => void run("hf_open", caseId)}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emeraldSig px-5 py-3.5 text-sm font-extrabold text-obsidian transition hover:bg-[#34D399] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Play size={16} aria-hidden />}
                {loading ? "Calling live model (1 primed + 3 blind samples)…" : `Run live test on ${caseInfo.short}`}
              </button>
              {!current && !loading && (
                <p className="text-center font-hand -rotate-1 text-[21px] font-bold leading-tight text-[#FF5252]">
                  ↑ hit run — zero API key needed, live Gemini call!
                </p>
              )}
            </div>
          )}
        </div>

        <div className="min-w-0">
          {/* Status + Explicit Real Millisecond Latency Banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              nonOk
                ? "border-amberSig/50 bg-amberSig/10 text-[#FBBF24]"
                : r && !r.is_simulated
                  ? "border-emeraldSig/40 bg-emeraldSig/10 text-fg"
                  : "border-hairline bg-surface text-fg2"
            }`}
            role="status"
          >
            <span className="flex items-center gap-2">
              {nonOk && <AlertTriangle size={16} className="shrink-0" aria-hidden />}
              {nonOk ? (
                <span>
                  Free live quota temporarily unavailable—automatically showing calibrated deterministic replay.
                </span>
              ) : r ? (
                <span>
                  <b className="text-fg">{r.is_simulated ? "Simulation." : "Live run."}</b> {r.status_message}
                </span>
              ) : (
                <span>{modeInfo.blurb} Click “Run live test” to execute real inference.</span>
              )}
            </span>
            {r && !r.is_simulated && (
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-emeraldSig/50 bg-obsidian px-3 py-1 font-mono text-xs font-bold text-[#34D399]">
                <Clock size={12} aria-hidden />
                Live · {r.model} · {Math.round(r.latency_ms)} ms
              </span>
            )}
          </div>

          {r ? (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {/* Left: Primed VLM */}
              <div className="rounded-2xl border border-crimsonSig/40 bg-surface p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#F87171]">Standard Primed VLM</p>
                <p className="mt-3 text-xs font-semibold text-fg2">Prompt (leaks vendor claim)</p>
                <p className="mt-1 rounded-lg border border-hairline bg-obsidian p-3 font-mono text-[11.5px] leading-relaxed text-fg">
                  <Highlight text={r.primed.prompt} needle={r.claimed_qty} />
                </p>
                <p className="mt-3 text-xs font-semibold text-fg2">Model output</p>
                <p className="mt-1 font-mono text-3xl font-bold text-fg">
                  {r.primed.parsed_value ?? (r.primed.raw_output || "—")}
                </p>
                <p className={`mt-4 rounded-lg border p-3 text-sm font-semibold leading-snug ${pv!.cls}`}>{pv!.text}</p>
              </div>

              {/* Right: Blind-Beam Arbiter */}
              <div className="rounded-2xl border border-emeraldSig/40 bg-surface p-5">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#34D399]">
                  <ShieldCheck size={14} aria-hidden /> InvarLedger Blind-Beam Arbiter
                </p>
                <p className="mt-3 text-xs font-semibold text-fg2">Code-level interface lock</p>
                <pre className="mt-1 overflow-x-auto rounded-lg border border-hairline bg-obsidian p-3 font-mono text-[11px] leading-relaxed text-fg">
{`oracle.read_roi_blind(
  doc_id="${r.doc_id}",
  roi_box="${r.roi_box}",
)`}{" "}
                  <span className="text-[#34D399]">{`# ${r.claimed_qty} absent`}</span>
                </pre>

                <p className="mt-4 text-xs font-semibold text-fg2">Blind top-K beam ({r.blind.samples.length} samples)</p>
                {r.blind.beam.length > 0 ? (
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
                              animate={{ width: `${Math.max(2, b.probability * 100)}%` }}
                              transition={{ duration: 0.65, ease: "easeOut" }}
                            />
                          </span>
                          <span className="w-10 shrink-0">{Math.round(b.probability * 100)}%</span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-2 rounded-lg border border-amberSig/40 bg-amberSig/10 px-3 py-2 font-mono text-xs text-[#FBBF24]">
                    All blind samples reported UNREADABLE — zero numeric consensus.
                  </p>
                )}

                <p className="mt-4 text-xs font-semibold text-fg2">Shannon entropy gate</p>
                <div
                  className="relative mt-1.5 h-3 rounded-full bg-elevated"
                  role="meter"
                  aria-valuenow={r.blind.normalized_entropy}
                  aria-valuemin={0}
                  aria-valuemax={1}
                  aria-label="Normalized entropy"
                >
                  <motion.div
                    className={`h-full rounded-full ${r.blind.normalized_entropy > 0.85 ? "bg-crimsonSig" : "bg-emeraldSig"}`}
                    animate={{ width: `${r.blind.normalized_entropy * 100}%` }}
                    transition={{ duration: 0.55 }}
                  />
                  <span className="absolute -top-1 bottom-[-4px] w-px bg-fg" style={{ left: "85%" }} aria-hidden />
                </div>
                <p className="mt-1 flex justify-between font-mono text-[11px] text-fg2">
                  <span>H = {r.blind.normalized_entropy.toFixed(2)}</span>
                  <span>escalate &gt; 0.85</span>
                </p>

                <p className="mt-3 rounded-lg border border-hairline bg-elevated px-3 py-2 font-mono text-[11px] text-fg">
                  {`{${r.blind.solver_hypotheses.join(", ")}} ∩ beam → p_hyp = ${pHyp.toFixed(2)}`}
                </p>
                <p className={`mt-3 flex items-center gap-2 rounded-lg border p-3 text-sm font-extrabold ${VERDICT_STYLE[r.blind.verdict] ?? ""}`}>
                  <Sparkles size={15} aria-hidden /> {r.final_verdict}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-fg2">{r.blind.rationale}</p>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid min-h-[240px] place-items-center rounded-2xl border border-dashed border-hairline bg-surface p-8 text-center text-fg2">
              {loading ? (
                <Loader2 className="animate-spin text-emeraldSig" size={26} />
              ) : (
                <p className="max-w-sm text-sm">
                  Press <b className="text-fg">Run live test on {caseInfo.short}</b> to invoke the live multimodal VLM and
                  measure real latency.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
