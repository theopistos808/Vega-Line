"""Real CPI release dates, sourced directly from BLS's published schedule
(bls.gov/schedule/news_release/cpi.htm and the 2025 archive at
bls.gov/schedule/2025/home.htm), fetched 2026-08-11. These are fixed
historical facts (BLS never revises past release dates), so they're
hardcoded rather than fetched live, there's no free API for this and the
dates don't change once published.

Note October 2025's reference-month CPI print is absent from BLS's own
schedule (the September 2025 print was itself delayed to Oct 24 amid a
government shutdown, and no standalone October reading was issued before
the November data on Dec 18) — that's a real gap in the actual record,
not a bug here.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date


@dataclass
class CpiRelease:
    date: date
    reference_month: str


# Ordered oldest -> newest. The last entry is the most recently released
# print as of today; anything after "today" in build_cpi_move.py is
# treated as the upcoming release, not a historical one.
CPI_RELEASES: list[CpiRelease] = [
    CpiRelease(date(2025, 8, 12), "July 2025"),
    CpiRelease(date(2025, 9, 11), "August 2025"),
    CpiRelease(date(2025, 10, 24), "September 2025"),
    CpiRelease(date(2025, 12, 18), "November 2025"),
    CpiRelease(date(2026, 1, 13), "December 2025"),
    CpiRelease(date(2026, 2, 13), "January 2026"),
    CpiRelease(date(2026, 3, 11), "February 2026"),
    CpiRelease(date(2026, 4, 10), "March 2026"),
    CpiRelease(date(2026, 5, 12), "April 2026"),
    CpiRelease(date(2026, 6, 10), "May 2026"),
    CpiRelease(date(2026, 7, 14), "June 2026"),
    CpiRelease(date(2026, 8, 12), "July 2026"),
]
