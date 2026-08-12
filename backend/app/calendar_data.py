"""Event-Vega Calendar data sources: Forex Factory (macro calendar) and
GDELT (geopolitical spike detection). Both are free/unofficial feeds per
the spec, treat as best-effort, not guaranteed uptime, and never let a
failure on either one take down the whole endpoint.

Both feeds also rate-limit aggressively on repeated hits (GDELT explicitly
asks for one request per 5 seconds, and Forex Factory's feed will 429
under frequent polling). The dashboard and landing page both call
/api/calendar on every load, so without caching, ordinary usage alone is
enough to trip these limits. A short in-process TTL cache, with a
stale-while-revalidate fallback when a refresh fails, absorbs that
traffic without needing a database or external cache service.
"""
from __future__ import annotations

import statistics
import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Callable, Optional

import httpx

FF_THIS_WEEK = "https://nfs.faireconomy.media/ff_calendar_thisweek.json"
# The feed used to also publish ff_calendar_nextweek.json; that path now
# 404s. Per the spec's own caveat, this feed's format/paths can change
# without notice, coverage is whatever "this week" contains as of the
# current fetch, not a full 30 days.

GDELT_DOC_URL = "https://api.gdeltproject.org/api/v2/doc/doc"
GDELT_QUERY = '(OPEC OR "Federal Reserve" OR sanctions OR "interest rate" OR geopolitical OR conflict OR ceasefire)'
GDELT_SPIKE_Z = 1.5  # flag a day as a spike if it's this many std devs above the trailing mean

FF_TIMEOUT = 10.0
GDELT_TIMEOUT = 6.0
CACHE_TTL_SECONDS = 15 * 60
# GDELT in particular has been failing outright (SSL handshake timeouts,
# not just 429s) from this environment, not just occasionally rate
# limiting. Without a cooldown, every single request pays that timeout
# again because there's never a successful fetch to cache. This skips
# retrying a source that just failed until the cooldown passes, so a
# down feed costs one slow request instead of every request being slow.
FAILURE_COOLDOWN_SECONDS = 60


@dataclass
class CalendarEvent:
    date: str  # ISO date, YYYY-MM-DD
    title: str
    source: str  # "forexfactory" | "gdelt"
    impact: Optional[str] = None
    country: Optional[str] = None


_cache: dict[str, tuple[float, list[CalendarEvent]]] = {}
_last_failure_at: dict[str, float] = {}


def _cached_fetch(
    key: str,
    fetch_fn: Callable[[], list[CalendarEvent]],
    warnings: list[str],
) -> list[CalendarEvent]:
    """Serve from cache when fresh. On a cache miss, try a live fetch
    (unless we're in a post-failure cooldown); if that fails and we have
    any prior successful fetch (even stale), fall back to it with a
    warning instead of returning nothing."""
    now = time.monotonic()
    cached = _cache.get(key)

    if cached is not None and (now - cached[0]) < CACHE_TTL_SECONDS:
        return cached[1]

    last_failure = _last_failure_at.get(key)
    if last_failure is not None and (now - last_failure) < FAILURE_COOLDOWN_SECONDS:
        if cached is not None:
            age_minutes = max(1, int((now - cached[0]) / 60))
            warnings.append(
                f"{key} failed recently and is in a short cooldown.  Showing cached data from about "
                f"{age_minutes} min ago."
            )
            return cached[1]
        warnings.append(f"{key} failed recently and is in a short cooldown before retrying.")
        return []

    try:
        fresh = fetch_fn()
    except Exception as e:
        _last_failure_at[key] = now
        if cached is not None:
            age_minutes = max(1, int((now - cached[0]) / 60))
            warnings.append(
                f"{key} refresh failed ({e}).  Showing cached data from about {age_minutes} min ago "
                "instead of an empty list."
            )
            return cached[1]
        warnings.append(f"{key} feed unreachable: {e}")
        return []

    _cache[key] = (now, fresh)
    return fresh


def _fetch_forexfactory_raw() -> list[CalendarEvent]:
    resp = httpx.get(FF_THIS_WEEK, timeout=FF_TIMEOUT, follow_redirects=True)
    resp.raise_for_status()
    raw = resp.json()

    events: list[CalendarEvent] = []
    for item in raw:
        impact = item.get("impact")
        if impact not in ("High", "Medium"):
            continue
        try:
            dt = datetime.fromisoformat(item["date"])
        except Exception:
            continue
        events.append(
            CalendarEvent(
                date=dt.date().isoformat(),
                title=item.get("title", "Untitled event"),
                source="forexfactory",
                impact=impact,
                country=item.get("country"),
            )
        )
    return events


