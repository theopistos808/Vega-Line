"use client";

import { useState } from "react";
import type { CalendarEventItem, CalendarResponse } from "../types";
import JargonTerm from "./JargonTerm";
import LiveEventVideo, { matchLiveChannel } from "./LiveEventVideo";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

function formatDate(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

function LightningIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M13 2 3 14h7l-1 8 11-14h-8l1-6z" />
    </svg>
  );
}

function ImpactBadge({ impact, source }: { impact: string | null; source: string }) {
  if (source === "gdelt") {
    return (
      <span className="rounded-full border border-purple-800 bg-purple-950/40 px-2 py-0.5 text-[10px] text-purple-300">
        GDELT spike
      </span>
    );
  }
  const color =
    impact === "High"
      ? "border-red-800 bg-red-950/40 text-red-300"
      : "border-amber-800 bg-amber-950/40 text-amber-300";
  return <span className={`rounded-full border px-2 py-0.5 text-[10px] ${color}`}>{impact}</span>;
}

type BriefState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; text: string }
  | { status: "hidden"; text: string };

function EventBrief({ event, ticker }: { event: CalendarEventItem; ticker: string }) {
  const [state, setState] = useState<BriefState>({ status: "idle" });

  async function generate() {
    setState({ status: "loading" });
    try {
      const res = await fetch(`${API_BASE}/api/event-brief`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: event.date,
          title: event.title,
          source: event.source,
          impact: event.impact,
          country: event.country,
          inVegaWindow: event.inVegaWindow,
          ticker,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || `Request failed: ${res.status}`);
      }
      const json = await res.json();
      setState({ status: "done", text: json.brief });
    } catch (e) {
      setState({ status: "error", message: e instanceof Error ? e.message : "Failed to generate brief" });
    }
  }

  if (state.status === "idle") {
    return (
      <button
        onClick={generate}
        title="Generate AI brief"
        aria-label="Generate AI brief"
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-600 text-zinc-400 transition-colors hover:border-sky-500 hover:text-sky-300"
      >
        <LightningIcon />
      </button>
    );
  }
  if (state.status === "loading") {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-sky-700 text-[10px] text-sky-400" title="Generating…">
        …
      </span>
    );
  }
  if (state.status === "error") {
    return (
      <div className="w-full max-w-md rounded border border-red-900 bg-red-950/30 px-2 py-1 text-[11px] text-red-300">
        {state.message}
      </div>
    );
  }
  if (state.status === "hidden") {
    return (
      <button
        onClick={() => setState({ status: "done", text: state.text })}
        title="Show AI brief"
        aria-label="Show AI brief"
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-600 text-zinc-400 transition-colors hover:border-sky-500 hover:text-sky-300"
      >
        <LightningIcon />
      </button>
    );
  }
  return (
    <div className="w-full max-w-xl rounded border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs leading-relaxed text-zinc-300">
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
  );
}

export default function EventVegaCalendar({ data, ticker = "QQQ" }: { data: CalendarResponse; ticker?: string }) {
  const grouped = data.events.reduce<Record<string, typeof data.events>>((acc, ev) => {
    (acc[ev.date] ??= []).push(ev);
    return acc;
  }, {});
  const dates = Object.keys(grouped).sort();

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-xs uppercase tracking-wide text-zinc-500">Event-Vega Calendar</span>
        <span className="text-xs text-zinc-500">
          {data.today} → {data.windowEnd}
          {data.vegaWindowEnd && (
            <>
              {" "}· <JargonTerm term="vega window">vega window</JargonTerm> ends{" "}
              <span className="text-sky-400">{data.vegaWindowEnd}</span>
            </>
          )}
        </span>
      </div>

      {data.warnings.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-900 bg-amber-950/30 p-3 text-xs text-amber-300">
          {data.warnings.map((w, i) => (
            <div key={i}>⚠ {w}</div>
          ))}
        </div>
      )}

      {dates.length === 0 && (
        <div className="mt-4 text-sm text-zinc-500">No events found in the next 30 days from the available feeds.</div>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {dates.map((date) => (
          <div
            key={date}
            className={`flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-start sm:gap-4 ${
              grouped[date].some((e) => e.inVegaWindow)
                ? "border-sky-900 bg-sky-950/20"
                : "border-zinc-800 bg-zinc-950/40"
            }`}
          >
            <div className="w-32 shrink-0 text-xs font-medium text-zinc-400">{formatDate(date)}</div>
            <div className="flex flex-1 flex-col gap-2">
              {grouped[date].map((ev, i) => {
                const liveChannel = matchLiveChannel(ev);
                return (
                  <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
                    <ImpactBadge impact={ev.impact} source={ev.source} />
                    {ev.country && <span className="text-xs text-zinc-500">{ev.country}</span>}
                    <span className="text-zinc-200">{ev.title}</span>
                    <EventBrief event={ev} ticker={ticker} />
                    {liveChannel && <LiveEventVideo channel={liveChannel} />}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
