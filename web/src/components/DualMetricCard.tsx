"use client";

import { ArrowDownRight, ArrowUpRight, Equal } from "lucide-react";
import { motion } from "framer-motion";

import type { MetricCardData } from "@/lib/metrics";

function fmt(v: number, unit: MetricCardData["unit"]): string {
  if (unit === "%") return `${v.toFixed(Number.isInteger(v) ? 1 : 2).replace(/(\.\d)0$/, "$1")}%`;
  if (unit === "ms") return `${v.toFixed(2)} ms`;
  return `${v}`;
}

export default function DualMetricCard({ m }: { m: MetricCardData }) {
  const diff = m.after - m.before;
  const badge =
    m.tone === "improved"
      ? { text: `${Math.abs(diff).toFixed(m.unit === "count" ? 0 : 1)}${m.unit === "%" ? " pts" : m.unit === "ms" ? " ms" : ""} better`, cls: "border-emeraldSig/40 bg-emeraldSig/10 text-[#34D399]", Icon: m.better === "higher" ? ArrowUpRight : ArrowDownRight }
      : m.tone === "parity"
        ? { text: "At parity", cls: "border-steelSig/40 bg-steelSig/10 text-[#60A5FA]", Icon: Equal }
        : { text: "Trade-off by design", cls: "border-amberSig/40 bg-amberSig/10 text-[#FBBF24]", Icon: diff > 0 ? ArrowUpRight : ArrowDownRight };

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.4 }}
      className="flex flex-col rounded-2xl border border-hairline bg-surface p-5"
    >
      <p className="font-mono text-[11px] font-semibold uppercase leading-snug tracking-wider text-fg2">{m.officialName}</p>
      <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono">
        <span className="text-xl font-medium text-[#8B93A4] line-through decoration-[#8B93A4]/60">{fmt(m.before, m.unit)}</span>
        <span aria-hidden className="text-xl text-fg2">→</span>
        <span className="text-4xl font-bold tracking-tight text-fg">{fmt(m.after, m.unit)}</span>
      </div>
      <p className="mt-1 text-[11px] text-[#8B93A4]">
        {m.beforeLabel} → {m.afterLabel}
      </p>
      <span className={`mt-3 inline-flex w-fit items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${badge.cls}`}>
        <badge.Icon size={13} aria-hidden /> {badge.text}
      </span>
      <p className="mt-4 text-sm leading-relaxed text-fg2">
        <span className="font-semibold text-fg">In plain English: </span>
        {m.decoder}
      </p>
      <p className="mt-3 border-t border-hairline pt-3 text-xs leading-relaxed text-[#8B93A4]">{m.takeaway}</p>
    </motion.article>
  );
}

