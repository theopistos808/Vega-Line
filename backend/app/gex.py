"""GEX (gamma exposure) calculation, gamma flip level, and 25-delta skew.

Methodology follows the spec: this is the standard retail-tool
approximation (OI * gamma * 100 * spot), not a market-maker-accurate
figure — it assumes all OI is dealer-short calls / dealer-long puts,
which is not always true. Treat as directional.
"""
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

import numpy as np
import pandas as pd
import yfinance as yf

from . import black_scholes as bs
from . import tradier

CONTRACT_MULTIPLIER = 100


@dataclass
class GexResult:
    ticker: str
    expiration: str
    days_to_expiry: int
    spot: float
    strikes: list
    call_gex: list
    put_gex: list
    net_gex: list
    flip_strike: Optional[float]
    total_gex: float
    iv_rank: float
    iv_rank_is_mocked: bool
    iv_rank_source: str
    current_iv: float
    skew_25d: Optional[float]
    data_source: str
    warnings: list


def _pick_nearest_monthly(expirations: list[str]) -> str:
    """Pick the expiration closest to 30 calendar days out, as a proxy for
    'nearest monthly' — yfinance doesn't label monthly vs weekly series."""
    today = datetime.now(timezone.utc).date()
    best = None
    best_diff = None
    for exp_str in expirations:
        exp_date = datetime.strptime(exp_str, "%Y-%m-%d").date()
        dte = (exp_date - today).days
        if dte < 1:
            continue
        diff = abs(dte - 30)
        if best_diff is None or diff < best_diff:
            best = exp_str
            best_diff = diff
    return best or expirations[-1]


def _spot_price(ticker_obj: yf.Ticker, warnings: list) -> float:
    try:
        fi = ticker_obj.fast_info
        price = fi.get("lastPrice") or fi.get("last_price")
        if price:
            return float(price)
    except Exception:
        pass
    hist = ticker_obj.history(period="1d")
    if hist.empty:
        warnings.append("Could not fetch spot price from yfinance; data may be stale or rate-limited.")
        return 0.0
    return float(hist["Close"].iloc[-1])


VXN_CACHE_TTL_SECONDS = 6 * 60 * 60
_vxn_cache: Optional[tuple[float, np.ndarray]] = None


def _fetch_vxn_history() -> np.ndarray:
    """CBOE's VXN is a real, published implied-volatility index for the
    Nasdaq-100 (the VIX equivalent for NDX/QQQ), so it's a genuine
    historical-IV series rather than something fabricated. Cached for a
    few hours since it only updates once a day."""
    global _vxn_cache
    now = time.monotonic()
    if _vxn_cache is not None and (now - _vxn_cache[0]) < VXN_CACHE_TTL_SECONDS:
        return _vxn_cache[1]

    hist = yf.Ticker("^VXN").history(period="1y")
    if hist.empty:
        raise ValueError("yfinance returned no ^VXN history")
    values = (hist["Close"].to_numpy() / 100.0)  # VXN is quoted in vol points, e.g. 22.4 -> 0.224
    _vxn_cache = (now, values)
    return values


def _compute_iv_rank(current_iv: float, warnings: list[str]) -> tuple[float, bool, str]:
    """Rank the live chain's current IV against CBOE's real trailing-1yr
    VXN range. Returns (rank 0-100, is_mocked, source_label). Never falls
    back to a fabricated number — if the real series can't be fetched,
    iv_rank is left at 0 and is_mocked=True signals the reading isn't
    usable, rather than silently faking a plausible-looking one."""
    try:
        history = _fetch_vxn_history()
    except Exception as e:
        warnings.append(f"Could not fetch VXN history for IV rank ({e}). IV rank unavailable this request.")
        return 0.0, True, "unavailable"

    lo, hi = float(history.min()), float(history.max())
    if hi == lo:
        return 50.0, False, "vxn_1y"
    rank = (current_iv - lo) / (hi - lo) * 100
    return float(np.clip(rank, 0, 100)), False, "vxn_1y"


