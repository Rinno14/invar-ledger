"use client";

import { ArrowDownRight, ArrowUpRight, Cpu, Equal, ShieldAlert } from "lucide-react";
import { motion } from "framer-motion";

import type { MetricCardData } from "@/lib/metrics";

function fmt(v: number, unit: MetricCardData["unit"]): string {
  if (unit === "%") return `${v.toFixed(Number.isInteger(v) ? 1 : 2).replace(/(\.\d)0$/, "$1")}%`;
  if (unit === "ms") return `${v.toFixed(2)} ms`;
  return `${v}`;
}

export default function DualMetricCard({ m }: { m: MetricCardData }) {
  const diff = m.after - m.before;
  const badge = (() => {
    if (m.tone === "safety_tradeoff") {
      return {
        text: m.customBadge ?? "Intentional safety trade-off",
        cls: "border-[#D97706]/40 bg-[#FEF3C7] text-[#92400E]",
        Icon: ShieldAlert,
      };
    }
    if (m.tone === "neutral_cpu") {
      return {
        text: m.customBadge ?? "Sub-5ms deterministic CPU",
        cls: "border-paperBorder bg-paper text-slateInk",
        Icon: Cpu,
      };
    }
    if (m.tone === "parity") {
      return {
        text: "At parity",
        cls: "border-[#2563EB]/30 bg-[#EFF6FF] text-[#1E40AF]",
        Icon: Equal,
      };
    }
    return {
      text: `${Math.abs(diff).toFixed(m.unit === "count" ? 0 : 1)}${m.unit === "%" ? " pts" : m.unit === "ms" ? " ms" : ""} better`,
      cls: "border-[#0F766E]/30 bg-[#ECFDF5] text-[#065F46]",
      Icon: m.better === "higher" ? ArrowUpRight : ArrowDownRight,
    };
  })();

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ duration: 0.35 }}
      className="flex flex-col rounded-2xl border border-paperBorder bg-white p-5 shadow-paper"
    >
      <p className="font-mono text-[11px] font-semibold uppercase leading-snug tracking-wider text-metaInk">
        {m.officialName}
      </p>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 font-mono">
        <span className="text-lg font-medium text-metaInk line-through decoration-metaInk/60">
          {fmt(m.before, m.unit)}
        </span>
        <span aria-hidden className="text-lg text-metaInk">
          →
        </span>
        <span className="text-3xl font-bold tracking-tight text-ink">{fmt(m.after, m.unit)}</span>
      </div>
      <p className="mt-1 text-[11px] text-metaInk">
        {m.beforeLabel} → {m.afterLabel}
      </p>
      <span
        className={`mt-3 inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${badge.cls}`}
      >
        <badge.Icon size={13} aria-hidden /> {badge.text}
      </span>
      <p className="mt-3.5 text-sm leading-relaxed text-slateInk">{m.decoder}</p>
      <p className="mt-3 border-t border-paperBorder pt-3 text-xs leading-relaxed text-metaInk">{m.takeaway}</p>
    </motion.article>
  );
}
