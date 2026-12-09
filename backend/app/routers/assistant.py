from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..ai_assistant import _detect_provider, suggest_configuration
from ..database import get_db
from ..schemas import AssistantRequest, AssistantResponse

router = APIRouter(prefix="/api/assistant", tags=["assistant"])


@router.get("/status")
def assistant_status() -> dict:
    configured, provider = _detect_provider()
    return {
        "ai_configured": configured,
        "provider": provider,
        "message": (
            f"Live AI assistant connected ({provider})."
            if configured
            else "No AI API key configured. Set GEMINI_API_KEY or OPENAI_API_KEY in .env."
        ),
    }


@router.post("/suggest", response_model=AssistantResponse)
async def assistant_suggest(payload: AssistantRequest, db: Session = Depends(get_db)) -> AssistantResponse:
    try:
        return await suggest_configuration(
            db=db,
            vehicle_slug=payload.vehicle_slug,
            prompt=payload.prompt,
            current_options=payload.current_options,
            mode=payload.mode,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
