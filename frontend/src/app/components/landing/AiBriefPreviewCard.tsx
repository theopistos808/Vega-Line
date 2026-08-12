"use client";

import { useEffect, useState } from "react";
import type { CalendarEventItem } from "../../types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

const FALLBACK_EVENT: CalendarEventItem = {
  date: new Date().toISOString().slice(0, 10),
  title: "FOMC Rate Decision",
  source: "forexfactory",
  impact: "High",
  country: "USD",
  inVegaWindow: true,
};

type State = { status: "loading" } | { status: "error" } | { status: "done"; text: string };

export default function AiBriefPreviewCard() {
  const [event, setEvent] = useState<CalendarEventItem>(FALLBACK_EVENT);
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function run() {
      let chosenEvent = FALLBACK_EVENT;
      try {
        const calRes = await fetch(`${API_BASE}/api/calendar`);
        if (calRes.ok) {
          const calJson = await calRes.json();
          const events: CalendarEventItem[] = calJson.events ?? [];
          const highImpact = events.find((e) => e.impact === "High");
          if (highImpact) chosenEvent = highImpact;
        }
      } catch {
        // fall through to FALLBACK_EVENT
      }
      if (cancelled) return;
      setEvent(chosenEvent);

      try {
        const res = await fetch(`${API_BASE}/api/event-brief`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date: chosenEvent.date,
            title: chosenEvent.title,
            source: chosenEvent.source,
            impact: chosenEvent.impact,
            country: chosenEvent.country,
            inVegaWindow: chosenEvent.inVegaWindow,
          }),
        });
        if (!res.ok) throw new Error();
        const json = await res.json();
        if (!cancelled) setState({ status: "done", text: json.brief });
      } catch {
        if (!cancelled) setState({ status: "error" });
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <div className="mb-2 flex items-center gap-2 text-xs">
        <span className="rounded-full border border-red-800 bg-red-950/40 px-1.5 py-0.5 text-[9px] text-red-300">
          {event.impact ?? "event"}
        </span>
        <span className="text-zinc-300">{event.title}</span>
        {state.status === "done" && (
          <span className="ml-auto flex items-center gap-1 text-[10px] text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            live
          </span>
        )}
      </div>
      {state.status === "loading" && <div className="text-xs text-zinc-600">Generating a live brief…</div>}
      {state.status === "error" && (
        <div className="text-xs text-zinc-600">Live preview unavailable right now.</div>
      )}
      {state.status === "done" && <p className="text-xs leading-relaxed text-zinc-400">{state.text}</p>}
    </div>
  );
}
