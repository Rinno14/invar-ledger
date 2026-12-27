"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";

const TICKER = [
  "|ln(P_b / (k · P_a))| < 0.095",
  "w_net = k · unit_kg",
  "cost(escape) = 1 − τ",
  "capacity(PAID) → frozen",
  "read_roi_blind(doc_id, roi_box)",
];

export default function ThemeBridge() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const gridOpacity = useTransform(scrollYProgress, [0.15, 0.6], [0, 1]);
  const cardY = useTransform(scrollYProgress, [0, 1], [60, -60]);

  return (
    <section
      id="bridge"
      ref={ref}
      aria-label="Chapter break: under the hood"
      className="relative h-[130vh] min-h-[760px]"
      style={{ background: "linear-gradient(180deg, #F7F6F2 0%, #D9D7D0 22%, #8C8F96 44%, #3A3E48 64%, #15171C 84%, #0B0C0E 100%)" }}
    >
      <motion.div style={{ opacity: gridOpacity }} className="bg-hairline-grid absolute inset-0 [mask-image:linear-gradient(180deg,transparent_0%,#000_55%)]" aria-hidden />
      <div className="sticky top-0 grid h-screen min-h-[640px] place-items-center px-6">
        <motion.div
          style={{ y: cardY }}
          className="max-w-2xl rounded-2xl border border-hairline bg-surface p-8 text-center shadow-2xl sm:p-12"
        >
          <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-emeraldSig">Chapter 02 · Telemetry</p>
          <h2 className="mt-4 font-serif text-4xl leading-tight text-fg sm:text-5xl">Now inspect the math under the hood.</h2>
          <p className="mt-5 text-base leading-relaxed text-fg2">
            Everything below is interactive and backed by the real Python engine. Drag a slider and watch a decision flip.
          </p>
          <ul className="mt-7 flex flex-wrap justify-center gap-2" aria-label="Equations used below">
            {TICKER.map((t) => (
              <li key={t} className="rounded-full border border-hairline bg-elevated px-3 py-1 font-mono text-xs text-fg">
                {t}
              </li>
            ))}
          </ul>
          <a
            href="#layer1"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-fg px-5 py-2.5 text-sm font-bold text-obsidian transition hover:bg-white"
          >
            Enter the lab ↓
          </a>
        </motion.div>
      </div>
    </section>
  );
}

