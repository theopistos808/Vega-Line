"use client";

import { useEffect, useState } from "react";
import type { GexResponse } from "../../types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8000";

const signedSqrt = (v: number) => Math.sign(v) * Math.sqrt(Math.abs(v));

export default function GexPreviewCard() {
  const [data, setData] = useState<GexResponse | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/gex?ticker=QQQ`)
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

  const spot = data.spot;
  const windowSize = 14;
  const nearestIdx = data.strikes.reduce(
    (best, s, i) => (Math.abs(s - spot) < Math.abs(data.strikes[best] - spot) ? i : best),
    0
  );
  const lo = Math.max(0, nearestIdx - windowSize);
  const hi = Math.min(data.strikes.length, nearestIdx + windowSize);
  const bars = data.strikes.slice(lo, hi).map((strike, i) => ({
    strike,
    net: signedSqrt(data.netGex[lo + i]),
  }));
  const maxAbs = Math.max(...bars.map((b) => Math.abs(b.net)), 1);

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <div className="text-2xl font-semibold text-zinc-100">${spot.toFixed(2)}</div>
        <div className="flex items-center gap-1 text-[10px] text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          live
        </div>
      </div>
      <div className="mt-3 flex h-16 items-center gap-[2px]">
        {bars.map((b, i) => (
          <div key={i} className="flex flex-1 items-center justify-center" style={{ height: "100%" }}>
            <div
              className={`w-full rounded-sm ${b.net >= 0 ? "bg-emerald-500" : "bg-red-500"}`}
              style={{ height: `${Math.max(6, (Math.abs(b.net) / maxAbs) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-between text-xs text-zinc-500">
        <span>IV rank {data.ivRank.toFixed(0)}</span>
        <span>{data.flipStrike !== null ? `flip $${data.flipStrike.toFixed(0)}` : "flip not found"}</span>
      </div>
    </div>
  );
}
