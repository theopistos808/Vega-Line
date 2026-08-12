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
        {isMocked && (
          <span className="text-[10px] text-amber-500" title="Historical IV source not wired up yet. This is a synthetic placeholder band, not real 1yr history.">
            mocked band
          </span>
        )}
      </div>
      <div className="mt-2 text-3xl font-semibold text-zinc-100">{ivRank.toFixed(0)}</div>
      <div className="mt-2 h-2 w-full rounded-full bg-zinc-800">
        <div
          className="h-2 rounded-full bg-sky-500"
          style={{ width: `${Math.max(0, Math.min(100, ivRank))}%` }}
        />
      </div>
      <div className="mt-2 text-xs text-zinc-500">
        Current <JargonTerm term="iv">IV</JargonTerm>: {(currentIv * 100).toFixed(1)}%
      </div>
      <ExplainButton panel="iv_rank" ticker={ticker} />
    </div>
  );
}
