"""CPI implied move (from the live option chain's ATM straddle) and real
historical moves the instrument actually made after each of the last
year's CPI prints (from real yfinance daily price history). Both halves
use real data only, no synthetic/estimated numbers, consistent with the
rest of this backend's data-honesty rules.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Optional

import pandas as pd
import yfinance as yf

from . import tradier
from .cpi_data import CPI_RELEASES


def _pick_expiration_on_or_after(expirations: list[str], target: date) -> Optional[str]:
    candidates = [e for e in expirations if datetime.strptime(e, "%Y-%m-%d").date() >= target]
    if not candidates:
        return None
    return min(candidates, key=lambda e: datetime.strptime(e, "%Y-%m-%d").date())


def _mid_price(row: pd.Series) -> float:
    bid, ask, last = row.get("bid", 0.0), row.get("ask", 0.0), row.get("last", 0.0)
    if bid and ask and ask >= bid:
        return (bid + ask) / 2
    return float(last or 0.0)


def _atm_price(chain: pd.DataFrame, spot: float) -> Optional[float]:
    if chain.empty:
        return None
    idx = (chain["strike"] - spot).abs().idxmin()
    return _mid_price(chain.loc[idx])


def compute_implied_move(ticker: str, warnings: list[str]) -> Optional[dict]:
    today = datetime.now(timezone.utc).date()
    upcoming = [r for r in CPI_RELEASES if r.date >= today]
    if not upcoming:
        warnings.append("No upcoming CPI date in the local schedule (it may need updating).")
        return None
    next_release = min(upcoming, key=lambda r: r.date)

    try:
        if tradier.is_configured():
            spot = tradier.fetch_quote(ticker)
            expirations = tradier.fetch_expirations(ticker)
            expiration = _pick_expiration_on_or_after(expirations, next_release.date)
            if not expiration:
                warnings.append(f"No option expiration on/after the next CPI date ({next_release.date}).")
                return None
            calls, puts = tradier.fetch_chain_prices(ticker, expiration)
        else:
            t = yf.Ticker(ticker)
            hist = t.history(period="1d")
            if hist.empty:
                warnings.append("Could not fetch spot price for CPI implied move.")
                return None
            spot = float(hist["Close"].iloc[-1])
            expirations = list(t.options)
            expiration = _pick_expiration_on_or_after(expirations, next_release.date)
            if not expiration:
                warnings.append(f"No option expiration on/after the next CPI date ({next_release.date}).")
                return None
            chain = t.option_chain(expiration)
            calls, puts = chain.calls.rename(columns={"lastPrice": "last"}), chain.puts.rename(columns={"lastPrice": "last"})
    except Exception as e:
        warnings.append(f"Could not fetch option chain for CPI implied move: {e}")
        return None

    call_price = _atm_price(calls, spot)
    put_price = _atm_price(puts, spot)
    if call_price is None or put_price is None or spot <= 0:
        warnings.append("ATM straddle pricing unavailable for CPI implied move.")
        return None

    straddle = call_price + put_price
    return {
        "nextCpiDate": next_release.date.isoformat(),
        "referenceMonth": next_release.reference_month,
        "expiration": expiration,
        "spot": spot,
        "straddlePrice": straddle,
        "impliedMovePct": (straddle / spot) * 100,
    }


def compute_historical_moves(ticker: str, warnings: list[str]) -> list[dict]:
    today = datetime.now(timezone.utc).date()
    past_releases = [r for r in CPI_RELEASES if r.date < today]
    if not past_releases:
        return []

    start = min(r.date for r in past_releases) - timedelta(days=5)
    end = today + timedelta(days=1)
    try:
        hist = yf.Ticker(ticker).history(start=start, end=end)
    except Exception as e:
        warnings.append(f"Could not fetch historical price data for CPI moves: {e}")
        return []

    if hist.empty:
        warnings.append("No historical price data returned for CPI moves.")
        return []

    hist = hist.copy()
    hist.index = hist.index.date
    trading_days = sorted(hist.index)

    results = []
    for release in past_releases:
        # Release day itself, or the next trading day if it fell on a
        # weekend/holiday when the underlying didn't trade.
        on_or_after = [d for d in trading_days if d >= release.date]
        if not on_or_after:
            continue
        release_day = on_or_after[0]
        idx = trading_days.index(release_day)
        if idx == 0:
            continue
        prior_day = trading_days[idx - 1]

        close_release = float(hist.loc[release_day, "Close"])
        close_prior = float(hist.loc[prior_day, "Close"])
        if close_prior == 0:
            continue

        move_pct = (close_release - close_prior) / close_prior * 100
        results.append(
            {
                "date": release.date.isoformat(),
                "referenceMonth": release.reference_month,
                "movePct": move_pct,
            }
        )

    return results
