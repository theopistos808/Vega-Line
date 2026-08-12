"""Black-Scholes greeks, used because yfinance's option chain gives IV and
open interest but not delta/gamma directly."""
from math import log, sqrt, exp, pi

RISK_FREE_RATE = 0.05  # approximation; not pulled live for MVP
DIVIDEND_YIELD = 0.0


def _norm_pdf(x: float) -> float:
    return exp(-0.5 * x * x) / sqrt(2 * pi)


def _norm_cdf(x: float) -> float:
    return 0.5 * (1.0 + _erf(x / sqrt(2)))


def _erf(x: float) -> float:
    # Abramowitz-Stegun approximation, ~1e-7 max error.
    sign = 1 if x >= 0 else -1
    x = abs(x)
    a1, a2, a3, a4, a5 = 0.254829592, -0.284496736, 1.421413741, -1.453152027, 1.061405429
    p = 0.3275911
    t = 1.0 / (1.0 + p * x)
    y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * exp(-x * x)
    return sign * y


def d1(spot: float, strike: float, t: float, iv: float, r: float = RISK_FREE_RATE, q: float = DIVIDEND_YIELD) -> float:
    return (log(spot / strike) + (r - q + 0.5 * iv * iv) * t) / (iv * sqrt(t))


def delta(spot: float, strike: float, t: float, iv: float, is_call: bool,
          r: float = RISK_FREE_RATE, q: float = DIVIDEND_YIELD) -> float:
    D1 = d1(spot, strike, t, iv, r, q)
    if is_call:
        return exp(-q * t) * _norm_cdf(D1)
    return exp(-q * t) * (_norm_cdf(D1) - 1.0)


def gamma(spot: float, strike: float, t: float, iv: float,
          r: float = RISK_FREE_RATE, q: float = DIVIDEND_YIELD) -> float:
    D1 = d1(spot, strike, t, iv, r, q)
    return exp(-q * t) * _norm_pdf(D1) / (spot * iv * sqrt(t))
