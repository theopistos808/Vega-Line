import ExplainButton from "./ExplainButton";
import JargonTerm from "./JargonTerm";

export default function IvRankGauge({
  ivRank,
  currentIv,
  isMocked,
  ticker = "QQQ",
}: {
  ivRank: number;
  currentIv: number;
  isMocked: boolean;
  ticker?: string;
}) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex items-baseline justify-between">
        <span className="text-xs uppercase tracking-wide text-zinc-500">
          <JargonTerm term="iv rank">IV Rank</JargonTerm>
        </span>
        {isMocked ? (
          <span
            className="text-[10px] text-amber-500"
            title="Couldn't fetch CBOE's VXN history this request, so no reading is shown rather than a guess."
          >
            unavailable
          </span>
        ) : (
          <span
            className="text-[10px] text-zinc-600"
            title="Ranked against CBOE's real VXN index (Nasdaq-100 implied vol) over the trailing 1 year."
          >
            vs VXN 1yr
          </span>
        )}
      </div>
      <div className="mt-2 text-3xl font-semibold text-zinc-100">{isMocked ? "N/A" : ivRank.toFixed(0)}</div>
      <div className="mt-2 h-2 w-full rounded-full bg-zinc-800">
        {!isMocked && (
          <div
            className="h-2 rounded-full bg-sky-500"
            style={{ width: `${Math.max(0, Math.min(100, ivRank))}%` }}
          />
        )}
      </div>
      <div className="mt-2 text-xs text-zinc-500">
        Current <JargonTerm term="iv">IV</JargonTerm>: {(currentIv * 100).toFixed(1)}%
      </div>
      <ExplainButton panel="iv_rank" ticker={ticker} />
    </div>
  );
}
