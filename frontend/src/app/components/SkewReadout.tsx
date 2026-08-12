import ExplainButton from "./ExplainButton";
import JargonTerm from "./JargonTerm";

export default function SkewReadout({ skew, ticker = "QQQ" }: { skew: number | null; ticker?: string }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <div className="text-xs uppercase tracking-wide text-zinc-500">
        25-Delta <JargonTerm term="skew">Skew</JargonTerm>
      </div>
      <div className="mt-2 text-3xl font-semibold text-zinc-100">
        {skew === null ? "N/A" : `${(skew * 100).toFixed(2)}%`}
      </div>
      <div className="mt-2 text-xs text-zinc-500">
        Put <JargonTerm term="iv">IV</JargonTerm> − Call <JargonTerm term="iv">IV</JargonTerm> (25<JargonTerm term="delta">Δ</JargonTerm>). Positive = puts richer.
      </div>
      <ExplainButton panel="skew" ticker={ticker} />
    </div>
  );
}
