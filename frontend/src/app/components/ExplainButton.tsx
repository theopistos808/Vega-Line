"use client";

import { useState } from "react";
import { useTraderMode } from "../TraderModeContext";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; text: string }
  | { status: "hidden"; text: string };

export default function ExplainButton({ panel, ticker = "QQQ" }: { panel: string; ticker?: string }) {
  const { mode } = useTraderMode();
  const [state, setState] = useState<State>({ status: "idle" });

  if (mode === "trader") return null;

  async function explain() {
    setState({ status: "loading" });
    try {
      const res = await fetch(`${API_BASE}/api/explain-panel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ panel, ticker }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || `Request failed: ${res.status}`);
      }
      const json = await res.json();
      setState({ status: "done", text: json.explanation });
    } catch (e) {
      setState({ status: "error", message: e instanceof Error ? e.message : "Failed to generate explanation" });
    }
  }

  return (
    <div className="mt-2">
      {state.status === "idle" && (
        <button
          onClick={explain}
          className="rounded border border-zinc-700 px-2 py-0.5 text-[11px] text-zinc-400 transition-colors hover:border-sky-700 hover:text-sky-300"
        >
          Explain this
        </button>
      )}
      {state.status === "loading" && <div className="text-[11px] text-zinc-500">Explaining…</div>}
      {state.status === "error" && (
        <div className="rounded border border-red-900 bg-red-950/30 px-2 py-1 text-[11px] text-red-300">
          {state.message}
        </div>
      )}
      {state.status === "hidden" && (
        <button
          onClick={() => setState({ status: "done", text: state.text })}
          className="rounded border border-zinc-700 px-2 py-0.5 text-[11px] text-zinc-400 transition-colors hover:border-sky-700 hover:text-sky-300"
        >
          Show explanation
        </button>
      )}
      {state.status === "done" && (
        <div className="rounded border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs leading-relaxed text-zinc-300">
          <div className="flex items-start justify-between gap-3">
            <span>{state.text}</span>
            <button
              onClick={() => setState({ status: "hidden", text: state.text })}
              className="shrink-0 text-[10px] text-zinc-500 underline hover:text-zinc-300"
            >
              hide
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
