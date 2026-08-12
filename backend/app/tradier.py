"""Tradier sandbox data source: real market-computed Greeks, a better
Greeks source than deriving our own via Black-Scholes off yfinance IV
(see spec §6 — this was always meant to be the swap-in once a sandbox
account was available)."""
from __future__ import annotations

import os

import httpx
import pandas as pd

TRADIER_BASE = "https://sandbox.tradier.com/v1"
HTTP_TIMEOUT = 15.0

CHAIN_COLUMNS = ["strike", "iv", "gamma_calc", "delta_calc", "openInterest"]


def is_configured() -> bool:
    return bool(os.environ.get("TRADIER_API_KEY"))


def _headers() -> dict:
    return {
        "Authorization": f"Bearer {os.environ['TRADIER_API_KEY']}",
        "Accept": "application/json",
    }


def _get(path: str, params: dict) -> dict:
    resp = httpx.get(f"{TRADIER_BASE}{path}", params=params, headers=_headers(), timeout=HTTP_TIMEOUT)
    resp.raise_for_status()
    return resp.json()


def fetch_quote(ticker: str) -> float:
    data = _get("/markets/quotes", {"symbols": ticker})
    quote = data["quotes"]["quote"]
    if isinstance(quote, list):
        quote = quote[0]
    price = quote.get("last") or quote.get("close") or quote.get("prevclose")
    if price is None:
        raise ValueError(f"Tradier returned no usable price for {ticker}")
    return float(price)


def fetch_expirations(ticker: str) -> list[str]:
    data = _get("/markets/options/expirations", {"symbol": ticker, "includeAllRoots": "true", "strikes": "false"})
    dates = data["expirations"]["date"]
    if isinstance(dates, str):
        dates = [dates]
    return dates


def _fetch_raw_chain(ticker: str, expiration: str) -> pd.DataFrame:
    data = _get("/markets/options/chains", {"symbol": ticker, "expiration": expiration, "greeks": "true"})
    options = data.get("options", {}).get("option")
    if not options:
        return pd.DataFrame(columns=["strike", "option_type", "openInterest", "iv", "gamma_calc", "delta_calc", "bid", "ask", "last"])
    if isinstance(options, dict):
        options = [options]

    rows = []
    for o in options:
        greeks = o.get("greeks") or {}
        rows.append(
            {
                "strike": o["strike"],
                "option_type": o["option_type"],
                "openInterest": o.get("open_interest") or 0,
                "iv": greeks.get("mid_iv") or greeks.get("smv_vol") or 0.0,
                "gamma_calc": greeks.get("gamma") or 0.0,
                "delta_calc": greeks.get("delta") or 0.0,
                "bid": o.get("bid") or 0.0,
                "ask": o.get("ask") or 0.0,
                "last": o.get("last") or 0.0,
            }
        )
    return pd.DataFrame(rows)


def fetch_chain(ticker: str, expiration: str) -> tuple[pd.DataFrame, pd.DataFrame]:
    df = _fetch_raw_chain(ticker, expiration)
    if df.empty:
        empty = pd.DataFrame(columns=CHAIN_COLUMNS)
        return empty.copy(), empty.copy()
    calls = df[df["option_type"] == "call"][CHAIN_COLUMNS].reset_index(drop=True)
    puts = df[df["option_type"] == "put"][CHAIN_COLUMNS].reset_index(drop=True)
    return calls, puts


PRICE_COLUMNS = ["strike", "bid", "ask", "last"]


def fetch_chain_prices(ticker: str, expiration: str) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Same chain fetch as fetch_chain, but keeping bid/ask/last instead
    of Greeks — for pricing things like straddle cost rather than GEX."""
    df = _fetch_raw_chain(ticker, expiration)
    if df.empty:
        empty = pd.DataFrame(columns=PRICE_COLUMNS)
        return empty.copy(), empty.copy()
    calls = df[df["option_type"] == "call"][PRICE_COLUMNS].reset_index(drop=True)
    puts = df[df["option_type"] == "put"][PRICE_COLUMNS].reset_index(drop=True)
    return calls, puts