def fetch_forexfactory_events(warnings: list[str]) -> list[CalendarEvent]:
    """High-impact and medium-impact macro events (FOMC, CPI, OPEC, etc.)
    from the unofficial FF feed, cached for CACHE_TTL_SECONDS. The feed
    only ever covers the current week and rolls forward on its own each
    week, that's expected, ongoing behavior, not a per-request failure,
    so it's not surfaced as a user-facing warning here (see module
    docstring / _fetch_forexfactory_raw for the underlying limitation)."""
    return _cached_fetch("Forex Factory", _fetch_forexfactory_raw, warnings)


def _fetch_gdelt_raw(days: int) -> list[CalendarEvent]:
    params = {
        "query": GDELT_QUERY,
        "mode": "timelinevol",
        "format": "json",
        "timespan": f"{days}d",
    }
    resp = httpx.get(GDELT_DOC_URL, params=params, timeout=GDELT_TIMEOUT)
    resp.raise_for_status()
    payload = resp.json()

    try:
        series = payload["timeline"][0]["data"]
    except (KeyError, IndexError, TypeError) as e:
        raise ValueError("GDELT response shape was unexpected") from e

    points: list[tuple[date, float]] = []
    for point in series:
        raw_date = point.get("date")
        value = point.get("value")
        if raw_date is None or value is None:
            continue
        parsed_date = _parse_gdelt_date(raw_date)
        if parsed_date is None:
            continue
        points.append((parsed_date, float(value)))

    if len(points) < 5:
        return []

    values = [v for _, v in points]
    mean = statistics.mean(values)
    stdev = statistics.pstdev(values) or 1e-9
    threshold = mean + GDELT_SPIKE_Z * stdev

    events = []
    for day, value in points:
        if value > threshold:
            events.append(
                CalendarEvent(
                    date=day.isoformat(),
                    title=f"Elevated geopolitical news volume ({value:.2f} vs. baseline {mean:.2f})",
                    source="gdelt",
                    impact="Spike",
                )
            )
    return events


def fetch_gdelt_spikes(warnings: list[str], days: int = 30) -> list[CalendarEvent]:
    """Flag days in the trailing window where geopolitical news volume
    spikes above its recent baseline, using GDELT's DOC 2.0 timelinevol
    mode, cached for CACHE_TTL_SECONDS. This is a coarse proxy for
    'something geopolitically notable happened', not an event name, just
    a date and a volume reading."""
    return _cached_fetch("GDELT", lambda: _fetch_gdelt_raw(days), warnings)


def _parse_gdelt_date(raw: str) -> Optional[date]:
    for fmt in ("%Y%m%dT%H%M%SZ", "%Y-%m-%dT%H:%M:%SZ", "%Y%m%d%H%M%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


def build_calendar(expiration: Optional[str], warnings: list[str]) -> dict:
    today = datetime.now(timezone.utc).date()
    window_end = today + timedelta(days=30)

    # Run both fetches in parallel so a slow/timing-out source (GDELT, in
    # practice) doesn't add its full timeout on top of the other one's.
    ff_warnings: list[str] = []
    # GDELT fails or cools down often enough in practice that surfacing it
    # as a user-facing warning on every load is just noise, not something
    # actionable, so its warnings are collected but intentionally not
    # shown. The overlay just silently has nothing on days it's down.
    gdelt_warnings: list[str] = []
    with ThreadPoolExecutor(max_workers=2) as pool:
        ff_future = pool.submit(fetch_forexfactory_events, ff_warnings)
        gdelt_future = pool.submit(fetch_gdelt_spikes, gdelt_warnings)
        ff_events = ff_future.result()
        gdelt_events = gdelt_future.result()
    warnings.extend(ff_warnings)

    all_events = ff_events + gdelt_events
    vega_window_end = None
    if expiration:
        try:
            vega_window_end = datetime.strptime(expiration, "%Y-%m-%d").date()
        except ValueError:
            vega_window_end = None

    result = []
    for ev in all_events:
        try:
            ev_date = datetime.strptime(ev.date, "%Y-%m-%d").date()
        except ValueError:
            continue
        if ev_date < today or ev_date > window_end:
            continue
        in_window = vega_window_end is not None and today <= ev_date <= vega_window_end
        result.append(
            {
                "date": ev.date,
                "title": ev.title,
                "source": ev.source,
                "impact": ev.impact,
                "country": ev.country,
                "inVegaWindow": in_window,
            }
        )

    result.sort(key=lambda e: e["date"])

    return {
        "today": today.isoformat(),
        "windowEnd": window_end.isoformat(),
        "vegaWindowEnd": vega_window_end.isoformat() if vega_window_end else None,
        "events": result,
        "warnings": warnings,
    }
