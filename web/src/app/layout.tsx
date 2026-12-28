import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: "InvarLedger | Neuro-Symbolic 3-Way Freight & Inventory Reconciliation",
  description:
    "Why AI fails at freight accounting, and how physics and math fix it. Physical-invariant SKU resolution, GAAP-immutable residual flow, and an anti-sycophancy blind-beam vision arbiter.",
  openGraph: {
    title: "InvarLedger",
    description: "You can rename a valve. You can't fake gravity.",
    type: "website",
  },
};

const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Inter:wght@400;500;600&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={FONTS_HREF} />
      </head>
      <body>{children}</body>
    </html>
  );
}

