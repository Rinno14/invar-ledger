"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertOctagon, BadgeCheck, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { runLayer2, type EngineSource, type FlowLink, type Layer2Result } from "@/lib/api";
import { layer2Fallback } from "@/lib/fallback";

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

// Generous 1020x600 layout so RMA, Trucks, Invoices A/B/C, and UNBACKED PENALTY HUB never crowd
const BOX: Record<string, Box> = {
  po99: { x: 14, y: 246, w: 180, h: 98 },
  truck1: { x: 260, y: 120, w: 192, h: 98 },
  truck2: { x: 260, y: 368, w: 192, h: 98 },
  rma: { x: 512, y: 16, w: 224, h: 74 },
  invA: { x: 774, y: 58, w: 232, h: 112 },
  invB: { x: 774, y: 234, w: 232, h: 102 },
  invC: { x: 774, y: 398, w: 232, h: 112 },
  penalty: { x: 492, y: 506, w: 242, h: 76 },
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
      {!open && (
        <motion.circle
          cx={9}
          cy={18}
          r={16}
          fill={color}
          animate={{ opacity: [0.12, 0.32, 0.12] }}
          transition={{ duration: 2.2, repeat: Infinity }}
        />
      )}
      <path
        d={open ? "M3 11 V7 a6 6 0 0 1 12 0" : "M3 11 V7 a6 6 0 0 1 12 0 V11"}
        fill="none"
        stroke={color}
        strokeWidth={2.5}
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
  const mx = (sx + 3 * cx + 3 * cx + tx) / 8;
  const my = (sy + 3 * sy + 3 * ty + ty) / 8;
  return { d, mx, my };
}

function linkStyle(l: FlowLink, lock: boolean): { color: string; pulse: string; label: string } {
  if (l.kind === "unbacked") return { color: "#EF4444", pulse: "#FCA5A5", label: `${l.value} unbacked` };
  if (l.kind === "frozen") return { color: "#10B981", pulse: "#6EE7B7", label: `${l.value} frozen` };
  if (l.kind === "damaged") return { color: "#F59E0B", pulse: "#FDE68A", label: `${l.value} dmg` };
  if (l.kind === "supply") return { color: "#3B82F6", pulse: "#93C5FD", label: `${l.value} ea` };
  if (!lock && l.target === "invC") return { color: "#EF4444", pulse: "#FCA5A5", label: `${l.value} stolen` };
  return { color: "#60A5FA", pulse: "#BFDBFE", label: `${l.value} ea` };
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
      <rect
        x={b.x}
        y={b.y}
        width={b.w}
        height={b.h}
        rx={12}
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
        strokeDasharray={dashed ? "6 5" : undefined}
      />
      <text x={b.x + 15} y={b.y + 30} fontSize={15.5} fontWeight={800} fill="#F3F4F6">
        {title}
      </text>
      <text x={b.x + 15} y={b.y + 52} fontSize={12.5} fill="#A1A7B5" fontFamily="var(--font-mono)">
        {sub}
      </text>
    </g>
  );
}