def compute_gex(ticker: str = "QQQ") -> GexResult:
    warnings: list[str] = []

    if tradier.is_configured():
        try:
            spot, expiration, dte, calls, puts = _fetch_tradier(ticker, warnings)
            return _build_result(ticker, spot, expiration, dte, calls, puts, "tradier", warnings)
        except Exception as e:
            warnings.append(f"Tradier fetch failed ({e}). Falling back to yfinance.")

    spot, expiration, dte, calls, puts = _fetch_yfinance(ticker, warnings)
    return _build_result(ticker, spot, expiration, dte, calls, puts, "yfinance", warnings)


def _fetch_tradier(ticker: str, warnings: list[str]):
    expirations = tradier.fetch_expirations(ticker)
    if not expirations:
        raise ValueError(f"No options expirations returned by Tradier for {ticker}")

    expiration = _pick_nearest_monthly(expirations)
    spot = tradier.fetch_quote(ticker)
    calls, puts = tradier.fetch_chain(ticker, expiration)

    today = datetime.now(timezone.utc).date()
    exp_date = datetime.strptime(expiration, "%Y-%m-%d").date()
    dte = max((exp_date - today).days, 1)

    if calls.empty or puts.empty:
        raise ValueError(f"Tradier returned an empty chain for {ticker} {expiration}")

    return spot, expiration, dte, calls, puts


def _fetch_yfinance(ticker: str, warnings: list[str]):
    t = yf.Ticker(ticker)

    expirations = t.options
    if not expirations:
        raise ValueError(f"No options expirations returned by yfinance for {ticker}")

    expiration = _pick_nearest_monthly(list(expirations))
    spot = _spot_price(t, warnings)

    chain = t.option_chain(expiration)
    calls, puts = chain.calls.copy(), chain.puts.copy()

    today = datetime.now(timezone.utc).date()
    exp_date = datetime.strptime(expiration, "%Y-%m-%d").date()
    dte = max((exp_date - today).days, 1)
    T = dte / 365.0

    for df, is_call in ((calls, True), (puts, False)):
        df["iv"] = df["impliedVolatility"].clip(lower=0.01)
        df["gamma_calc"] = df.apply(
            lambda row: bs.gamma(spot, row["strike"], T, row["iv"]) if spot > 0 else 0.0, axis=1
        )
        df["delta_calc"] = df.apply(
            lambda row: bs.delta(spot, row["strike"], T, row["iv"], is_call) if spot > 0 else 0.0, axis=1
        )
        df["openInterest"] = df["openInterest"].fillna(0)

    if calls["impliedVolatility"].le(0.0001).mean() > 0.3 or puts["impliedVolatility"].le(0.0001).mean() > 0.3:
        warnings.append("A large share of yfinance IV quotes are zero/missing. Chain may be stale or thin.")

    return spot, expiration, dte, calls, puts


