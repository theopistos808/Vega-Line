"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GexResponse } from "../types";

function formatGex(v: number) {
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(0)}K`;
  return v.toFixed(0);
}

// GEX is often dominated by one or two round-number strikes with outsized
// open interest, which flattens every other bar under a linear axis.
// A signed sqrt transform compresses that spread while preserving sign
// and the zero crossing — plot/label in transformed space, tooltip shows
// the real value.
const signedSqrt = (v: number) => Math.sign(v) * Math.sqrt(Math.abs(v));
const inverseSignedSqrt = (v: number) => Math.sign(v) * v * v;

export default function GexChart({ data }: { data: GexResponse }) {
  const spot = data.spot;
  const windowSize = 20;
  const nearestIdx = data.strikes.reduce(
    (best, s, i) => (Math.abs(s - spot) < Math.abs(data.strikes[best] - spot) ? i : best),
    0
  );
  const lo = Math.max(0, nearestIdx - windowSize);
  const hi = Math.min(data.strikes.length, nearestIdx + windowSize);

  const chartData = data.strikes.slice(lo, hi).map((strike, i) => ({
    strike,
    callGex: signedSqrt(data.callGex[lo + i]),
    putGex: signedSqrt(data.putGex[lo + i]),
    callGexRaw: data.callGex[lo + i],
    putGexRaw: data.putGex[lo + i],
  }));

  return (
    <div className="w-full h-96">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
          <XAxis
            dataKey="strike"
            tick={{ fontSize: 11, fill: "#a1a1aa" }}
            tickFormatter={(v) => v.toFixed(0)}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#a1a1aa" }}
            tickFormatter={(v) => formatGex(inverseSignedSqrt(v))}
          />
          <Tooltip
            formatter={(_value, name, item) => [
              formatGex((item.payload as { callGexRaw: number; putGexRaw: number })[
                name === "callGex" ? "callGexRaw" : "putGexRaw"
              ]),
              name === "callGex" ? "Call GEX" : "Put GEX",
            ]}
            labelFormatter={(label) => `Strike ${label}`}
            contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", fontSize: 12 }}
          />
          <ReferenceLine x={spot} stroke="#38bdf8" strokeDasharray="4 4" label={{ value: "Spot", fill: "#38bdf8", fontSize: 11 }} />
          {data.flipStrike !== null && (
            <ReferenceLine
              x={data.flipStrike}
              stroke="#f97316"
              strokeWidth={2}
              label={{ value: "Flip", fill: "#f97316", fontSize: 11, position: "top" }}
            />
          )}
          <Bar dataKey="callGex" fill="#22c55e" name="Call GEX" isAnimationActive={false} />
          <Bar dataKey="putGex" fill="#ef4444" name="Put GEX" isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
