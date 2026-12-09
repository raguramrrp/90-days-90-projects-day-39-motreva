from __future__ import annotations

import json
import re
from typing import Any

import httpx
from sqlalchemy.orm import Session, joinedload

from .config import get_settings
from .models import CustomizationOption, Vehicle
from .pricing import validate_and_price_configuration
from .schemas import AssistantResponse


def _detect_provider() -> tuple[bool, str | None]:
    settings = get_settings()
    if settings.GEMINI_API_KEY.strip():
        return True, "gemini"
    if settings.OPENAI_API_KEY.strip():
        return True, "openai"
    return False, None


async def _call_llm_for_options(
    provider: str,
    prompt: str,
    vehicle: Vehicle,
    available_options: list[CustomizationOption],
) -> dict[str, Any] | None:
    settings = get_settings()
    catalog_summary = [
        {
            "option_code": o.option_code,
            "sub_category": o.sub_category,
            "group": o.category.group_name if o.category else "",
            "name": o.name,
            "price_inr": o.price_inr,
        }
        for o in available_options
    ]
    sys_msg = (
        "You are the MOTRÉVA Atelier Automotive Design Consultant. "
        "Select ONLY from the provided option_code catalog entries to fulfill the user's styling request. "
        "Return valid JSON with keys: 'explanation' (string), 'selected_options' (object mapping sub_category -> option_code), "
        "'selected_accessories' (array of accessory option_codes). Never invent option codes."
    )
    user_msg = f"Vehicle: {vehicle.name} ({vehicle.category})\nCatalog:\n{json.dumps(catalog_summary)}\nRequest: {prompt}"

    async with httpx.AsyncClient(timeout=20.0) as client:
        if provider == "openai":
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                json={
                    "model": settings.OPENAI_MODEL,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": sys_msg},
                        {"role": "user", "content": user_msg},
                    ],
                },
            )
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
            return json.loads(content)

        if provider == "gemini":
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
            )
            resp = await client.post(
                url,
                json={
                    "contents": [{"parts": [{"text": f"{sys_msg}\n\n{user_msg}"}]}],
                    "generationConfig": {"responseMimeType": "application/json"},
                },
            )
            resp.raise_for_status()
            text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(text)
    return None


def _deterministic_catalog_match(
    prompt: str,
    available_options: list[CustomizationOption],
    current_options: dict[str, str],
) -> tuple[dict[str, str], list[str], str]:
    """
    Transparent, non-AI deterministic catalog keyword matcher used ONLY when explicitly requested
    in 'catalog_matcher' mode so the user can preview catalog rules without pretending an LLM is active.
    """
    q = prompt.lower()
    proposed = dict(current_options)
    accessories: list[str] = []
    reasons: list[str] = []

    by_code = {o.option_code: o for o in available_options}

    def pick(sub: str, code: str, reason: str) -> None:
        if code in by_code:
            proposed[sub] = code
            reasons.append(f"{by_code[code].name} ({reason})")

    if any(w in q for w in ("black", "stealth", "obsidian", "dark")):
        pick("paint", "paint_cosmic_black", "requested dark exterior")
        pick("window_trim", "trim_gloss_black", "shadowline trim pairing")
    elif any(w in q for w in ("bronze", "champagne", "gold", "warm")):
        pick("paint", "paint_champagne_bronze", "champagne bronze tone")
        pick("window_trim", "trim_champagne_gold", "champagne gold exterior accents")
    elif any(w in q for w in ("red", "crimson", "sport", "sporty", "racing")):
        pick("paint", "paint_crimson_velvet", "sporty crimson finish")
        pick("caliper", "caliper_rosso_red", "performance red calipers")
        pick("body_kit", "body_kit_sport_aero", "sport aero package")
    elif any(w in q for w in ("silver", "metallic", "grey", "gray", "titanium")):
        pick("paint", "paint_titanium_silver", "metallic titanium finish")
    elif any(w in q for w in ("white", "pearl", "ivory")):
        pick("paint", "paint_ivory_pearl", "ivory pearl lacquer")
    elif any(w in q for w in ("blue", "midnight", "sapphire")):
        pick("paint", "paint_midnight_sapphire", "midnight sapphire blue")
    elif any(w in q for w in ("green", "emerald", "british")):
        pick("paint", "paint_emerald_british", "emerald atelier green")

    if any(w in q for w in ("matte", "stealth", "satin")):
        pick("finish", "finish_matte", "matte lacquer finish")
    elif "satin" in q:
        pick("finish", "finish_satin", "satin sheen")

    if any(w in q for w in ("bronze", "gold")) and any(w in q for w in ("wheel", "rim", "exterior")):
        pick("wheel_finish", "wfinish_bronze", "satin bronze wheel finish")
        pick("wheel_design", "wheel_y_spoke_21", "21-inch forged Y-spoke wheels")
        pick("tyre", "tyre_275_40_r21", "compatible 21-inch performance tyres")
    elif any(w in q for w in ("sport", "performance", "aggressive")):
        pick("wheel_design", "wheel_turbine_22", "22-inch turbine forged wheels")
        pick("tyre", "tyre_285_35_r22", "22-inch high-grip tyres")
        pick("wheel_finish", "wfinish_gloss_black", "gloss black forged finish")
        pick("caliper", "caliper_rosso_red", "performance crimson calipers")

    if any(w in q for w in ("tan", "saddle", "cognac", "luxury")):
        pick("seat_material", "seat_tan_nappa", "luxury tan Nappa leather")
        pick("stitching", "stitch_champagne", "champagne contrast stitching")
        pick("dash_trim", "dash_walnut_wood", "open-pore walnut trim")
        pick("ambient_light", "ambient_champagne", "warm champagne cabin glow")
    elif any(w in q for w in ("carbon", "track", "sport")):
        pick("dash_trim", "dash_carbon_fiber", "twill carbon fiber dash")
        pick("steering", "steer_alcantara_sport", "Alcantara sport steering wheel")

    if any(w in q for w in ("tour", "trip", "luggage", "roof box")):
        if "acc_roof_rack" in by_code and "acc_roof_box" in by_code:
            accessories.extend(["acc_roof_rack", "acc_roof_box"])
            reasons.append("Touring Roof Rack + Aerodynamic Roof Box")

    if not reasons:
        # Clean balanced luxury recommendation
        pick("paint", "paint_cosmic_black", "signature MOTRÉVA obsidian tone")
        pick("seat_material", "seat_tan_nappa", "signature tan Nappa interior")

    explanation = (
        "Catalog Rule Matcher (deterministic, non-AI) mapped your request to verified catalogue options: "
        + ", ".join(reasons)
        + "."
    )
    return proposed, accessories, explanation


