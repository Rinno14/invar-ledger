"use client";

import { motion } from "framer-motion";

export type SketchArrow = "curve-down" | "down-right" | "down-left" | "left" | "none";

interface HandSketchNoteProps {
  text: string;
  tone?: "dark" | "light";
  arrow?: SketchArrow;
  underline?: boolean;
  tilt?: string;
  sizeClass?: string;
  className?: string;
  onClick?: () => void;
  ariaLabel?: string;
}

function SketchArrowSvg({
  variant,
  color,
}: {
  variant: Exclude<SketchArrow, "none">;
  color: string;
}) {
  if (variant === "curve-down") {
    return (
      <svg
        width="54"
        height="34"
        viewBox="0 0 54 34"
        fill="none"
        aria-hidden
        className="overflow-visible"
      >
        {/* Main felt-pen curved stem */}
        <motion.path
          d="M 8 4 C 24 2, 36 10, 39 27"
          stroke={color}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
        {/* Secondary light ink-pressure sketch pass */}
        <path
          d="M 9.2 5.1 C 24.8 3.2, 36.8 11.1, 39.6 26.8"
          stroke={color}
          strokeOpacity="0.42"
          strokeWidth="1.05"
          strokeLinecap="round"
        />
        {/* Asymmetric hand-flicked two-stroke arrowhead */}
        <motion.path
          d="M 31.5 21.5 L 39.2 28.2 L 45.8 19.6"
          stroke={color}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.35, delay: 0.45, ease: "easeOut" }}
        />
      </svg>
    );
  }

  if (variant === "down-left") {
    return (
      <svg
        width="44"
        height="26"
        viewBox="0 0 44 26"
        fill="none"
        aria-hidden
        className="overflow-visible"
      >
        <motion.path
          d="M 39 4 C 28 6, 17 11, 8 21"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
        />
        <path
          d="M 38.2 5.2 C 27.6 7.3, 16.5 12.1, 8.8 21.6"
          stroke={color}
          strokeOpacity="0.4"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <motion.path
          d="M 9.5 13.5 L 7.4 21.8 L 16.2 20.6"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.3, delay: 0.4, ease: "easeOut" }}
        />
      </svg>
    );
  }

  if (variant === "down-right") {
    return (
      <svg
        width="44"
        height="26"
        viewBox="0 0 44 26"
        fill="none"
        aria-hidden
        className="overflow-visible"
      >
        <motion.path
          d="M 5 4 C 17 5, 28 10, 36 21"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.55, ease: "easeOut" }}
        />
        <path
          d="M 5.8 5.2 C 17.5 6.3, 28.4 11.2, 35.4 21.5"
          stroke={color}
          strokeOpacity="0.4"
          strokeWidth="1"
          strokeLinecap="round"
        />
        <motion.path
          d="M 27.5 20.2 L 36.6 21.8 L 35.4 13.2"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.3, delay: 0.4, ease: "easeOut" }}
        />
      </svg>
    );
  }

  // "left"
  return (
    <svg
      width="34"
      height="16"
      viewBox="0 0 34 16"
      fill="none"
      aria-hidden
      className="overflow-visible"
    >
      <motion.path
        d="M 31 8 C 22 6.5, 13 7, 4 8.5"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
      />
      <motion.path
        d="M 10.5 3.8 L 3.4 8.6 L 10.8 12.6"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.25, delay: 0.35, ease: "easeOut" }}
      />
    </svg>
  );
}

export default function HandSketchNote({
  text,
  tone = "dark",
  arrow = "curve-down",
  underline = false,
  tilt = "-rotate-6",
  sizeClass = "text-2xl sm:text-[28px]",
  className = "",
  onClick,
  ariaLabel,
}: HandSketchNoteProps) {
  const color = tone === "dark" ? "#FF5252" : "#C81E1E";
  const textTone =
    tone === "dark"
      ? "text-[#FF5252] drop-shadow-[0_2px_10px_rgba(255,82,82,0.28)]"
      : "text-[#C81E1E]";

  const content = (
    <motion.span
      animate={{ y: [0, -2.5, 0] }}
      transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
      className={`inline-flex items-end gap-1 select-none ${className}`}
    >
      {arrow === "left" && (
        <span className="mb-1 shrink-0">
          <SketchArrowSvg variant="left" color={color} />
        </span>
      )}
      <span className={`relative inline-flex flex-col items-center ${tilt}`}>
        <span className={`font-hand font-bold leading-none tracking-wide ${sizeClass} ${textTone}`}>
          {text}
        </span>
        {underline && (
          <svg
            width="108"
            height="10"
            viewBox="0 0 108 10"
            fill="none"
            aria-hidden
            className="-mt-0.5 w-full max-w-[120px] overflow-visible"
          >
            <path
              d="M 3 6.5 C 28 3.2, 74 2.4, 105 5.4"
              stroke={color}
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d="M 10 8.8 C 36 6.8, 70 6.4, 98 7.6"
              stroke={color}
              strokeOpacity="0.45"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        )}
      </span>
      {arrow !== "none" && arrow !== "left" && (
        <span className="shrink-0 translate-y-2">
          <SketchArrowSvg variant={arrow} color={color} />
        </span>
      )}
    </motion.span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel ?? text}
        className="group inline-flex cursor-pointer items-center rounded-lg p-1 text-left transition-transform hover:scale-105 focus-visible:outline-none"
      >
        {content}
      </button>
    );
  }

  return content;
}
