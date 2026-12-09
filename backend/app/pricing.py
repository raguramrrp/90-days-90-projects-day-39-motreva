from __future__ import annotations

from typing import Optional
from sqlalchemy.orm import Session, joinedload

from .config import get_settings
from .models import (
    CompatibilityRule,
    CustomizationOption,
    OptionPrice,
    Vehicle,
    VehicleVariant,
)
from .schemas import PricedItemOut, PricingBreakdownOut

CURRENCY_RATES: dict[str, float] = {
    "INR": 1.0,
    "USD": 0.0119,
    "EUR": 0.0110,
    "GBP": 0.0094,
}


def get_currency_rate(currency: str) -> float:
    return CURRENCY_RATES.get(currency.upper(), 1.0)


def validate_and_price_configuration(
    db: Session,
    vehicle_slug: str,
    selected_options: dict[str, str],
    selected_accessories: list[str],
    variant_id: Optional[int] = None,
    currency: str = "INR",
    include_tax: bool = False,
) -> PricingBreakdownOut:
    """
    Authoritative backend pricing and compatibility validation engine.
    Never trusts client-side prices or compatibility flags.
    """
    settings = get_settings()
    vehicle = (
        db.query(Vehicle)
        .options(joinedload(Vehicle.variants))
        .filter(Vehicle.slug == vehicle_slug)
        .first()
    )
    if vehicle is None:
        raise ValueError(f"Unknown vehicle '{vehicle_slug}'")

    # Resolve variant
    variant: Optional[VehicleVariant] = None
    if variant_id is not None:
        variant = next((v for v in vehicle.variants if v.id == variant_id), None)
    if variant is None:
        variant = next((v for v in vehicle.variants if v.is_default), vehicle.variants[0] if vehicle.variants else None)

    variant_delta = float(variant.price_delta_inr) if variant else 0.0
    variant_name = variant.name if variant else "Standard"

    # Gather all requested option codes
    requested_codes: list[str] = [code for code in selected_options.values() if code]
    for acc_code in selected_accessories:
        if acc_code and acc_code not in requested_codes:
            requested_codes.append(acc_code)

    options = (
        db.query(CustomizationOption)
        .options(joinedload(CustomizationOption.category))
        .filter(CustomizationOption.option_code.in_(requested_codes))
        .all()
        if requested_codes
        else []
    )
    option_by_code: dict[str, CustomizationOption] = {o.option_code: o for o in options}

    # Vehicle-specific price overrides
    overrides = (
        db.query(OptionPrice)
        .filter(OptionPrice.vehicle_id == vehicle.id)
        .all()
    )
    override_by_opt_id = {ov.option_id: ov for ov in overrides}

    issues: list[str] = []
    for code in requested_codes:
        opt = option_by_code.get(code)
        if opt is None:
            issues.append(f"Unknown customization option '{code}'.")
            continue
        if not opt.is_available:
            issues.append(f"Option '{opt.name}' is currently unavailable.")
        if opt.vehicle_categories_json:
            allowed_cats = [c.lower() for c in opt.vehicle_categories_json]
            if vehicle.category.lower() not in allowed_cats:
                issues.append(
                    f"Option '{opt.name}' is not compatible with {vehicle.category} models."
                )

    # Check compatibility rules (requires / excludes)
    rules = db.query(CompatibilityRule).filter(CompatibilityRule.is_active.is_(True)).all()
    requested_set = set(requested_codes)
    auto_reqs: list[str] = []
    for rule in rules:
        if rule.source_option_code in requested_set:
            if rule.rule_type == "excludes" and rule.target_option_code in requested_set:
                issues.append(rule.message)
            elif rule.rule_type == "requires" and rule.target_option_code not in requested_set:
                issues.append(rule.message)
                auto_reqs.append(rule.target_option_code)

    # Compute itemized pricing
    priced_items: list[PricedItemOut] = []
    options_total = 0.0
    accessories_total = 0.0
    total_discount = 0.0

    for code in requested_codes:
        opt = option_by_code.get(code)
        if opt is None:
            continue
        ov = override_by_opt_id.get(opt.id)
        unit_price = float(ov.price_inr) if ov else float(opt.price_inr)
        discount = float(ov.discount_inr) if ov else 0.0
        net_price = max(0.0, unit_price - discount)
        cat_slug = opt.category.slug if opt.category else "general"
        group_name = opt.category.group_name if opt.category else "exterior"

        if group_name == "accessories":
            accessories_total += net_price
        else:
            options_total += net_price
        total_discount += discount

        priced_items.append(
            PricedItemOut(
                option_code=opt.option_code,
                name=opt.name,
                category_slug=cat_slug,
                sub_category=opt.sub_category,
                price_inr=unit_price,
                discount_inr=discount,
                net_price_inr=net_price,
            )
        )

    base_inr = float(vehicle.base_price_inr) + variant_delta
    subtotal = base_inr + options_total + accessories_total
    tax_inr = round(subtotal * (settings.TAX_RATE_PERCENT / 100.0), 2) if include_tax else 0.0
    total_with_tax = subtotal + tax_inr

    return PricingBreakdownOut(
        vehicle_slug=vehicle.slug,
        vehicle_name=vehicle.name,
        variant_id=variant.id if variant else None,
        variant_name=variant_name,
        currency=currency.upper(),
        currency_rate=get_currency_rate(currency),
        base_price_inr=float(vehicle.base_price_inr),
        variant_delta_inr=variant_delta,
        options_price_inr=options_total,
        accessories_price_inr=accessories_total,
        discount_inr=total_discount,
        subtotal_inr=subtotal,
        tax_inr=tax_inr,
        total_inr=subtotal,
        display_total_inr=total_with_tax if include_tax else subtotal,
        items=priced_items,
        compatibility_valid=len(issues) == 0,
        compatibility_issues=issues,
        auto_applied_requirements=auto_reqs,
    )