async def suggest_configuration(
    db: Session,
    vehicle_slug: str,
    prompt: str,
    current_options: dict[str, str],
    mode: str = "auto",
) -> AssistantResponse:
    vehicle = db.query(Vehicle).filter(Vehicle.slug == vehicle_slug).first()
    if vehicle is None:
        raise ValueError(f"Unknown vehicle '{vehicle_slug}'")

    all_opts = (
        db.query(CustomizationOption)
        .options(joinedload(CustomizationOption.category))
        .filter(CustomizationOption.is_available.is_(True))
        .all()
    )
    compatible_opts = [
        o for o in all_opts
        if not o.vehicle_categories_json
        or vehicle.category.lower() in [c.lower() for c in o.vehicle_categories_json]
    ]

    ai_configured, provider = _detect_provider()

    if mode == "catalog_matcher":
        proposed, accessories, explanation = _deterministic_catalog_match(
            prompt, compatible_opts, current_options
        )
        base_pricing = validate_and_price_configuration(db, vehicle_slug, current_options, [])
        new_pricing = validate_and_price_configuration(db, vehicle_slug, proposed, accessories)
        return AssistantResponse(
            ai_configured=ai_configured,
            provider=provider,
            mode_used="catalog_matcher",
            status_message="Running local deterministic catalog rule matcher (non-AI).",
            explanation=explanation,
            proposed_options=proposed,
            proposed_accessories=accessories,
            price_delta_inr=new_pricing.total_inr - base_pricing.total_inr,
            estimated_total_inr=new_pricing.total_inr,
            compatibility_issues=new_pricing.compatibility_issues,
        )

    if not ai_configured or provider is None:
        return AssistantResponse(
            ai_configured=False,
            provider=None,
            mode_used="unavailable",
            status_message=(
                "AI Design Assistant is unavailable because no AI API key is configured. "
                "Add GEMINI_API_KEY or OPENAI_API_KEY to your .env file and restart the backend to enable live LLM design suggestions."
            ),
            explanation=(
                "No external AI provider credentials were detected in the environment. "
                "MOTRÉVA never simulates AI responses; you may configure an API key or explicitly run the deterministic Catalog Rule Matcher."
            ),
            proposed_options={},
            proposed_accessories=[],
            price_delta_inr=0.0,
            estimated_total_inr=0.0,
            compatibility_issues=[],
        )

    try:
        llm_data = await _call_llm_for_options(provider, prompt, vehicle, compatible_opts)
        if not llm_data:
            raise RuntimeError("Empty response from AI provider")
        valid_codes = {o.option_code for o in compatible_opts}
        proposed = dict(current_options)
        for sub, code in (llm_data.get("selected_options") or {}).items():
            if code in valid_codes:
                proposed[sub] = code
        accessories = [c for c in (llm_data.get("selected_accessories") or []) if c in valid_codes]
        base_pricing = validate_and_price_configuration(db, vehicle_slug, current_options, [])
        new_pricing = validate_and_price_configuration(db, vehicle_slug, proposed, accessories)
        return AssistantResponse(
            ai_configured=True,
            provider=provider,
            mode_used=f"llm:{provider}",
            status_message=f"Connected to {provider.upper()} design consultant.",
            explanation=str(llm_data.get("explanation") or "Proposed bespoke MOTRÉVA specification."),
            proposed_options=proposed,
            proposed_accessories=accessories,
            price_delta_inr=new_pricing.total_inr - base_pricing.total_inr,
            estimated_total_inr=new_pricing.total_inr,
            compatibility_issues=new_pricing.compatibility_issues,
        )
    except Exception as exc:
        return AssistantResponse(
            ai_configured=True,
            provider=provider,
            mode_used="error",
            status_message=f"AI provider ({provider}) request failed: {exc}",
            explanation="Unable to reach the configured AI provider. Verify your API key and network connectivity.",
            proposed_options={},
            proposed_accessories=[],
            price_delta_inr=0.0,
            estimated_total_inr=0.0,
            compatibility_issues=[],
        )
