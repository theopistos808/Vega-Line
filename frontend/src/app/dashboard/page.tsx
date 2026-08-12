"use client";

import { useEffect, useState } from "react";
import CpiImpliedMoveCard from "../components/CpiImpliedMoveCard";
import EventVegaCalendar from "../components/EventVegaCalendar";
import ExplainButton from "../components/ExplainButton";
import GexChart from "../components/GexChart";
import IvRankGauge from "../components/IvRankGauge";
import JargonTerm from "../components/JargonTerm";
import SkewReadout from "../components/SkewReadout";
import { useTraderMode } from "../TraderModeContext";
import type { CalendarResponse, GexResponse } from "../types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";
const REFRESH_MS = 60_000;

// Futures/commodity shorthand traders actually type, mapped to the
// optionable ETF proxy the data sources can serve (same pattern as the
// existing NQ -> QQQ proxy). Anything not in this map is passed through
// as-is, so any optionable symbol (SPY, AAPL, GLD, whatever) just works.
const TICKER_ALIASES: Record<string, string> = {
  NQ: "QQQ",
  ES: "SPY",
  GC: "GLD",
  GOLD: "GLD",
  CL: "USO",
  CRUDE: "USO",
  SI: "SLV",
  SILVER: "SLV",
};

function resolveTicker(input: string): string {
  const normalized = input.trim().toUpperCase();
  return TICKER_ALIASES[normalized] ?? normalized;
}

export default function DashboardPage() {
  const { mode, toggle } = useTraderMode();
  const [tickerInput, setTickerInput] = useState("NQ");
  const [ticker, setTicker] = useState("QQQ");
  const [queryLabel, setQueryLabel] = useState("NQ");
  const [data, setData] = useState<GexResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/api/gex?ticker=${encodeURIComponent(ticker)}`);
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.detail || `Request failed: ${res.status}`);
        }
        const json: GexResponse = await res.json();
        if (!cancelled) {
          setData(json);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load data");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [ticker]);

  function handleTickerSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = tickerInput.trim().toUpperCase();
    const resolved = resolveTicker(tickerInput);
    if (!resolved) return;
    setData(null);
    setError(null);
    setQueryLabel(raw);
    setTicker(resolved);
  }

  const [calendarData, setCalendarData] = useState<CalendarResponse | null>(null);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const expiration = data?.expiration ?? null;

  useEffect(() => {
    if (!expiration) return;
    let cancelled = false;

    async function loadCalendar() {
      try {
        const res = await fetch(`${API_BASE}/api/calendar?expiration=${expiration}`);
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        const json: CalendarResponse = await res.json();
        if (!cancelled) {
          setCalendarData(json);
          setCalendarError(null);
        }
      } catch (e) {
        if (!cancelled) setCalendarError(e instanceof Error ? e.message : "Failed to load calendar");
      }
    }

    loadCalendar();
    return () => {
      cancelled = true;
    };
  }, [expiration]);

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <main className="mx-auto max-w-5xl px-6 py-10">
        <header className="mb-8 flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <a href="/" className="text-xl font-semibold tracking-tight hover:text-sky-400">
              Vega Line
            </a>
            <p className="text-sm text-zinc-500">
              Positioning Snapshot, {ticker}
              {ticker !== queryLabel ? ` (${queryLabel} proxy)` : ""}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <form onSubmit={handleTickerSubmit} className="flex items-center gap-1.5">
              <input
                value={tickerInput}
                onChange={(e) => setTickerInput(e.target.value)}
                placeholder="Ticker, e.g. NQ, SPY, AAPL"
                spellCheck={false}
                className="w-40 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs uppercase text-zinc-200 placeholder:normal-case placeholder:text-zinc-600 focus:border-sky-600 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-300 transition-colors hover:border-sky-700"
              >
                Load
              </button>
            </form>
            <button
              onClick={toggle}
              className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-300 transition-colors hover:border-sky-700"
              title="Toggle jargon tooltips and AI explain-this panels"
            >
              {mode === "beginner" ? "Beginner mode" : "Trader mode"}
            </button>
          </div>
        </header>

        {loading && <div className="text-zinc-500">Loading positioning data…</div>}

        {error && (
          <div className="rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">
            Failed to load data from the backend: {error}
            <div className="mt-1 text-red-400/70">
              Is the FastAPI server running at {API_BASE}?
            </div>
          </div>
        )}

        {data && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-900 p-4">
              <div>
                <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-zinc-500">
                  {data.ticker} <JargonTerm term="spot">Spot</JargonTerm>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] normal-case tracking-normal ${
                      data.dataSource === "tradier"
                        ? "border-emerald-800 bg-emerald-950/40 text-emerald-300"
                        : "border-zinc-700 bg-zinc-800 text-zinc-400"
                    }`}
                    title={
                      data.dataSource === "tradier"
                        ? "Real Greeks from the Tradier sandbox API"
                        : "yfinance chain with Greeks approximated via Black-Scholes"
                    }
                  >
                    {data.dataSource === "tradier" ? "Tradier · real greeks" : "yfinance · approx. greeks"}
                  </span>
                </div>
                <div className="text-4xl font-semibold">${data.spot.toFixed(2)}</div>
              </div>
              <div className="text-right text-xs text-zinc-500">
                <div>Expiration: {data.expiration} ({data.daysToExpiry}d)</div>
                <div>
                  <JargonTerm term="gamma flip">Flip strike</JargonTerm>:{" "}
                  {data.flipStrike !== null ? (
                    <span className="text-orange-400">${data.flipStrike.toFixed(2)}</span>
                  ) : (
                    "not found in range"
                  )}
                </div>
                <div>
                  Net <JargonTerm term="gex">GEX</JargonTerm>: {(data.totalGex / 1e6).toFixed(1)}M
                </div>
              </div>
            </div>

            {data.warnings.length > 0 && (
              <div className="rounded-lg border border-amber-900 bg-amber-950/30 p-3 text-xs text-amber-300">
                {data.warnings.map((w, i) => (
                  <div key={i}>⚠ {w}</div>
                ))}
              </div>
            )}

            <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
              <div className="mb-2 text-xs uppercase tracking-wide text-zinc-500">
                <JargonTerm term="gex">Gamma Exposure</JargonTerm> by Strike
              </div>
              <GexChart data={data} />
              <p className="mt-2 text-xs text-zinc-600">
                Approximation using standard retail methodology (OI × gamma × 100 × spot). Directional, not exact.
                Y-axis uses a signed-sqrt scale so outsized round-strike OI doesn&apos;t flatten the rest of the chart. Hover a bar for the real value.
                <span className="text-amber-500"> Amber</span> bars are the strikes with the most concentrated gamma, the levels most likely to matter for dealer hedging flows.
              </p>
              <ExplainButton panel="gex" ticker={data.ticker} />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <IvRankGauge
                ivRank={data.ivRank}
                currentIv={data.currentIv}
                isMocked={data.ivRankIsMocked}
                ticker={data.ticker}
              />
              <SkewReadout skew={data.skew25d} ticker={data.ticker} />
            </div>

            <CpiImpliedMoveCard ticker={data.ticker} />

            {calendarError && (
              <div className="rounded-lg border border-red-900 bg-red-950/40 p-4 text-sm text-red-300">
                Failed to load calendar: {calendarError}
              </div>
            )}
            {calendarData && <EventVegaCalendar data={calendarData} ticker={data.ticker} />}
          </div>
        )}
      </main>
    </div>
  );
}
