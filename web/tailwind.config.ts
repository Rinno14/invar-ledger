import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Phase A — Editorial Swiss (light)
        paper: "#F7F6F2",
        card: "#FFFFFF",
        paperBorder: "#E5E3DC",
        ink: "#141413",
        slateInk: "#4A4945",
        metaInk: "#57554F",
        verified: "#0F766E",
        failure: "#B91C1C",
        review: "#B45309",
        // Phase C — Industrial Precision (dark)
        obsidian: "#0B0C0E",
        surface: "#13151A",
        elevated: "#181B22",
        hairline: "#242833",
        fg: "#F3F4F6",
        fg2: "#A1A7B5",
        emeraldSig: "#10B981",
        amberSig: "#F59E0B",
        crimsonSig: "#EF4444",
        steelSig: "#3B82F6",
      },
      fontFamily: {
        serif: ["var(--font-serif)"],
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
        hand: ["var(--font-hand)"],
      },
      boxShadow: {
        paper: "0 1px 0 rgba(20,20,19,0.04), 0 8px 24px -12px rgba(20,20,19,0.18)",
      },
    },
  },
  plugins: [],
};

export default config;
