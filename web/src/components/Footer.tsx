import { Github, Linkedin } from "lucide-react";

import { GITHUB_URL, LINKEDIN_URL } from "@/lib/links";

export default function Footer() {
  return (
    <footer className="bg-paper-grain border-t border-paperBorder px-6 py-12 text-ink">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
            InvarLedger · MIT License
          </p>
          <p className="mt-1.5 text-sm text-slateInk">
            Neural models propose. Physics, flow conservation, and Python decide.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-ink">Built by Rahul Yalavarthi</span>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-paperBorder bg-white px-3.5 py-1.5 text-xs font-semibold text-ink shadow-sm transition hover:border-ink"
          >
            <Github size={14} aria-hidden /> GitHub
          </a>
          <a
            href={LINKEDIN_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-paperBorder bg-white px-3.5 py-1.5 text-xs font-semibold text-ink shadow-sm transition hover:border-verified hover:text-verified"
          >
            <Linkedin size={14} aria-hidden /> LinkedIn
          </a>
        </div>
      </div>
    </footer>
  );
}