def _build_result(
    ticker: str,
    spot: float,
    expiration: str,
    dte: int,
    calls: pd.DataFrame,
    puts: pd.DataFrame,
    data_source: str,
    warnings: list[str],
) -> GexResult:
    calls_by_strike = calls.groupby("strike").agg(
        call_oi=("openInterest", "sum"),
        call_gamma=("gamma_calc", "mean"),
        call_iv=("iv", "mean"),
        call_delta=("delta_calc", "mean"),
    )
    puts_by_strike = puts.groupby("strike").agg(
        put_oi=("openInterest", "sum"),
        put_gamma=("gamma_calc", "mean"),
        put_iv=("iv", "mean"),
        put_delta=("delta_calc", "mean"),
    )
    merged = calls_by_strike.join(puts_by_strike, how="outer").fillna(0).sort_index()

    merged["call_gex"] = merged["call_oi"] * merged["call_gamma"] * CONTRACT_MULTIPLIER * spot
    merged["put_gex"] = -merged["put_oi"] * merged["put_gamma"] * CONTRACT_MULTIPLIER * spot
    merged["net_gex"] = merged["call_gex"] + merged["put_gex"]
    merged["cum_gex"] = merged["net_gex"].cumsum()

    flip_strike = _find_flip(merged, spot)

    atm_idx = (merged.index.to_series() - spot).abs().idxmin() if spot > 0 else None
    current_iv = 0.0
    if atm_idx is not None:
        row = merged.loc[atm_idx]
        ivs = [v for v in (row.get("call_iv"), row.get("put_iv")) if v and v > 0]
        current_iv = float(np.mean(ivs)) if ivs else 0.0

    skew = _compute_skew(calls, puts)

    if current_iv > 0:
        iv_rank, iv_rank_is_mocked, iv_rank_source = _compute_iv_rank(current_iv, warnings)
    else:
        iv_rank, iv_rank_is_mocked, iv_rank_source = 0.0, True, "unavailable"

    return GexResult(
        ticker=ticker,
        expiration=expiration,
        days_to_expiry=dte,
        spot=spot,
        strikes=merged.index.tolist(),
        call_gex=merged["call_gex"].tolist(),
        put_gex=merged["put_gex"].tolist(),
        net_gex=merged["net_gex"].tolist(),
        flip_strike=flip_strike,
        total_gex=float(merged["net_gex"].sum()),
        iv_rank=iv_rank,
        iv_rank_is_mocked=iv_rank_is_mocked,
        iv_rank_source=iv_rank_source,
        current_iv=current_iv,
        skew_25d=skew,
        data_source=data_source,
        warnings=warnings,
    )


FLIP_SEARCH_BAND = 0.25  # only look for the flip within +/-25% of spot


def _find_flip(merged: pd.DataFrame, spot: float) -> Optional[float]:
    """Deep OTM strikes carry near-zero OI, so the raw cumulative sum can
    drift across zero out there purely from floating-point noise (e.g.
    12 -> -34, nowhere near the multi-hundred-thousand-dollar swings that
    make up a real crossing). Restrict the search to a band around spot
    where OI concentration is actually meaningful, and if more than one
    real crossing shows up in that band, return the one closest to spot."""
    if spot <= 0:
        return None

    lo, hi = spot * (1 - FLIP_SEARCH_BAND), spot * (1 + FLIP_SEARCH_BAND)
    band = merged[(merged.index >= lo) & (merged.index <= hi)]
    if len(band) < 2:
        return None

    cum = band["cum_gex"]
    strikes = band.index.to_numpy()
    values = cum.to_numpy()

    candidates: list[float] = []
    for i in range(1, len(values)):
        if values[i - 1] < 0 <= values[i] or values[i - 1] > 0 >= values[i]:
            x0, x1 = strikes[i - 1], strikes[i]
            y0, y1 = values[i - 1], values[i]
            if y1 == y0:
                candidates.append(float(x0))
                continue
            frac = -y0 / (y1 - y0)
            candidates.append(float(x0 + frac * (x1 - x0)))

    if not candidates:
        return None
    return min(candidates, key=lambda x: abs(x - spot))


def _compute_skew(calls: pd.DataFrame, puts: pd.DataFrame) -> Optional[float]:
    """25-delta put IV minus 25-delta call IV, using the strike whose
    computed delta is closest to the 0.25 target on each side."""
    if calls.empty or puts.empty:
        return None
    call_row = calls.iloc[(calls["delta_calc"] - 0.25).abs().argsort()[:1]]
    put_row = puts.iloc[(puts["delta_calc"] + 0.25).abs().argsort()[:1]]
    if call_row.empty or put_row.empty:
        return None
    call_iv = float(call_row["iv"].iloc[0])
    put_iv = float(put_row["iv"].iloc[0])
    return put_iv - call_iv
