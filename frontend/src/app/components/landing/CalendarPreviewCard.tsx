"use client";

import { useEffect, useState } from "react";
import type { CalendarResponse } from "../../types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

function formatDate(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

export default function CalendarPreviewCard() {
  const [data, setData] = useState<CalendarResponse | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/calendar`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return <div className="text-xs text-zinc-600">Live preview unavailable right now.</div>;
  }
  if (!data) {
    return <div className="text-xs text-zinc-600">Loading live data…</div>;
  }

  const highImpact = data.events.filter((e) => e.impact === "High").slice(0, 4);
  const shown = highImpact.length > 0 ? highImpact : data.events.slice(0, 4);

  if (shown.length === 0) {
    return <div className="text-xs text-zinc-600">No events available from the feed right now.</div>;
  }

  return (
    <div className="flex flex-col gap-2">
      {shown.map((ev, i) => (
        <div key={i} className="flex items-center gap-2 text-xs">
          <span className="w-12 shrink-0 text-zinc-500">{formatDate(ev.date)}</span>
          <span
            className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] ${
              ev.impact === "High"
                ? "border-red-800 bg-red-950/40 text-red-300"
                : "border-amber-800 bg-amber-950/40 text-amber-300"
            }`}
          >
            {ev.impact ?? "event"}
          </span>
          <span className="truncate text-zinc-300">{ev.title}</span>
        </div>
      ))}
    </div>
  );
}
