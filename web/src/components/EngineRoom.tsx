"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, EyeOff, Lock, Scale } from "lucide-react";

import HandSketchNote from "@/components/HandSketchNote";
import Layer1Lab from "@/components/Layer1Lab";
import Layer2FlowLab from "@/components/Layer2FlowLab";
import Layer3VisionLab from "@/components/Layer3VisionLab";

export type EngineTab = 1 | 2 | 3;

const TABS: {
  id: EngineTab;
  code: string;
  shortLabel: string;
  label: string;
  sub: string;
  metric: string;
  icon: typeof Scale;
}[] = [
  { id: 1, code: "01", shortLabel: "SKUs", label: "Opaque SKUs", sub: "Price & weight physics", metric: "98.3% F1", icon: Scale },
  { id: 2, code: "02", shortLabel: "Lock", label: "Paid Ledger Lock", sub: "GAAP flow & IIS proof", metric: "0 rewrites", icon: Lock },
  { id: 3, code: "03", shortLabel: "Vision", label: "Blind Vision", sub: "Anti-sycophancy arbiter", metric: "Live AI", icon: EyeOff },
];

export default function EngineRoom({
  activeTab,
  onTabChange,
}: {
  activeTab: EngineTab;
  onTabChange: (tab: EngineTab) => void;
}) {
  return (
    <section id="engine-room" className="bg-paper-grain scroll-mt-28 px-3 py-8 sm:px-6 sm:py-12">
      {/* Compact Perforated Freight Manifest / Pipeline Telemetry Strip (Light -> Dark editorial bridge) */}
      <div className="relative mx-auto mb-5 max-w-[1320px]">
        <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[#CFCBC0] bg-white/90 px-5 py-3 shadow-sm">
          {/* Semicircular archival punch-card notches */}
          <span
            aria-hidden
            className="pointer-events-none absolute -left-2.5 top-1/2 hidden h-5 w-5 -translate-y-1/2 rounded-full border-r border-dashed border-[#CFCBC0] bg-paper sm:block"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -right-2.5 top-1/2 hidden h-5 w-5 -translate-y-1/2 rounded-full border-l border-dashed border-[#CFCBC0] bg-paper sm:block"
          />

          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-metaInk">
            <span className="h-2 w-2 rounded-full bg-verified" aria-hidden />
            Audit Pipeline · PO #99 ↔ BoL ↔ Inv
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {TABS.map((tab, idx) => {
              const active = activeTab === tab.id;
              return (
                <div key={tab.id} className="flex items-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition ${
                      active
                        ? "border-ink bg-ink text-paper shadow-sm"
                        : "border-paperBorder bg-paper text-slateInk hover:border-verified hover:text-ink"
                    }`}
                  >
                    <span>L{tab.id}</span>
                    <span className="hidden sm:inline">· {tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active
                          ? "bg-emeraldSig/25 text-[#34D399]"
                          : tab.id === 3
                            ? "bg-[#FEF2F2] text-[#B91C1C]"
                            : "bg-white text-verified"
                      }`}
                    >
                      {tab.metric}
                    </span>
                  </button>
                  {idx < TABS.length - 1 && (
                    <ArrowRight size={12} className="hidden text-metaInk/70 sm:block" aria-hidden />
                  )}
                </div>
              );
            })}
          </div>

          <div className="font-mono text-[11px] font-semibold text-verified">
            4.6 ms p95 CPU
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1320px] overflow-hidden rounded-[28px] border border-hairline bg-obsidian text-fg shadow-[0_32px_90px_-24px_rgba(20,20,19,0.5)] sm:rounded-[36px]">
        {/* Framed industrial console header */}
        <div className="relative border-b border-hairline px-5 pb-6 pt-8 sm:px-10 sm:pt-10">
          <div
            aria-hidden
            className="bg-hairline-grid pointer-events-none absolute inset-0 opacity-45 [mask-image:linear-gradient(180deg,#000_0%,transparent_100%)]"
          />
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-emeraldSig">
                Chapter 03 · Interactive Engine Room
              </p>
              <h2 className="mt-2 font-serif text-3xl leading-tight text-fg sm:text-5xl">
                Now inspect the math under the hood.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-fg2 sm:text-base">
                Three live neuro-symbolic layers in one workbench—drag a slider, break the padlock, or test blind vision.
              </p>
            </div>

            {/* Right column: Red handwritten "demo here!!" sketch arrow + 3-Tab Workbench Bar */}
            <div className="flex w-full shrink-0 flex-col items-end lg:w-auto">
              {/* Hand-written red auditor sketch pointing straight at 03 · Blind Vision */}
              <div className="mb-1.5 mr-2 sm:mr-6">
                <HandSketchNote
                  text="demo here!!"
                  tone="dark"
                  arrow="curve-down"
                  underline
                  tilt="-rotate-6"
                  sizeClass="text-[22px] sm:text-[31px]"
                  onClick={() => onTabChange(3)}
                  ariaLabel="Open 03 Blind Vision live AI demo"
                />
              </div>

              <div
                role="tablist"
                aria-label="InvarLedger engine layers"
                className="grid w-full grid-cols-3 gap-1 rounded-2xl border border-hairline bg-surface p-1 sm:w-auto sm:gap-1.5 sm:p-1.5"
              >
                {TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onTabChange(tab.id)}
                      className={`relative z-10 flex flex-col items-center rounded-xl px-2 py-2 text-left transition-colors sm:items-start sm:px-4 sm:py-2.5 ${
                        active ? "text-obsidian" : "text-fg2 hover:text-fg"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="engine-tab-pill"
                          transition={{ type: "spring", stiffness: 380, damping: 32 }}
                          className="absolute inset-0 -z-10 rounded-xl bg-fg"
                        />
                      )}
                      <span className="flex items-center gap-1 whitespace-nowrap font-mono text-[10.5px] font-bold sm:gap-1.5 sm:text-[11px]">
                        <Icon size={12} className="shrink-0" aria-hidden />
                        <span className="sm:hidden">
                          {tab.code}·{tab.shortLabel}
                        </span>
                        <span className="hidden sm:inline">
                          {tab.code} · {tab.label}
                        </span>
                        {tab.id === 3 && !active && (
                          <span className="relative ml-0.5 flex h-2 w-2 shrink-0" aria-hidden>
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF5252] opacity-75" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FF5252]" />
                          </span>
                        )}
                      </span>
                      <span
                        className={`mt-0.5 hidden text-[11px] sm:block ${
                          active ? "text-obsidian/75" : "text-[#8B93A4]"
                        }`}
                      >
                        {tab.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Active Layer Workbench Body */}
        <div className="px-5 py-8 sm:px-10 sm:py-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 1 && <Layer1Lab />}
              {activeTab === 2 && <Layer2FlowLab />}
              {activeTab === 3 && <Layer3VisionLab />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
