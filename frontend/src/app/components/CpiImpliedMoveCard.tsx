"use client";

import { useEffect, useState } from "react";
import type { CpiMoveResponse } from "../types";
import JargonTerm from "./JargonTerm";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

function formatDate(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export default function CpiImpliedMoveCard({ ticker }: { ticker: string }) {
  const [data, setData] = useState<CpiMoveResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`${API_BASE}/api/cpi-move?ticker=${encodeURIComponent(ticker)}`);
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        const json: CpiMoveResponse = await res.json();
        if (!cancelled) {
          setData(json);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load CPI move data");
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [ticker]);

  if (error) {
    return (
      <div className="rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">
        Failed to load CPI implied move: {error}
      </div>
    );
  }
  if (!data) {
    return <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-500">Loading CPI move data…</div>;
  }

  const avgAbsHistorical =
    data.historicalMoves.length > 0
      ? data.historicalMoves.reduce((sum, m) => sum + Math.abs(m.movePct), 0) / data.historicalMoves.length
      : null;

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <div className="mb-1 text-xs uppercase tracking-wide text-zinc-500">
        CPI <JargonTerm term="implied move">Implied Move</JargonTerm>
      </div>

      {data.warnings.length > 0 && (
        <div className="mt-2 rounded-lg border border-amber-900 bg-amber-950/30 p-3 text-xs text-amber-300">
          {data.warnings.map((w, i) => (
            <div key={i}>⚠ {w}</div>
          ))}
        </div>
      )}

      {data.impliedMove ? (
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-3xl font-semibold text-zinc-100">
              ±<JargonTerm term="implied move">{data.impliedMove.impliedMovePct.toFixed(2)}%</JargonTerm>
            </div>
            <div className="mt-1 text-xs text-zinc-500">
              Implied by the closest ATM <JargonTerm term="straddle">straddle</JargonTerm> (${data.impliedMove.straddlePrice.toFixed(2)})
              at the {formatDate(data.impliedMove.expiration)} expiration, into {data.impliedMove.referenceMonth} CPI
              on {formatDate(data.impliedMove.nextCpiDate)}.
            </div>
          </div>
          {avgAbsHistorical !== null && (
            <div className="text-right">
              <div className="text-lg font-semibold text-zinc-300">{avgAbsHistorical.toFixed(2)}%</div>
              <div className="text-xs text-zinc-500">avg |move| last {data.historicalMoves.length} prints</div>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 text-sm text-zinc-500">Implied move unavailable right now.</div>
      )}

      {data.historicalMoves.length > 0 && (
        <div className="mt-4 border-t border-zinc-800 pt-3">
          <div className="mb-2 text-[10px] uppercase tracking-wide text-zinc-600">
            Actual {data.ticker} move on release day, last {data.historicalMoves.length} CPI prints
          </div>
          <div className="flex flex-col gap-1">
            {data.historicalMoves
              .slice()
              .reverse()
              .map((m) => (
                <div key={m.date} className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500">
                    {formatDate(m.date)} <span className="text-zinc-600">({m.referenceMonth})</span>
                  </span>
                  <span className={m.movePct >= 0 ? "text-emerald-400" : "text-red-400"}>
                    {m.movePct >= 0 ? "+" : ""}
                    {m.movePct.toFixed(2)}%
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      <p className="mt-3 border-t border-zinc-800 pt-2 text-[10px] leading-relaxed text-zinc-600">
        Implied move is derived live from the option chain. Historical moves are real close-to-close price action
        from yfinance on each actual BLS CPI release date. Neither is a prediction.
      </p>
    </div>
  );
}
