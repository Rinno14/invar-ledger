"use client";

import { AnimatePresence, motion } from "framer-motion";
import { EyeOff, Lock, Scale } from "lucide-react";

import Layer1Lab from "@/components/Layer1Lab";
import Layer2FlowLab from "@/components/Layer2FlowLab";
import Layer3VisionLab from "@/components/Layer3VisionLab";

export type EngineTab = 1 | 2 | 3;

const TABS: { id: EngineTab; code: string; label: string; sub: string; icon: typeof Scale }[] = [
  { id: 1, code: "01", label: "Opaque SKUs", sub: "Price & weight physics", icon: Scale },
  { id: 2, code: "02", label: "Paid Ledger Lock", sub: "GAAP flow & IIS proof", icon: Lock },
  { id: 3, code: "03", label: "Blind Vision", sub: "Anti-sycophancy arbiter", icon: EyeOff },
];

export default function EngineRoom({
  activeTab,
  onTabChange,
}: {
  activeTab: EngineTab;
  onTabChange: (tab: EngineTab) => void;
}) {
  return (
    <section id="engine-room" className="scroll-mt-28 bg-paper px-3 py-8 sm:px-6 sm:py-12">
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

            {/* 3-Tab Segmented Workbench Bar */}
            <div
              role="tablist"
              aria-label="InvarLedger engine layers"
              className="grid shrink-0 grid-cols-3 gap-1.5 rounded-2xl border border-hairline bg-surface p-1.5"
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
                    className={`relative z-10 flex flex-col items-start rounded-xl px-3 py-2.5 text-left transition-colors sm:px-4 ${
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
                    <span className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
                      <Icon size={13} aria-hidden />
                      {tab.code} · {tab.label}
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
