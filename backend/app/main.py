import os
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

load_dotenv()

from .ai_brief import build_context, build_panel_context, generate_event_brief, generate_panel_explanation, is_configured
from .calendar_data import build_calendar
from .cpi_move import compute_historical_moves, compute_implied_move
from .gex import compute_gex

app = FastAPI(title="Vega Line API")

# Local dev origins always allowed; production frontend origin(s) come from
# an env var so the deployed frontend's Vercel URL doesn't need a code
# change + redeploy here every time it changes.
DEFAULT_ORIGINS = ["http://localhost:3000", "http://localhost:3300"]
extra_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=DEFAULT_ORIGINS + extra_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/gex")
def get_gex(ticker: str = "QQQ"):
    try:
        result = compute_gex(ticker)
    except ValueError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error fetching {ticker}: {e}")

    return {
        "ticker": result.ticker,
        "expiration": result.expiration,
        "daysToExpiry": result.days_to_expiry,
        "spot": result.spot,
        "strikes": result.strikes,
        "callGex": result.call_gex,
        "putGex": result.put_gex,
        "netGex": result.net_gex,
        "flipStrike": result.flip_strike,
        "totalGex": result.total_gex,
        "ivRank": result.iv_rank,
        "ivRankIsMocked": result.iv_rank_is_mocked,
        "ivRankSource": result.iv_rank_source,
        "currentIv": result.current_iv,
        "skew25d": result.skew_25d,
        "dataSource": result.data_source,
        "warnings": result.warnings,
    }


@app.get("/api/calendar")
def get_calendar(expiration: Optional[str] = None):
    warnings: list[str] = []
    return build_calendar(expiration, warnings)


@app.get("/api/cpi-move")
def get_cpi_move(ticker: str = "QQQ"):
    warnings: list[str] = []
    implied = compute_implied_move(ticker, warnings)
    historical = compute_historical_moves(ticker, warnings)
    return {
        "ticker": ticker,
        "impliedMove": implied,
        "historicalMoves": historical,
        "warnings": warnings,
    }


class EventBriefRequest(BaseModel):
    date: str
    title: str
    source: str
    impact: Optional[str] = None
    country: Optional[str] = None
    inVegaWindow: bool = False
    ticker: str = "QQQ"


@app.get("/api/event-brief/status")
def event_brief_status():
    return {"configured": is_configured()}


@app.post("/api/event-brief")
def post_event_brief(req: EventBriefRequest):
    if not is_configured():
        raise HTTPException(
            status_code=503,
            detail="ANTHROPIC_API_KEY is not set on the backend. Add it to backend/.env and restart the server.",
        )

    try:
        snapshot = compute_gex(req.ticker)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Could not fetch positioning snapshot: {e}")

    context = build_context(
        event=req.model_dump(),
        ticker=snapshot.ticker,
        spot=snapshot.spot,
        expiration=snapshot.expiration,
        days_to_expiry=snapshot.days_to_expiry,
        flip_strike=snapshot.flip_strike,
        total_gex=snapshot.total_gex,
        iv_rank=snapshot.iv_rank,
        iv_rank_is_mocked=snapshot.iv_rank_is_mocked,
        current_iv=snapshot.current_iv,
        skew_25d=snapshot.skew_25d,
    )

    try:
        result = generate_event_brief(context)
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    return {"brief": result.brief, "model": result.model}


class ExplainPanelRequest(BaseModel):
    panel: str
    ticker: str = "QQQ"


@app.post("/api/explain-panel")
def post_explain_panel(req: ExplainPanelRequest):
    if not is_configured():
        raise HTTPException(
            status_code=503,
            detail="ANTHROPIC_API_KEY is not set on the backend. Add it to backend/.env and restart the server.",
        )

    try:
        snapshot = compute_gex(req.ticker)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Could not fetch positioning snapshot: {e}")

    context = build_panel_context(
        panel=req.panel,
        ticker=snapshot.ticker,
        spot=snapshot.spot,
        expiration=snapshot.expiration,
        days_to_expiry=snapshot.days_to_expiry,
        flip_strike=snapshot.flip_strike,
        total_gex=snapshot.total_gex,
        iv_rank=snapshot.iv_rank,
        iv_rank_is_mocked=snapshot.iv_rank_is_mocked,
        current_iv=snapshot.current_iv,
        skew_25d=snapshot.skew_25d,
    )

    try:
        result = generate_panel_explanation(context)
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))

    return {"explanation": result.brief, "model": result.model}
