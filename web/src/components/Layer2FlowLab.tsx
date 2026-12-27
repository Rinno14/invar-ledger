"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertOctagon, BadgeCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { runLayer2, type EngineSource, type FlowLink, type Layer2Result } from "@/lib/api";
import { layer2Fallback } from "@/lib/fallback";

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const BOX: Record<string, Box> = {
  po99: { x: 10, y: 215, w: 170, h: 92 },
  truck1: { x: 270, y: 100, w: 170, h: 92 },
  truck2: { x: 270, y: 340, w: 170, h: 92 },
  rma: { x: 540, y: 8, w: 200, h: 66 },
  invA: { x: 770, y: 54, w: 220, h: 104 },
  invB: { x: 770, y: 226, w: 220, h: 96 },
  invC: { x: 770, y: 398, w: 220, h: 104 },
  penalty: { x: 510, y: 440, w: 210, h: 66 },
};

const usd = (c: number) => `$${(c / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}`;

function Padlock({ x, y, open, color }: { x: number; y: number; open: boolean; color: string }) {
  return (
    <motion.g
      transform={`translate(${x} ${y})`}
      animate={open ? { rotate: [0, -10, 10, -6, 0] } : { rotate: 0 }}
      transition={{ duration: 0.6 }}
      style={{ transformOrigin: "9px 17px", transformBox: "fill-box" }}
    >
      <path
        d={open ? "M3 11 V7 a6 6 0 0 1 12 0" : "M3 11 V7 a6 6 0 0 1 12 0 V11"}
        fill="none"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        transform={open ? "translate(7 -4) rotate(18 9 11)" : undefined}
      />
      <rect y={11} width={18} height={14} rx={3} fill={color} />
      <circle cx={9} cy={18} r={2} fill="#0B0C0E" />
    </motion.g>
  );
}

function linkPath(l: FlowLink): { d: string; mx: number; my: number } {
  const s = BOX[l.source];
  const t = BOX[l.target];
  const sx = s.x + s.w;
  const sy = s.y + s.h / 2;
  const tx = t.x;
  const ty = t.y + t.h / 2;
  const cx = (sx + tx) / 2;
  const d = `M ${sx} ${sy} C ${cx} ${sy}, ${cx} ${ty}, ${tx} ${ty}`;
  // point at t=0.5 of the cubic
  const mx = (sx + 3 * cx + 3 * cx + tx) / 8;
  const my = (sy + 3 * sy + 3 * ty + ty) / 8;
  return { d, mx, my };
}

function linkStyle(l: FlowLink, lock: boolean): { color: string; label: string } {
  if (l.kind === "unbacked") return { color: "#EF4444", label: `${l.value} unbacked` };
  if (l.kind === "frozen") return { color: "#10B981", label: `${l.value} frozen` };
  if (l.kind === "damaged") return { color: "#F59E0B", label: `${l.value} dmg` };
  if (l.kind === "supply") return { color: "#3B82F6", label: `${l.value}` };
  if (!lock && l.target === "invC") return { color: "#EF4444", label: `${l.value} stolen` };
  return { color: "#60A5FA", label: `${l.value}` };
}

function NodeBox({
  id,
  title,
  sub,
  stroke,
  fill = "#13151A",
  dashed,
}: {
  id: string;
  title: string;
  sub: string;
  stroke: string;
  fill?: string;
  dashed?: boolean;
}) {
  const b = BOX[id];
  return (
    <g>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={12} fill={fill} stroke={stroke} strokeWidth={2} strokeDasharray={dashed ? "6 5" : undefined} />
      <text x={b.x + 14} y={b.y + 28} fontSize={15} fontWeight={800} fill="#F3F4F6">
        {title}
      </text>
      <text x={b.x + 14} y={b.y + 49} fontSize={12} fill="#A1A7B5" fontFamily="var(--font-mono)">
        {sub}
      </text>
    </g>
  );
}