export default function Layer2FlowLab() {
  const [lock, setLock] = useState(true);
  const [showJson, setShowJson] = useState(false);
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

  const view = res.lock_paid_ledger === lock ? res : layer2Fallback(lock);
  const proof = view.dispute_proof;

  return (
    <div id="layer2">
      <div className="max-w-3xl">
        <h3 className="text-2xl font-extrabold leading-tight tracking-tight text-fg sm:text-3xl">
          Paid money is concrete. AI solvers treat it like clay.
        </h3>
        <p className="mt-2 text-base leading-relaxed text-fg2">
          Flip the padlock off and watch a standard solver illegally rewrite a settled bill and blame the wrong invoice.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="GAAP lock"
        className="mt-6 grid gap-2 rounded-2xl border border-hairline bg-surface p-2 md:grid-cols-2"
      >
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
            className={`rounded-xl px-5 py-3.5 text-left text-sm font-extrabold transition sm:text-base ${
              lock === val ? active : "bg-elevated text-fg2 hover:text-fg"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="overflow-hidden rounded-2xl border border-hairline bg-surface p-3 sm:p-5">
          <p className="mb-2 font-mono text-[10.5px] text-fg2 sm:hidden">
            ↔ Swipe flow graph horizontally to inspect all nodes
          </p>
          <div className="overflow-x-auto">
          <svg
            viewBox="0 0 1020 600"
            className="w-full min-w-[600px] sm:min-w-0"
            role="img"
            aria-label="Animated flow network from PO 99 through two trucks to three invoices"
          >
            <defs>
              <pattern id="l2grid" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M28 0H0V28" fill="none" stroke="#1B1E26" strokeWidth={1} />
              </pattern>
            </defs>
            <rect width={1020} height={600} fill="url(#l2grid)" opacity={0.75} />

            {/* Links + glowing animated data pulses */}
            <g key={`links-${lock}`}>
              {view.links.map((l, i) => {
                const { d, mx, my } = linkPath(l);
                const st = linkStyle(l, lock);
                const w = Math.min(20, 3.5 + (l.value / 600) * 16);
                const pathId = `flow-path-${lock ? "on" : "off"}-${i}`;
                return (
                  <g key={pathId}>
                    <motion.path
                      id={pathId}
                      d={d}
                      fill="none"
                      stroke={st.color}
                      strokeOpacity={l.kind === "supply" ? 0.36 : 0.52}
                      strokeWidth={w}
                      strokeLinecap="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.8, delay: i * 0.05 }}
                    />
                    <path d={d} fill="none" stroke="#F3F4F6" strokeOpacity={0.42} strokeWidth={1.5} className="flow-dash" />
                    {/* Flowing glowing data pulse */}
                    <circle r={4.2} fill={st.pulse}>
                      <animateMotion dur={`${2.2 + (i % 3) * 0.45}s`} repeatCount="indefinite" path={d} />
                    </circle>
                    <g transform={`translate(${mx} ${my})`}>
                      <rect x={-42} y={-12} width={84} height={24} rx={12} fill="#0B0C0E" stroke={st.color} strokeWidth={1.25} />
                      <text textAnchor="middle" y={4.5} fontSize={11.5} fontWeight={700} fill="#F3F4F6" fontFamily="var(--font-mono)">
                        {st.label}
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>

            {/* Nodes */}
            <NodeBox id="po99" title="PO #99" sub="1,200 ea ordered" stroke="#3B82F6" />
            <NodeBox id="truck1" title="Truck 1" sub="480 good · 24 dmg" stroke="#3B82F6" />
            <NodeBox id="truck2" title="Truck 2" sub="360 good (day 10)" stroke="#3B82F6" />
            <NodeBox id="rma" title="RMA / Quarantine" sub="24 ea · never billable" stroke="#F59E0B" fill="#2A2210" />
            <NodeBox
              id="invA"
              title="Invoice A · PAID"
              sub="600 ea settled"
              stroke={lock ? "#10B981" : "#EF4444"}
              fill={lock ? "#0E2A22" : "#2D1215"}
            />
            <NodeBox id="invB" title="Open Invoice B" sub="240 ea residual" stroke="#3B82F6" />
            <NodeBox
              id="invC"
              title="Invoice C · OPEN"
              sub="120 ea billed"
              stroke={lock ? "#EF4444" : "#60A5FA"}
              fill={lock ? "#2D1215" : "#13151A"}
            />
            <NodeBox id="penalty" title="UNBACKED PENALTY HUB" sub="no truck behind these units" stroke="#EF4444" dashed />

            {/* State annotations */}
            {lock ? (
              <>
                <Padlock x={BOX.invA.x + BOX.invA.w - 34} y={BOX.invA.y + 14} open={false} color="#10B981" />
                <text x={BOX.invA.x + 15} y={BOX.invA.y + 82} fontSize={12.5} fontWeight={800} fill="#34D399" fontFamily="var(--font-mono)">
                  FROZEN · cannot mutate
                </text>
                <text x={BOX.invC.x + 15} y={BOX.invC.y + 82} fontSize={12.5} fontWeight={800} fill="#F87171" fontFamily="var(--font-mono)">
                  DOUBLE-BILL · {usd(proof?.overbilled_amount_cents ?? 465600)}
                </text>
                <text x={BOX.invC.x + 15} y={BOX.invC.y + 99} fontSize={11.5} fill="#F3F4F6" fontFamily="var(--font-mono)">
                  fed solely by penalty hub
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
                  animate={{ opacity: [0.95, 0.15, 0.95], scale: [1, 1.025, 1] }}
                  transition={{ duration: 1.3, repeat: Infinity }}
                  style={{
                    transformOrigin: `${BOX.invA.x + BOX.invA.w / 2}px ${BOX.invA.y + BOX.invA.h / 2}px`,
                  }}
                />
                <Padlock x={BOX.invA.x + BOX.invA.w - 34} y={BOX.invA.y + 14} open color="#EF4444" />
                <text x={BOX.invA.x + 15} y={BOX.invA.y + 82} fontSize={12.5} fontWeight={800} fill="#F87171" fontFamily="var(--font-mono)">
                  PADLOCK BREACHED · blamed
                </text>
                <text x={BOX.invC.x + 15} y={BOX.invC.y + 82} fontSize={12.5} fontWeight={800} fill="#FBBF24" fontFamily="var(--font-mono)">
                  looks clean ✓ (false!)
                </text>
                <text x={BOX.invC.x + 15} y={BOX.invC.y + 99} fontSize={11.5} fill="#F3F4F6" fontFamily="var(--font-mono)">
                  stole Truck 2 flow from A
                </text>
              </>
            )}
          </svg>
          </div>
          <p className="mt-2 flex items-center gap-2 px-2 font-mono text-[11px] text-[#8B93A4]">
            <span className={`h-2 w-2 rounded-full ${source === "api" ? "bg-emeraldSig" : "bg-amberSig"}`} />
            {source === "api" ? "Live OR-Tools solve" : "Edge replay of real solver run"} · {view.solve_time_ms.toFixed(2)} ms
          </p>
        </div>

        {/* Right Proof Column */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 font-mono">
            <div className="rounded-xl border border-hairline bg-surface p-4">
              <p className="text-[11px] uppercase tracking-wider text-fg2">GAAP violations</p>
              <p className={`mt-1 text-3xl font-bold ${view.gaap_violations === 0 ? "text-[#34D399]" : "text-[#F87171]"}`}>
                {view.gaap_violations}
              </p>
            </div>
            <div className="rounded-xl border border-hairline bg-surface p-4">
              <p className="text-[11px] uppercase tracking-wider text-fg2">Violator attribution</p>
              <p className={`mt-1 text-2xl font-bold ${view.attribution_correct ? "text-[#34D399]" : "text-[#F87171]"}`}>
                {view.attribution_correct ? "CORRECT" : "WRONG"}
              </p>
              <p className="mt-0.5 text-xs text-fg2">blames {view.violator_invoice}</p>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {lock && proof ? (
              <motion.div
                key="proof"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl border border-emeraldSig/40 bg-surface p-5"
              >
                <p className="flex items-center gap-2 text-sm font-extrabold text-[#34D399]">
                  <BadgeCheck size={17} aria-hidden /> CP-SAT Dispute Certificate (IIS)
                </p>
                <p className="mt-3 text-sm leading-relaxed text-fg">
                  The three invoices claim <b>960</b> units, but trucks delivered only <b>840</b> good ones. Because paid
                  Invoice A is frozen, CP-SAT proves Invoice C is the exact <b>120-unit ($4,656.00)</b> double-bill.
                </p>
                <p className="mt-3 rounded-lg border border-hairline bg-elevated p-3 text-xs leading-relaxed text-fg2">
                  {proof.human_summary}
                </p>
                <dl className="mt-4 grid grid-cols-3 gap-2 font-mono text-xs">
                  {[
                    ["Overbilled", `${proof.overbilled_qty} ea`],
                    ["Amount", usd(proof.overbilled_amount_cents)],
                    ["Spare cap", `${proof.remaining_receipt_capacity} ea`],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-elevated p-2.5">
                      <dt className="text-fg2">{k}</dt>
                      <dd className="mt-0.5 text-sm font-bold text-fg">{v}</dd>
                    </div>
                  ))}
                </dl>

                <button
                  type="button"
                  onClick={() => setShowJson((v) => !v)}
                  aria-expanded={showJson}
                  className="mt-4 flex w-full items-center justify-between rounded-lg border border-hairline bg-elevated px-3.5 py-2 font-mono text-xs font-semibold text-[#60A5FA] transition hover:border-steelSig/60"
                >
                  <span>View Formal CP-SAT JSON Proof</span>
                  <ChevronDown size={14} className={`transition-transform ${showJson ? "rotate-180" : ""}`} aria-hidden />
                </button>
                <AnimatePresence initial={false}>
                  {showJson && (
                    <motion.pre
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-2 max-h-64 overflow-auto rounded-lg border border-hairline bg-obsidian p-3 font-mono text-[11px] leading-relaxed text-fg"
                    >
                      {JSON.stringify(proof, null, 2)}
                    </motion.pre>
                  )}
                </AnimatePresence>
              </motion.div>
            ) : (
              <motion.div
                key="breach"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-2xl border border-crimsonSig/60 bg-surface p-5"
              >
                <p className="flex items-center gap-2 text-sm font-extrabold text-[#F87171]">
                  <AlertOctagon size={17} aria-hidden /> Unfrozen Solver Broke the Padlock
                </p>
                <p className="mt-3 text-sm leading-relaxed text-fg">
                  Without a closed-ledger lock, global Min-Cost Flow steals 120 units from Truck 2 away from already-paid{" "}
                  <b>Invoice A</b> to satisfy the newest bill—blaming a settled invoice instead of duplicate <b>Invoice C</b>.
                </p>
                <ul className="mt-4 space-y-2 font-mono text-xs text-fg">
                  <li className="rounded-lg bg-elevated p-2.5">
                    GAAP Violations: <b className="text-[#F87171]">{view.gaap_violations}</b> (paid history rewritten)
                  </li>
                  <li className="rounded-lg bg-elevated p-2.5">
                    Violator Attribution: <b className="text-[#F87171]">WRONG</b> (blamed INV-A instead of INV-C)
                  </li>
                  <li className="rounded-lg bg-elevated p-2.5">
                    Formal Audit Proof: <b className="text-[#FBBF24]">none</b>
                  </li>
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
