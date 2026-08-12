"use client";

import { useState } from "react";
import { lookupTerm } from "../glossary";
import { useTraderMode } from "../TraderModeContext";

export default function JargonTerm({ term, children }: { term: string; children: React.ReactNode }) {
  const { mode } = useTraderMode();
  const [open, setOpen] = useState(false);
  const definition = lookupTerm(term);

  if (mode === "trader" || !definition) {
    return <>{children}</>;
  }

  return (
    <span
      className="relative cursor-help border-b border-dotted border-zinc-500"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      tabIndex={0}
    >
      {children}
      {open && (
        <span className="absolute bottom-full left-1/2 z-20 mb-2 w-56 -translate-x-1/2 rounded-md border border-zinc-700 bg-zinc-800 p-2 text-xs font-normal leading-snug text-zinc-200 shadow-lg">
          {definition}
        </span>
      )}
    </span>
  );
}
