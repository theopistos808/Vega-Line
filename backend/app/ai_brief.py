"""AI Event Brief (spec 7.3): a short, plain-English note per upcoming
event, generated server-side by Claude from structured JSON only — never
raw scraped text, and never numbers the model wasn't handed.

Known gap: the spec asks for "how this instrument moved on the last 3-4
comparable events," but we don't have a historical event-outcome dataset
wired up yet (only a live snapshot + the next-30-day calendar). Rather
than let the model guess at plausible-sounding historical moves, the
prompt tells it explicitly what's absent so it says so instead of
inventing figures.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Optional

from anthropic import Anthropic, APIError

MODEL = os.environ.get("VEGA_LINE_CLAUDE_MODEL", "claude-sonnet-5")

SYSTEM_PROMPT = """You are a plain-English trading assistant embedded in an options positioning \
dashboard called Vega Line. You write a short brief for one upcoming calendar event, aimed at a \
retail trader who is still building fluency in Greeks.

Length and style, no exceptions:
- Maximum 2 sentences. Aim for under 45 words total.
- No headers, no bullet points, no em dashes. Use commas or periods instead of em dashes.
- Plain, direct language. Cut anything that isn't load-bearing.

Ground rules, no exceptions:
- Only use numbers and facts given to you in the JSON context below. Never invent, estimate, or \
recall from general knowledge any historical price move, IV change, or past event outcome that is \
not present in the JSON.
- If the JSON does not include historical comparable-event data (check the \
`historicalComparableEvents` field), say plainly that this dashboard doesn't have that history wired \
up yet. Do not improvise a plausible-sounding substitute.
- IV rank is computed from CBOE's real VXN index (Nasdaq-100 implied vol), so treat it as a real \
reading unless `ivRankIsMocked` is true, in which case the VXN fetch failed this request. Say plainly \
that IV rank isn't available right now rather than presenting a number for it.
- Explain what the event is in a few words for a newer trader, then connect it to the *current* \
positioning numbers you were given (IV rank, skew, flip strike, spot). This is the "why does this \
number look the way it does" connective tissue the dashboard exists to provide.
- Do not give trade recommendations or directional calls. Describe positioning context, not advice."""


PANEL_SYSTEM_PROMPT = """You are a plain-English trading assistant embedded in an options positioning \
dashboard called Vega Line. A beginner-mode user just clicked "Explain this" on one panel of the \
dashboard. Explain why that panel's current reading looks the way it does.

Length and style, no exceptions:
- Maximum 2 sentences. Aim for under 35 words total.
- No headers, no bullet points, no em dashes. Use commas or periods instead of em dashes.
- Plain, direct language. Cut anything that isn't load-bearing.

Ground rules, no exceptions:
- Only use numbers and facts given to you in the JSON context below. Never invent, estimate, or \
recall from general knowledge any number not present in the JSON.
- IV rank is computed from CBOE's real VXN index (Nasdaq-100 implied vol), so treat it as a real \
reading unless `ivRankIsMocked` is true, in which case the VXN fetch failed this request. Say plainly \
that IV rank isn't available right now rather than presenting a number for it.
- If `gammaFlipStrike` is null, say plainly that no flip level was found within the scanned strike \
range near spot. Do not guess at one.
- Focus only on the panel named in `panel` (one of: gex, flip, iv_rank, skew). Briefly define the \
term in context, then connect it to the specific numbers given.
- Do not give trade recommendations or directional calls. Describe positioning context, not advice."""


@dataclass
class BriefResult:
    brief: str
    model: str


def is_configured() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY"))


def _call_claude(system_prompt: str, context: dict, max_tokens: int) -> BriefResult:
    if not is_configured():
        raise RuntimeError(
            "ANTHROPIC_API_KEY is not set on the backend. Add it to backend/.env "
            "(see backend/.env.example) and restart the server."
        )

    client = Anthropic()

    try:
        response = client.messages.create(
            model=MODEL,
            max_tokens=max_tokens,
            system=system_prompt,
            messages=[
                {
                    "role": "user",
                    "content": f"Structured context (JSON):\n{context}",
                }
            ],
        )
    except APIError as e:
        raise RuntimeError(f"Claude API error: {e}") from e

    text_parts = [block.text for block in response.content if getattr(block, "type", None) == "text"]
    text = "\n".join(text_parts).strip().replace("—", ", ")
    return BriefResult(brief=text, model=MODEL)


def generate_event_brief(context: dict) -> BriefResult:
    return _call_claude(SYSTEM_PROMPT, context, max_tokens=150)


def generate_panel_explanation(context: dict) -> BriefResult:
    return _call_claude(PANEL_SYSTEM_PROMPT, context, max_tokens=120)


def build_panel_context(
    panel: str,
    ticker: str,
    spot: float,
    expiration: str,
    days_to_expiry: int,
    flip_strike: Optional[float],
    total_gex: float,
    iv_rank: float,
    iv_rank_is_mocked: bool,
    current_iv: float,
    skew_25d: Optional[float],
) -> dict:
    return {
        "panel": panel,
        "ticker": ticker,
        "spot": spot,
        "nearestExpiration": expiration,
        "daysToExpiry": days_to_expiry,
        "gammaFlipStrike": flip_strike,
        "totalGex": total_gex,
        "ivRank": iv_rank,
        "ivRankIsMocked": iv_rank_is_mocked,
        "currentIv": current_iv,
        "skew25Delta": skew_25d,
    }


def build_context(
    event: dict,
    ticker: str,
    spot: float,
    expiration: str,
    days_to_expiry: int,
    flip_strike: Optional[float],
    total_gex: float,
    iv_rank: float,
    iv_rank_is_mocked: bool,
    current_iv: float,
    skew_25d: Optional[float],
) -> dict:
    return {
        "event": {
            "date": event.get("date"),
            "title": event.get("title"),
            "source": event.get("source"),
            "impact": event.get("impact"),
            "country": event.get("country"),
            "inVegaWindow": event.get("inVegaWindow"),
        },
        "currentSnapshot": {
            "ticker": ticker,
            "spot": spot,
            "nearestExpiration": expiration,
            "daysToExpiry": days_to_expiry,
            "gammaFlipStrike": flip_strike,
            "totalGex": total_gex,
            "ivRank": iv_rank,
            "ivRankIsMocked": iv_rank_is_mocked,
            "currentIv": current_iv,
            "skew25Delta": skew_25d,
        },
        "historicalComparableEvents": None,
    }