export default function Layer2FlowLab() {
  const [lock, setLock] = useState(true);
  const [res, setRes] = useState<Layer2Result>(() => layer2Fallback(true));
  const [source, setSource] = useState<EngineSource>("client");
  const seq = useRef(0);

  useEffect(() => {
    const id = ++seq.current;
    runLayer2(lock).then((out) => {
      if (id !== seq.current) return;
      setRes(out.data);
      setSource(out.source);
    });
  }, [lock]);

  // keep the diagram consistent with the toggle even while a request is in flight
  const view = res.lock_paid_ledger === lock ? res : layer2Fallback(lock);
  const proof = view.dispute_proof;

  return (
    <section id="layer2" className="border-t border-hairline px-6 py-28">
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.18em] text-emeraldSig">Act 4 · Layer 2 Lab</p>
        <h2 className="mt-3 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-fg sm:text-5xl">
          Immutable residual flow &amp; the GAAP padlock
        </h2>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg2">
          Same PO, same trucks, same three invoices. The only thing that changes is whether the solver is allowed to touch
          money that has already been paid.
        </p>

        <div role="tablist" aria-label="GAAP lock" className="mt-9 grid gap-2 rounded-2xl border border-hairline bg-surface p-2 md:grid-cols-2">
          {(
            [
              [true, "🔒 GAAP Closed-Ledger Lock: ON (InvarLedger)", "bg-emeraldSig text-obsidian"],
              [false, "🔓 GAAP Lock: OFF (Unfrozen Global MCMF)", "bg-crimsonSig text-obsidian"],
            ] as const
          ).map(([val, label, active]) => (
            <button
              key={label}
              role="tab"
              aria-selected={lock === val}
              onClick={() => setLock(val)}
              className={`rounded-xl px-5 py-4 text-left text-base font-extrabold transition ${
                lock === val ? active : "bg-elevated text-fg2 hover:text-fg"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <div className="overflow-hidden rounded-2xl border border-hairline bg-surface p-3 sm:p-5">
            <svg viewBox="0 0 1000 520" className="w-full" role="img" aria-label="Flow network from PO 99 through two trucks to three invoices">
              <defs>
                <pattern id="l2grid" width="26" height="26" patternUnits="userSpaceOnUse">
                  <path d="M26 0H0V26" fill="none" stroke="#1B1E26" strokeWidth={1} />
                </pattern>
              </defs>
              <rect width={1000} height={520} fill="url(#l2grid)" opacity={0.7} />
              {/* links */}
              <g key={`links-${lock}`}>
                {view.links.map((l, i) => {
                  const { d, mx, my } = linkPath(l);
                  const st = linkStyle(l, lock);
                  const w = Math.min(22, 3 + (l.value / 600) * 18);
                  return (
                    <g key={`${l.source}-${l.target}-${l.kind}-${i}`}>
                      <motion.path
                        d={d}
                        fill="none"
                        stroke={st.color}
                        strokeOpacity={l.kind === "supply" ? 0.4 : 0.55}
                        strokeWidth={w}
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.9, delay: i * 0.05 }}
                      />
                      <path d={d} fill="none" stroke="#F3F4F6" strokeOpacity={0.55} strokeWidth={1.6} className="flow-dash" />
                      <g transform={`translate(${mx} ${my})`}>
                        <rect x={-34} y={-11} width={68} height={22} rx={11} fill="#0B0C0E" stroke={st.color} />
                        <text textAnchor="middle" y={4} fontSize={11} fontWeight={700} fill="#F3F4F6" fontFamily="var(--font-mono)">
                          {st.label}
                        </text>
                      </g>
                    </g>
                  );
                })}
              </g>

              {/* nodes */}
              <NodeBox id="po99" title="PO #99" sub="1,200 ea ordered" stroke="#3B82F6" />
              <NodeBox id="truck1" title="Truck 1" sub="480 good · 24 damaged" stroke="#3B82F6" />
              <NodeBox id="truck2" title="Truck 2" sub="360 good (day 10)" stroke="#3B82F6" />
              <NodeBox id="rma" title="RMA / Quarantine" sub="24 ea · never billable" stroke="#F59E0B" fill="#2A2210" />
              <NodeBox
                id="invA"
                title="Invoice A · PAID"
                sub="600 ea"
                stroke={lock ? "#10B981" : "#EF4444"}
                fill={lock ? "#0E2A22" : "#2D1215"}
              />
              <NodeBox id="invB" title="Open Invoice B" sub="240 ea" stroke="#3B82F6" />
              <NodeBox
                id="invC"
                title="Invoice C · OPEN"
                sub="120 ea"
                stroke={lock ? "#EF4444" : "#60A5FA"}
                fill={lock ? "#2D1215" : "#13151A"}
              />
              <NodeBox id="penalty" title="UNBACKED PENALTY HUB" sub="no truck behind these units" stroke="#EF4444" dashed />

              {/* node annotations */}
              {lock ? (
                <>
                  <Padlock x={BOX.invA.x + BOX.invA.w - 34} y={BOX.invA.y + 12} open={false} color="#10B981" />
                  <text x={BOX.invA.x + 14} y={BOX.invA.y + 76} fontSize={12} fontWeight={800} fill="#34D399" fontFamily="var(--font-mono)">
                    FROZEN · cannot be re-solved
                  </text>
                  <text x={BOX.invC.x + 14} y={BOX.invC.y + 76} fontSize={12} fontWeight={800} fill="#F87171" fontFamily="var(--font-mono)">
                    DOUBLE-BILL · {usd(proof?.overbilled_amount_cents ?? 465600)}
                  </text>
                  <text x={BOX.invC.x + 14} y={BOX.invC.y + 92} fontSize={11} fill="#F3F4F6" fontFamily="var(--font-mono)">
                    fed only by the penalty hub
                  </text>
                </>
              ) : (
                <>
                  <motion.rect
                    x={BOX.invA.x - 6}
                    y={BOX.invA.y - 6}
                    width={BOX.invA.w + 12}
                    height={BOX.invA.h + 12}
                    rx={16}
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth={3}
                    animate={{ opacity: [0.9, 0.1, 0.9], scale: [1, 1.03, 1] }}
                    transition={{ duration: 1.4, repeat: Infinity }}
                    style={{ transformOrigin: `${BOX.invA.x + BOX.invA.w / 2}px ${BOX.invA.y + BOX.invA.h / 2}px` }}
                  />
                  <Padlock x={BOX.invA.x + BOX.invA.w - 34} y={BOX.invA.y + 12} open color="#EF4444" />
                  <text x={BOX.invA.x + 14} y={BOX.invA.y + 76} fontSize={12} fontWeight={800} fill="#F87171" fontFamily="var(--font-mono)">
                    PADLOCK BROKEN · blamed wrongly
                  </text>
                  <text x={BOX.invC.x + 14} y={BOX.invC.y + 76} fontSize={12} fontWeight={800} fill="#FBBF24" fontFamily="var(--font-mono)">
                    looks clean ✓ (it is not)
                  </text>
                  <text x={BOX.invC.x + 14} y={BOX.invC.y + 92} fontSize={11} fill="#F3F4F6" fontFamily="var(--font-mono)">
                    took Truck 2 units from A
                  </text>
                </>
              )}
            </svg>
            <p className="mt-2 flex items-center gap-2 px-2 font-mono text-[11px] text-[#8B93A4]">
              <span className={`h-2 w-2 rounded-full ${source === "api" ? "bg-emeraldSig" : "bg-amberSig"}`} />
              {source === "api" ? "Real FastAPI solve" : "Replay of a real engine run (client)"} · {view.engine} · {view.solve_time_ms.toFixed(2)} ms
            </p>
          </div>

          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 font-mono">
              <div className="rounded-xl border border-hairline bg-surface p-4">
                <p className="text-[11px] uppercase tracking-wider text-fg2">GAAP violations</p>
                <p className={`mt-1 text-4xl font-bold ${view.gaap_violations === 0 ? "text-[#34D399]" : "text-[#F87171]"}`}>{view.gaap_violations}</p>
              </div>
              <div className="rounded-xl border border-hairline bg-surface p-4">
                <p className="text-[11px] uppercase tracking-wider text-fg2">Violator attribution</p>
                <p className={`mt-1 text-3xl font-bold ${view.attribution_correct ? "text-[#34D399]" : "text-[#F87171]"}`}>
                  {view.attribution_correct ? "CORRECT" : "WRONG"}
                </p>
                <p className="mt-1 text-xs text-fg2">blames {view.violator_invoice}</p>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {lock && proof ? (
                <motion.div
                  key="proof"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="rounded-2xl border border-emeraldSig/40 bg-surface p-5"
                >
                  <p className="flex items-center gap-2 text-sm font-extrabold text-[#34D399]">
                    <BadgeCheck size={17} aria-hidden /> CP-SAT Minimal Unsatisfiable Core (IIS) Dispute Certificate
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-fg">
                    Plain English: the three paid and open invoices together claim <b>960</b> units, but the trucks only
                    delivered <b>840</b> good ones. Remove any one of the atoms below and the contradiction disappears, which makes
                    this the smallest possible audit proof.
                  </p>
                  <p className="mt-3 rounded-lg border border-hairline bg-elevated p-3 text-sm leading-relaxed text-fg2">{proof.human_summary}</p>
                  <dl className="mt-4 grid grid-cols-3 gap-2 font-mono text-xs">
                    {[
                      ["Overbilled", `${proof.overbilled_qty} ea`],
                      ["Amount", usd(proof.overbilled_amount_cents)],
                      ["Spare capacity", `${proof.remaining_receipt_capacity} ea`],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-lg bg-elevated p-2">
                        <dt className="text-fg2">{k}</dt>
                        <dd className="mt-0.5 text-sm font-bold text-fg">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-4 text-xs font-semibold text-fg2">IIS conflicting atoms</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {proof.iis_conflicting_atoms.map((a) => (
                      <li key={a} className="rounded-full border border-hairline bg-elevated px-2.5 py-1 font-mono text-[11px] text-fg">
                        {a}
                      </li>
                    ))}
                  </ul>
                  <details className="group mt-4">
                    <summary className="cursor-pointer text-sm font-semibold text-[#60A5FA] hover:underline">Expand raw JSON certificate</summary>
                    <pre className="mt-2 max-h-72 overflow-auto rounded-lg border border-hairline bg-obsidian p-3 font-mono text-[11px] leading-relaxed text-fg">
                      {JSON.stringify(proof, null, 2)}
                    </pre>
                  </details>
                </motion.div>
              ) : (
                <motion.div
                  key="breach"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="rounded-2xl border border-crimsonSig/60 bg-surface p-5"
                >
                  <p className="flex items-center gap-2 text-sm font-extrabold text-[#F87171]">
                    <AlertOctagon size={17} aria-hidden /> Unfrozen Network Simplex broke the padlock
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-fg">
                    With nothing frozen, the solver is free to optimise globally. It re-routed Invoice A’s 120 units from Truck 2
                    to the newest invoice, then reported the shortfall on <b>Invoice A</b>, an invoice that was already paid and
                    perfectly legitimate.
                  </p>
                  <ul className="mt-4 space-y-2 font-mono text-xs text-fg">
                    <li className="rounded-lg bg-elevated p-2.5">GAAP Violations: <b className="text-[#F87171]">{view.gaap_violations}</b> (history rewritten)</li>
                    <li className="rounded-lg bg-elevated p-2.5">Violator Attribution: <b className="text-[#F87171]">WRONG</b> (blames INV-A, real culprit INV-C)</li>
                    <li className="rounded-lg bg-elevated p-2.5">Audit proof: <b className="text-[#FBBF24]">none</b>. A solver output is not a certificate.</li>
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
