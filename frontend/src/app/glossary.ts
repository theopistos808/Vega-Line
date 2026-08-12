export const GLOSSARY: Record<string, string> = {
  spot: "the current price of a financial asset.",
  vega: "how much an option's price changes for a 1-point move in implied volatility.  vega exposure is what makes a position sensitive to IV swings around events.",
  "implied volatility": "how much the market expects price to move in the future.",
  gamma: "delta rate of change.  how fast directional risk (delta) accelerates into profit (+Γ) or loss (-Γ).",
  gex: "a metric that predicts how much market makers must buy/sell to keep their risk at zero.  +gex reading=stable vol & -gex reading=amplified vol.",
  "gamma flip": "spot price where cumulative gex crosses zero to either +gex (stable vol) or -gex (amplified vol).",
  "iv rank": "read on whether options are \"cheap\" (<30%) or \"rich\" (>50%) versus their own history,  typically 1 yr.",
  iv: "implied volatility:  expected move up/down,  derived from current option prices rather than realized/historical price moves.",
  skew: "the difference in IV between puts and calls at equal distance from the spot price.  positive skew means puts are richer than calls,  showing higher demand for downside protection.",
  delta: "how much an option's price changes for a $1 move in the underlying.  commonly used as a estimate for the option's probability of expiring in-the-money.",
  "open interest": "open interest:  total outstanding option contracts at a given strike that haven't been closed or exercised,  exposing areas of liquidity.",
  "vega window": "tool that isolates how price reacts to shifts in IV across isolated time frames.",
  straddle: "buying a call and a put at the same strike and expiration.  its price is the market's own estimate of how far the underlying will move by that expiration.",
  "implied move": "the price move a straddle implies, straddle price divided by spot price, expressed as a percent.",
};

export function lookupTerm(term: string): string | undefined {
  return GLOSSARY[term.toLowerCase()];
}
