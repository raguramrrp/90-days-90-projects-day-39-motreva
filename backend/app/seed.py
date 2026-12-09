from __future__ import annotations

import json
import struct
import uuid
from pathlib import Path
from typing import Any

from sqlalchemy.orm import Session

from .auth import hash_password
from .config import get_settings
from .models import (
    Asset3D,
    CompatibilityRule,
    ConfigurationItem,
    ConfigurationSnapshot,
    CustomizationCategory,
    CustomizationOption,
    ModelComponent,
    Role,
    SavedConfiguration,
    User,
    UserPreference,
    Vehicle,
    VehicleSpecification,
    VehicleVariant,
)
from .pricing import validate_and_price_configuration


def _inspect_glb_nodes(glb_path: Path) -> list[str]:
    if not glb_path.exists():
        return []
    try:
        raw = glb_path.read_bytes()
        if raw[:4] != b"glTF":
            return []
        chunk_len = struct.unpack("<I", raw[12:16])[0]
        gltf = json.loads(raw[20 : 20 + chunk_len].decode("utf-8"))
        named = [n["name"] for n in gltf.get("nodes", []) if n.get("name")]
        return named if named else [m["name"] for m in gltf.get("meshes", []) if m.get("name")]
    except Exception:
        return []


def seed_database(db: Session) -> None:
    settings = get_settings()

    # 1. Roles
    role_map: dict[str, Role] = {}
    for rname, rdesc in (
        ("customer", "MOTRÉVA showroom customer"),
        ("admin", "MOTRÉVA catalogue & 3D asset administrator"),
    ):
        role = db.query(Role).filter(Role.name == rname).first()
        if not role:
            role = Role(name=rname, description=rdesc)
            db.add(role)
            db.flush()
        role_map[rname] = role

    # 2. Users
    demo_user = db.query(User).filter(User.email == settings.DEMO_USER_EMAIL).first()
    if not demo_user:
        demo_user = User(
            email=settings.DEMO_USER_EMAIL,
            full_name="Aarav Mehta",
            password_hash=hash_password(settings.DEMO_USER_PASSWORD),
            role_id=role_map["customer"].id,
        )
        db.add(demo_user)
        db.flush()
        db.add(UserPreference(user_id=demo_user.id, currency="INR", render_quality="high", auto_rotate=False))

    admin_user = db.query(User).filter(User.email == settings.ADMIN_EMAIL).first()
    if not admin_user:
        admin_user = User(
            email=settings.ADMIN_EMAIL,
            full_name="Elena Vance (Curator)",
            password_hash=hash_password(settings.ADMIN_PASSWORD),
            role_id=role_map["admin"].id,
        )
        db.add(admin_user)
        db.flush()
        db.add(UserPreference(user_id=admin_user.id, currency="INR", render_quality="high", auto_rotate=False))

    # 3. Vehicles, Variants, Specs & 3D Assets
    if db.query(Vehicle).count() == 0:
        vehicles_data: list[dict[str, Any]] = [
            {
                "slug": "aurelia-gt",
                "name": "MOTRÉVA Aurelia GT",
                "category": "SUV",
                "tagline": "Grand Tourer Luxury Performance SUV",
                "description": (
                    "Crafted for effortless continental touring, the Aurelia GT pairs muscular architectural "
                    "proportions with a hushed hand-stitched cabin and adaptive air suspension."
                ),
                "base_price_inr": 1890000.0,
                "hero_badge": "Grand Tourer",
                "variants": [
                    ("Aurelia GT Touring", "3.0L Inline-6 Mild Hybrid", 380, 540, "5.2 s", "12.8 km/l", "AWD", 0.0, True),
                    ("Aurelia GT V8 Atelier", "4.0L Twin-Turbo V8", 525, 720, "4.1 s", "9.6 km/l", "AWD", 390000.0, False),
                ],
                "specs": [
                    ("Dimensions", "Length × Width × Height", "4,920 × 2,000 × 1,680 mm"),
                    ("Dimensions", "Wheelbase", "2,960 mm"),
                    ("Chassis", "Suspension", "Dual-Chamber Adaptive Air"),
                    ("Chassis", "Braking System", "390mm Ventilated / Optional Ceramic"),
                    ("Cabin", "Seating Capacity", "5 Adults — Nappa Atelier"),
                    ("Cabin", "Luggage Volume", "640 L / 1,720 L Folded"),
                ],
                "license_info": "CC-BY-4.0 — DevPoly3D (body/cabin) & Eric Chadwick / DGG (3D wheels, perforated rotors & calipers)",
                "camera_presets": {
                    "three_quarter": {"pos": [4.65, 1.62, 5.15], "target": [0, 0.50, 0]},
                    "front": {"pos": [0.0, 1.18, 5.15], "target": [0, 0.62, 0]},
                    "side": {"pos": [5.45, 1.28, 0.0], "target": [0, 0.62, 0]},
                    "rear": {"pos": [-2.85, 1.50, -4.95], "target": [0, 0.62, 0]},
                    "top": {"pos": [0.01, 6.2, 0.45], "target": [0, 0.50, 0]},
                    "interior": {"pos": [0.0, 1.32, -0.58], "target": [-0.10, 0.92, 0.72]},
                    "detail": {"pos": [2.10, 0.54, 1.48], "target": [0.68, 0.40, 1.48]},
                },
            },
            {
                "slug": "sovereign-s1",
                "name": "MOTRÉVA Sovereign GT",
                "category": "Sports",
                "tagline": "Mid-Engine Carbon-Aero Grand Tourer",
                "description": (
                    "Sculpted aerodynamic bodywork, forged multi-spoke alloys, front splitters, and "
                    "carbon-clad twin cockpit define the flagship Sovereign GT."
                ),
                "base_price_inr": 2150000.0,
                "hero_badge": "Flagship GT",
                "license_info": "CC-BY-4.0 — Pitstop 3D - Euro (Sketchfab)",
                "variants": [
                    ("Sovereign GT Standard", "4.2L V8 Naturally Aspirated", 460, 520, "4.1 s", "11.2 km/l", "RWD", 0.0, True),
                    ("Sovereign GT Atelier Spec", "5.0L Twin-Turbo V8", 615, 760, "3.3 s", "9.4 km/l", "AWD", 480000.0, False),
                ],
                "specs": [
                    ("Dimensions", "Length × Width × Height", "4,610 × 1,920 × 1,170 mm"),
                    ("Dimensions", "Wheelbase", "2,730 mm"),
                    ("Chassis", "Drag Coefficient", "0.28 Cd Active Aero"),
                    ("Cabin", "Seating", "Carbon Shell Bucket Seats"),
                ],
                "camera_presets": {
                    "three_quarter": {"pos": [4.35, 1.42, 4.75], "target": [0, 0.44, 0]},
                    "front": {"pos": [0.0, 1.05, 5.05], "target": [0, 0.48, 0]},
                    "side": {"pos": [5.25, 1.12, 0.0], "target": [0, 0.48, 0]},
                    "rear": {"pos": [-2.75, 1.32, -4.75], "target": [0, 0.48, 0]},
                    "top": {"pos": [0.01, 5.8, 0.45], "target": [0, 0.42, 0]},
                    "interior": {"pos": [-0.38, 0.85, -0.04], "target": [-0.22, 0.64, 0.82]},
                    "detail": {"pos": [2.05, 0.46, 1.42], "target": [0.68, 0.36, 1.42]},
                },
            },
            {
                "slug": "veloce-r",
                "name": "MOTRÉVA Veloce R",
                "category": "Coupe",
                "tagline": "Lightweight Track-Bred Mid-Engine Coupe",
                "description": (
                    "Engineered around a low center of gravity with fixed swan-neck rear downforce, drilled brakes, "
                    "and an Alcantara & carbon analog cockpit."
                ),
                "base_price_inr": 2680000.0,
                "hero_badge": "Track Coupe",
                "license_info": "CC-BY-4.0 — TorresVisuals (Sketchfab)",
                "variants": [
                    ("Veloce R GT", "4.0L Flat-6 Atmospheric", 500, 560, "3.4 s", "9.8 km/l", "RWD", 0.0, True),
                    ("Veloce R Corsa", "4.0L Track Spec", 590, 660, "2.9 s", "8.7 km/l", "RWD", 550000.0, False),
                ],
                "specs": [
                    ("Dimensions", "Length × Width × Height", "4,450 × 1,980 × 1,270 mm"),
                    ("Dimensions", "Wheelbase", "2,484 mm"),
                    ("Chassis", "Weight Distribution", "47:53 Mid-Mounted"),
                    ("Chassis", "Top Speed", "318 km/h"),
                ],
                "camera_presets": {
                    "three_quarter": {"pos": [4.25, 1.45, 4.55], "target": [0, 0.46, 0]},
                    "front": {"pos": [0.0, 1.05, 4.95], "target": [0, 0.50, 0]},
                    "side": {"pos": [5.15, 1.12, 0.0], "target": [0, 0.50, 0]},
                    "rear": {"pos": [-2.70, 1.34, -4.65], "target": [0, 0.50, 0]},
                    "top": {"pos": [0.01, 5.6, 0.40], "target": [0, 0.40, 0]},
                    "interior": {"pos": [0.32, 0.88, -0.05], "target": [0.22, 0.72, 0.75]},
                    "detail": {"pos": [2.05, 0.46, 1.24], "target": [0.68, 0.36, 1.24]},
                },
            },
            {
                "slug": "eon-ev",
                "name": "MOTRÉVA Eon EV",
                "category": "Electric",
                "tagline": "Silent Dual-Motor Electric Concept Fastback",
                "description": (
                    "800-volt solid-state architecture meets flowing aerodynamic bodywork, perforated ceramic brakes, "
                    "and a central driver-focused glass cockpit."
                ),
                "base_price_inr": 1980000.0,
                "hero_badge": "Pure Electric",
                "license_info": "CC-BY-4.0 — Eric Chadwick (Darmstadt Graphics Group GmbH) & Unity Fan (Khronos)",
                "variants": [
                    ("Eon EV Dual Motor", "102 kWh Dual PMSM", 476, 710, "3.9 s", "610 km WLTP", "AWD", 0.0, True),
                    ("Eon EV Tri-Motor Apex", "118 kWh Tri-Motor", 680, 960, "2.8 s", "565 km WLTP", "AWD", 420000.0, False),
                ],
                "specs": [
                    ("Dimensions", "Length × Width × Height", "4,600 × 2,040 × 1,210 mm"),
                    ("Powertrain", "DC Fast Charging", "350 kW (10–80% in 18 min)"),
                    ("Powertrain", "Battery Architecture", "800V Silicon Carbide"),
                ],
                "camera_presets": {
                    "three_quarter": {"pos": [4.40, 1.48, 4.70], "target": [0, 0.46, 0]},
                    "front": {"pos": [0.0, 1.05, 5.05], "target": [0, 0.50, 0]},
                    "side": {"pos": [5.35, 1.14, 0.0], "target": [0, 0.50, 0]},
                    "rear": {"pos": [-2.75, 1.36, -4.75], "target": [0, 0.50, 0]},
                    "top": {"pos": [0.01, 5.9, 0.45], "target": [0, 0.42, 0]},
                    "interior": {"pos": [0.0, 0.86, 0.05], "target": [0.0, 0.68, 0.95]},
                    "detail": {"pos": [2.25, 0.52, 1.32], "target": [0.85, 0.40, 1.32]},
                },
            },
            {
                "slug": "urbania-h",
                "name": "MOTRÉVA Aurelia Spider",
                "category": "Roadster",
                "tagline": "Open-Top V8 Grand Touring Roadster",
                "description": (
                    "Sculpted open-air aerodynamics with hand-stitched full-grain leather, five-twin-spoke alloys, "
                    "and carbon-accented driver controls."
                ),
                "base_price_inr": 2340000.0,
                "hero_badge": "Open Roadster",
                "license_info": "CC-BY-4.0 — vicent091036 (Sketchfab / mrdoob three.js)",
                "variants": [
                    ("Aurelia Spider GT", "4.5L Atmospheric V8", 570, 540, "3.4 s", "9.2 km/l", "RWD", 0.0, True),
                    ("Aurelia Spider Atelier", "4.5L Track Carbon Spec", 605, 565, "3.0 s", "8.6 km/l", "RWD", 390000.0, False),
                ],
                "specs": [
                    ("Dimensions", "Length × Width × Height", "4,530 × 1,940 × 1,210 mm"),
                    ("Dimensions", "Wheelbase", "2,650 mm"),
                    ("Chassis", "Roof Mechanism", "Retractable Aero Tonneau"),
                ],
                "camera_presets": {
                    "three_quarter": {"pos": [4.35, 1.46, 4.65], "target": [0, 0.44, 0]},
                    "front": {"pos": [0.0, 1.02, 4.95], "target": [0, 0.48, 0]},
                    "side": {"pos": [5.20, 1.10, 0.0], "target": [0, 0.48, 0]},
                    "rear": {"pos": [-2.70, 1.35, -4.65], "target": [0, 0.48, 0]},
                    "top": {"pos": [0.01, 5.7, 0.40], "target": [0, 0.40, 0]},
                    "interior": {"pos": [0.34, 0.88, -0.06], "target": [0.28, 0.70, 0.65]},
                    "detail": {"pos": [2.05, 0.46, 1.26], "target": [0.75, 0.36, 1.26]},
                },
            },
        ]

        for vdata in vehicles_data:
            v = Vehicle(
                slug=vdata["slug"],
                name=vdata["name"],
                category=vdata["category"],
                tagline=vdata["tagline"],
                description=vdata["description"],
                base_price_inr=vdata["base_price_inr"],
                hero_badge=vdata["hero_badge"],
                is_published=True,
            )
            db.add(v)
            db.flush()

            for var in vdata["variants"]:
                db.add(
                    VehicleVariant(
                        vehicle_id=v.id,
                        name=var[0],
                        powertrain=var[1],
                        power_hp=var[2],
                        torque_nm=var[3],
                        zero_to_hundred=var[4],
                        range_or_mileage=var[5],
                        drivetrain=var[6],
                        price_delta_inr=var[7],
                        is_default=var[8],
                    )
                )

            for grp, key, val in vdata["specs"]:
                db.add(VehicleSpecification(vehicle_id=v.id, spec_group=grp, spec_key=key, spec_value=val))

            glb_file = settings.models_dir / f"{v.slug}.glb"
            nodes = _inspect_glb_nodes(glb_file)
            asset = Asset3D(
                vehicle_id=v.id,
                version="2.0.0",
                file_path=f"/assets/models/{v.slug}.glb",
                format="glb",
                license_info=vdata.get("license_info", "CC-BY-4.0 Verified Automotive Model"),
                node_count=len(nodes),
                hierarchy_json=nodes,
                camera_presets_json=vdata["camera_presets"],
                is_active=True,
            )
            db.add(asset)
            db.flush()

            # Register real GLB nodes + semantic core component mappings for admin validation
            semantic_nodes: dict[str, tuple[str, str]] = {
                "body_shell": (nodes[0] if nodes else "body_shell", "paint"),
                "bonnet": ("BodyHood" if "BodyHood" in nodes else (nodes[1] if len(nodes) > 1 else "bonnet"), "paint"),
                "roof": ("BodyRoofPanel" if "BodyRoofPanel" in nodes else (nodes[2] if len(nodes) > 2 else "roof"), "paint"),
                "front_bumper": ("Cube.005_Bumper_0" if "Cube.005_Bumper_0" in nodes else (nodes[3] if len(nodes) > 3 else "front_bumper"), "component"),
                "rear_bumper": ("Plane.061__0" if "Plane.061__0" in nodes else (nodes[4] if len(nodes) > 4 else "rear_bumper"), "component"),
                "front_grille": ("grills" if "grills" in nodes else (nodes[5] if len(nodes) > 5 else "front_grille"), "component"),
                "wheel_fl": ("wheel_fl" if "wheel_fl" in nodes else "wheel_fl", "component"),
                "wheel_fr": ("wheel_fr" if "wheel_fr" in nodes else "wheel_fr", "component"),
                "wheel_rl": ("wheel_rl" if "wheel_rl" in nodes else "wheel_rl", "component"),
                "wheel_rr": ("wheel_rr" if "wheel_rr" in nodes else "wheel_rr", "component"),
                "interior_seats": ("Cube.001_Seats_0" if "Cube.001_Seats_0" in nodes else (nodes[6] if len(nodes) > 6 else "interior_seats"), "component"),
                "dashboard": ("InteriorDashMid" if "InteriorDashMid" in nodes else (nodes[7] if len(nodes) > 7 else "dashboard"), "component"),
                "steering_wheel": ("steering_wheel" if "steering_wheel" in nodes else (nodes[8] if len(nodes) > 8 else "steering_wheel"), "component"),
            }
            registered_ids: set[str] = set()
            for comp_id, (real_node, slot) in semantic_nodes.items():
                registered_ids.add(comp_id)
                db.add(
                    ModelComponent(
                        asset_id=asset.id,
                        component_id=comp_id,
                        node_name=real_node,
                        display_name=f"{comp_id.replace('_', ' ').title()} ({real_node})",
                        material_slot=slot,
                        is_required=True,
                    )
                )
            for node_name in nodes[:40]:
                if node_name in registered_ids:
                    continue
                registered_ids.add(node_name)
                db.add(
                    ModelComponent(
                        asset_id=asset.id,
                        component_id=node_name,
                        node_name=node_name,
                        display_name=node_name.replace("_", " ").title(),
                        material_slot="paint" if "paint" in node_name.lower() or "body" in node_name.lower() else "component",
                        is_required=False,
                    )
                )

    # 4. Categories & Options
    if db.query(CustomizationCategory).count() == 0:
        cats_seed = [
            ("exterior", "Exterior", "exterior", 1, "car"),
            ("interior", "Interior", "interior", 2, "armchair"),
            ("wheels", "Wheels", "wheels", 3, "disc"),
            ("accessories", "Accessories", "accessories", 4, "puzzle"),
            ("details", "Details", "details", 5, "gem"),
        ]
        cat_map: dict[str, CustomizationCategory] = {}
        for slug, name, grp, order, icon in cats_seed:
            c = CustomizationCategory(slug=slug, name=name, group_name=grp, sort_order=order, icon_name=icon)
            db.add(c)
            db.flush()
            cat_map[slug] = c

        # Helper to insert option
        def add_opt(
            code: str,
            cat_slug: str,
            sub: str,
            name: str,
            price: float,
            desc: str = "",
            hex_color: str | None = None,
            params: dict | None = None,
            targets: list[str] | None = None,
            vcats: list[str] | None = None,
            default: bool = False,
        ) -> None:
            db.add(
                CustomizationOption(
                    option_code=code,
                    category_id=cat_map[cat_slug].id,
                    sub_category=sub,
                    name=name,
                    description=desc,
                    price_inr=price,
                    preview_hex=hex_color,
                    material_params_json=params or {},
                    component_targets_json=targets or [],
                    vehicle_categories_json=vcats or [],
                    is_available=True,
                    is_default=default,
                )
            )

        paint_targets = ["body_shell", "bonnet", "roof", "front_bumper", "rear_bumper", "doors_front", "doors_rear", "side_mirrors"]

        # Exterior -> Paint (9 Swatches matching reference grid!)
        add_opt("paint_cosmic_black", "exterior", "paint", "Cosmic Black Metallic", 25000, "Deep obsidian mica with fine metallic flake.", "#1c1f24", {"color": "#1d2026", "metalness": 0.78, "roughness": 0.18, "clearcoat": 1.0}, paint_targets, default=True)
        add_opt("paint_titanium_silver", "exterior", "paint", "Titanium Silver", 0, "Liquid mercury metallic finish.", "#9aa1ab", {"color": "#a2a8b2", "metalness": 0.85, "roughness": 0.20, "clearcoat": 1.0}, paint_targets)
        add_opt("paint_ivory_pearl", "exterior", "paint", "Ivory Pearl", 20000, "Warm tri-coat architectural pearl.", "#ebe7de", {"color": "#ece8df", "metalness": 0.25, "roughness": 0.14, "clearcoat": 1.0}, paint_targets)
        add_opt("paint_crimson_velvet", "exterior", "paint", "Crimson Velvet", 35000, "Deep ruby multi-layer lacquer.", "#7e121b", {"color": "#82141e", "metalness": 0.62, "roughness": 0.16, "clearcoat": 1.0}, paint_targets)
        add_opt("paint_midnight_sapphire", "exterior", "paint", "Midnight Sapphire", 28000, "Abyssal cobalt metallic.", "#142648", {"color": "#142648", "metalness": 0.72, "roughness": 0.18, "clearcoat": 1.0}, paint_targets)
        add_opt("paint_emerald_british", "exterior", "paint", "Emerald British", 32000, "Heritage racing emerald.", "#103227", {"color": "#103227", "metalness": 0.65, "roughness": 0.18, "clearcoat": 1.0}, paint_targets)
        add_opt("paint_champagne_bronze", "exterior", "paint", "Champagne Bronze", 42000, "Signature MOTRÉVA warm bronze metallic.", "#a88454", {"color": "#b28c5a", "metalness": 0.82, "roughness": 0.20, "clearcoat": 1.0}, paint_targets)
        add_opt("paint_amethyst_dusk", "exterior", "paint", "Amethyst Dusk", 45000, "Bespoke twilight plum metallic.", "#3a1e47", {"color": "#3c1f4a", "metalness": 0.70, "roughness": 0.18, "clearcoat": 1.0}, paint_targets)
        add_opt("paint_obsidian_stealth", "exterior", "paint", "Obsidian Graphite", 18000, "Dark charcoal architectural grey.", "#2c2f35", {"color": "#2c2f35", "metalness": 0.60, "roughness": 0.24, "clearcoat": 0.9}, paint_targets)

        # Exterior -> Finish
        add_opt("finish_gloss", "exterior", "finish", "High-Gloss Clearcoat", 0, "Mirror-depth wet lacquer.", "#d8dce2", {"roughness": 0.16, "clearcoat": 1.0, "clearcoatRoughness": 0.04}, paint_targets, default=True)
        add_opt("finish_metallic", "exterior", "finish", "Deep Metallic Flake", 12000, "Enhanced metallic pigment depth.", "#88909c", {"metalness": 0.88, "roughness": 0.22, "clearcoat": 0.95}, paint_targets)
        add_opt("finish_satin", "exterior", "finish", "Atelier Satin", 28000, "Low-sheen architectural satin.", "#555a63", {"metalness": 0.65, "roughness": 0.42, "clearcoat": 0.35}, paint_targets)
        add_opt("finish_matte", "exterior", "finish", "Stealth Matte", 38000, "Velvety zero-glare matte lacquer.", "#2b2d32", {"metalness": 0.35, "roughness": 0.68, "clearcoat": 0.08}, paint_targets)
        add_opt("finish_brushed", "exterior", "finish", "Brushed Liquid Metal", 48000, "Anisotropic brushed aluminium look.", "#b4b8bf", {"metalness": 0.96, "roughness": 0.30, "clearcoat": 0.25}, paint_targets)

        # Exterior -> Wrap & Protection
        add_opt("wrap_none", "exterior", "wrap", "Factory Lacquer Only", 0, "No vinyl wrap applied.", "#202226", {"wrap": "none"}, paint_targets, default=True)
        add_opt("wrap_carbon_bonnet", "exterior", "wrap", "Twill Carbon Bonnet & Aero", 45000, "Woven carbon-fibre bonnet & trim wrap.", "#1f2124", {"wrap": "carbon", "color": "#1a1c1f", "roughness": 0.32, "metalness": 0.3}, ["bonnet", "front_splitter", "rear_diffuser"])
        add_opt("wrap_twotone_bronze", "exterior", "wrap", "Two-Tone Champagne Roof", 36000, "Contrasting champagne bronze upper cabin.", "#b48c58", {"wrap": "two_tone", "color": "#b48c58", "metalness": 0.84, "roughness": 0.20}, ["roof"])
        add_opt("wrap_racing_stripe", "exterior", "wrap", "Motorsport Bronze Accent", 29000, "Aero splitter & side-skirt bronze stripe.", "#c99b58", {"wrap": "accent", "color": "#c99b58", "metalness": 0.85, "roughness": 0.25}, ["front_splitter", "side_skirts"])

        add_opt("ppf_none", "exterior", "protection", "Standard Wax Sealant", 0, "Factory delivery finish.", "#888c94", {"ppf": "none"}, paint_targets, default=True)
        add_opt("ppf_gloss", "exterior", "protection", "Self-Healing Gloss PPF", 32000, "Full-body 8-mil transparent protective film.", "#e6ebf0", {"ppf": "gloss", "clearcoat": 1.0, "clearcoatRoughness": 0.02}, paint_targets)
        add_opt("ppf_stealth", "exterior", "protection", "Stealth Matte PPF", 46000, "Converts any paint to protected satin stealth.", "#3d4047", {"ppf": "stealth", "roughness": 0.56, "clearcoat": 0.15}, paint_targets)

        # Exterior -> Body Kit, Lighting, Roof
        aero_targets = ["front_splitter", "side_skirts", "rear_diffuser", "rear_spoiler", "front_grille"]
        add_opt("bodykit_atelier", "exterior", "body_kit", "Atelier Standard Body", 0, "Clean sculpted factory bodywork.", "#4a4d54", {"scale": 1.0, "color": "#26282c"}, aero_targets, default=True)
        add_opt("bodykit_sport_aero", "exterior", "body_kit", "Sport Aero Package", 35000, "Extended gloss-black splitter, skirts & wing.", "#1a1c20", {"scale": 1.08, "color": "#15171a", "roughness": 0.18}, aero_targets)
        add_opt("bodykit_carbon_pro", "exterior", "body_kit", "Exposed Carbon Aero Kit", 78000, "Motorsport-grade twill carbon aero suite.", "#2b2d31", {"scale": 1.12, "carbon": True, "color": "#1d1f23", "roughness": 0.28}, aero_targets)

        add_opt("light_matrix_5500k", "exterior", "lighting", "Matrix LED (5500K Daylight)", 0, "Adaptive multi-beam LED headlamps.", "#eef4ff", {"emissive": "#eef4ff", "intensity": 1.8}, ["headlights", "fog_lights"], default=True)
        add_opt("light_laser_6000k", "exterior", "lighting", "Crystal Laser LED (6000K)", 24000, "High-output crisp ice-white laser projectors.", "#d8ecff", {"emissive": "#cce6ff", "intensity": 2.6}, ["headlights", "fog_lights"])
        add_opt("light_shadowline", "exterior", "lighting", "Smoked Shadowline Optics", 18000, "Darkened internal bezel with amber DRL signature.", "#e6b870", {"emissive": "#ffd894", "intensity": 2.0}, ["headlights", "taillights"])

        add_opt("roof_standard", "exterior", "roof_options", "Body-Colour Sculpted Roof", 0, "Flush painted metal roof.", "#303339", {"pano": False, "rails": False}, ["roof", "roof_panoramic_glass", "roof_rails"], default=True)
        add_opt("roof_panoramic", "exterior", "roof_options", "Panoramic Sky Glass Roof", 42000, "Acoustic tinted panoramic glass with rails.", "#141a22", {"pano": True, "rails": True}, ["roof_panoramic_glass", "roof_rails"])
        add_opt("roof_black_contrast", "exterior", "roof_options", "Obsidian Contrast + Glass", 52000, "Gloss black roof arch with panoramic glass.", "#111215", {"pano": True, "rails": True, "roofColor": "#111317"}, ["roof", "roof_panoramic_glass", "roof_rails"])

        # Wheels, Finishes, Tyres, Brakes
        wheel_targets = ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"]
        tyre_targets = ["tyre_fl", "tyre_fr", "tyre_rl", "tyre_rr"]
        caliper_targets = ["brake_caliper_fl", "brake_caliper_fr", "brake_caliper_rl", "brake_caliper_rr"]
        disc_targets = ["brake_disc_fl", "brake_disc_fr", "brake_disc_rl", "brake_disc_rr"]

        add_opt("wheel_classic_19", "wheels", "wheel_design", "19\" Classic Multi-Spoke", 0, "19×8.5J cast alloy touring wheels.", "#9aa0a8", {"sizeInch": 19, "scale": 0.94, "spokeStyle": "multi"}, wheel_targets, default=True)
        add_opt("wheel_twin5_20", "wheels", "wheel_design", "20\" 5-Twin-Spoke Forged", 28000, "20×9.0J lightweight forged twin-spoke.", "#45484f", {"sizeInch": 20, "scale": 0.98, "spokeStyle": "twin5"}, wheel_targets)
        add_opt("wheel_y_spoke_21", "wheels", "wheel_design", "21\" Y-Spoke Motorsport", 48000, "21×9.5J flow-formed Y-spoke forged alloy.", "#24272c", {"sizeInch": 21, "scale": 1.02, "spokeStyle": "yspoke"}, wheel_targets)
        add_opt("wheel_turbine_22", "wheels", "wheel_design", "22\" Turbine Forged", 68000, "22×10.0J directional turbine flagship wheels.", "#181a1e", {"sizeInch": 22, "scale": 1.06, "spokeStyle": "turbine"}, wheel_targets)
        add_opt("wheel_aero_21", "wheels", "wheel_design", "21\" Aero Blade Forged", 44000, "21×9.0J low-drag aerodynamic blade alloy.", "#757b84", {"sizeInch": 21, "scale": 1.01, "spokeStyle": "aero"}, wheel_targets)

        add_opt("wfinish_gloss_black", "wheels", "wheel_finish", "Gloss Black", 12000, "Deep piano-black powder coat.", "#15171a", {"color": "#16181c", "metalness": 0.85, "roughness": 0.16}, wheel_targets, default=True)
        add_opt("wfinish_matte_black", "wheels", "wheel_finish", "Matte Stealth Black", 14000, "Satin-matte stealth wheel finish.", "#232529", {"color": "#24262a", "metalness": 0.55, "roughness": 0.58}, wheel_targets)
        add_opt("wfinish_diamond_silver", "wheels", "wheel_finish", "Diamond-Cut Silver", 0, "CNC-machined bright alloy face.", "#c4c8ce", {"color": "#c6cbd2", "metalness": 0.96, "roughness": 0.14}, wheel_targets)
        add_opt("wfinish_gunmetal", "wheels", "wheel_finish", "Titanium Gunmetal", 10000, "Dark anthracite metallic finish.", "#555a62", {"color": "#585d66", "metalness": 0.90, "roughness": 0.22}, wheel_targets)
        add_opt("wfinish_bronze", "wheels", "wheel_finish", "Satin Champagne Bronze", 22000, "Bespoke warm bronze forged finish.", "#a48252", {"color": "#a88656", "metalness": 0.88, "roughness": 0.26}, wheel_targets)

        add_opt("tyre_255_50_r19", "wheels", "tyre", "255/50 R19 Grand Touring", 0, "Comfort acoustic touring rubber.", "#202225", {"profileScale": 1.02, "roughness": 0.88}, tyre_targets, default=True)
        add_opt("tyre_275_45_r20", "wheels", "tyre", "275/45 R20 All-Season Sport", 12000, "Balanced all-weather grip compound.", "#1c1e21", {"profileScale": 1.0, "roughness": 0.84}, tyre_targets)
        add_opt("tyre_275_40_r21", "wheels", "tyre", "275/40 R21 Ultra-High Performance", 22000, "Low-profile performance summer compound.", "#191b1e", {"profileScale": 0.98, "roughness": 0.80}, tyre_targets)
        add_opt("tyre_285_35_r22", "wheels", "tyre", "285/35 R22 Track Pilot", 32000, "Wide-shoulder motorsport compound.", "#16181a", {"profileScale": 0.96, "roughness": 0.76}, tyre_targets)

        add_opt("caliper_rosso_red", "wheels", "caliper", "Rosso Performance Red", 14000, "6-piston high-temp crimson calipers.", "#b8141c", {"color": "#bd161f", "metalness": 0.65, "roughness": 0.24}, caliper_targets, default=True)
        add_opt("caliper_champagne_gold", "wheels", "caliper", "Champagne Ceramic Gold", 24000, "Carbon-ceramic specification gold calipers.", "#c99b58", {"color": "#c99b58", "metalness": 0.82, "roughness": 0.20}, caliper_targets)
        add_opt("caliper_obsidian", "wheels", "caliper", "Obsidian Anodized Black", 0, "Understated gloss black calipers.", "#1e2024", {"color": "#1e2024", "metalness": 0.75, "roughness": 0.28}, caliper_targets)
        add_opt("caliper_bronze", "wheels", "caliper", "Warm Atelier Bronze", 16000, "Brushed bronze performance calipers.", "#9b713e", {"color": "#9b713e", "metalness": 0.80, "roughness": 0.24}, caliper_targets)

        add_opt("disc_ventilated", "wheels", "brake_disc", "Ventilated Steel Rotors", 0, "Standard high-carbon steel discs.", "#a5a8ae", {"metalness": 0.95, "roughness": 0.28}, disc_targets, default=True)
        add_opt("disc_carbon_ceramic", "wheels", "brake_disc", "Cross-Drilled Carbon Ceramic", 65000, "410mm fade-free ceramic composite discs.", "#52555c", {"color": "#555860", "metalness": 0.68, "roughness": 0.36}, disc_targets)

        # Interior
        seat_targets = ["interior_seats", "door_trims"]
        add_opt("seat_tan_nappa", "interior", "seat_material", "Tan Nappa Full Leather", 32000, "Supple saddle-tan aniline leather upholstery.", "#a86e3e", {"color": "#a86e3e", "roughness": 0.52, "metalness": 0.04, "sheen": 0.4}, seat_targets, default=True)
        add_opt("seat_obsidian_nappa", "interior", "seat_material", "Obsidian Black Nappa", 0, "Classic charcoal-black full-grain leather.", "#222428", {"color": "#222428", "roughness": 0.50, "metalness": 0.05}, seat_targets)
        add_opt("seat_ivory_quilted", "interior", "seat_material", "Ivory Diamond-Quilted", 38000, "Soft ivory leather with quilted bolsters.", "#dfd8cc", {"color": "#dfd8cc", "roughness": 0.54, "metalness": 0.03}, seat_targets)
        add_opt("seat_cognac_alcantara", "interior", "seat_material", "Cognac & Alcantara Sport", 36000, "Grippy microsuede centers with cognac leather.", "#874e2a", {"color": "#874e2a", "roughness": 0.72, "metalness": 0.02}, seat_targets)

        add_opt("stitch_champagne", "interior", "stitching", "Champagne Contrast Piping", 8000, "Hand-stitched warm gold contrast thread.", "#e9d3ae", {"color": "#e9d3ae"}, ["interior_stitching"], default=True)
        add_opt("stitch_rosso", "interior", "stitching", "Crimson Sport Stitching", 8000, "Motorsport red contrast stitching.", "#c4222a", {"color": "#c4222a"}, ["interior_stitching"])
        add_opt("stitch_tonal", "interior", "stitching", "Tonal Graphite Stitching", 0, "Subtle tone-on-tone upholstery seams.", "#4a4d54", {"color": "#4a4d54"}, ["interior_stitching"])

        add_opt("dash_walnut_wood", "interior", "dash_trim", "Open-Pore Walnut Veneer", 18000, "Natural satin-finished European walnut.", "#593822", {"color": "#593822", "roughness": 0.36, "metalness": 0.08}, ["dashboard_trim"], default=True)
        add_opt("dash_carbon_fiber", "interior", "dash_trim", "Twill Carbon Fibre Inlay", 28000, "High-gloss woven structural carbon trim.", "#222428", {"color": "#222428", "roughness": 0.24, "metalness": 0.35}, ["dashboard_trim"])
        add_opt("dash_brushed_champagne", "interior", "dash_trim", "Brushed Champagne Alloy", 22000, "CNC-brushed warm metallic fascia.", "#b89968", {"color": "#b89968", "roughness": 0.26, "metalness": 0.88}, ["dashboard_trim"])

        add_opt("steer_nappa", "interior", "steering", "Sculpted Nappa Steering", 0, "Hand-wrapped leather rim with alloy paddles.", "#26282c", {"color": "#26282c", "roughness": 0.50}, ["steering_wheel"], default=True)
        add_opt("steer_alcantara_sport", "interior", "steering", "Alcantara Flat-Bottom + Marker", 16000, "Motorsport Alcantara grip with gold 12-o'clock ring.", "#1c1e22", {"color": "#1c1e22", "roughness": 0.82}, ["steering_wheel"])

        add_opt("ambient_champagne", "interior", "ambient_light", "Warm Champagne Glow", 0, "Signature MOTRÉVA architectural cabin glow.", "#c99b58", {"emissive": "#c99b58", "intensity": 1.6}, ["ambient_lighting"], default=True)
        add_opt("ambient_glacier", "interior", "ambient_light", "Glacier Ice Blue", 6000, "Cool crystalline night illumination.", "#5ea8ff", {"emissive": "#5ea8ff", "intensity": 1.6}, ["ambient_lighting"])
        add_opt("ambient_crimson", "interior", "ambient_light", "Crimson Dynamic", 6000, "Sport-mode red cabin light piping.", "#e03840", {"emissive": "#e03840", "intensity": 1.7}, ["ambient_lighting"])

        add_opt("mats_velvet", "interior", "floor_mats", "Deep-Pile Atelier Carpet Mats", 0, "Plush acoustic cabin floor mats.", "#1b1c1f", {"color": "#1b1c1f", "roughness": 0.92}, ["floor_mats"], default=True)
        add_opt("mats_tan_piped", "interior", "floor_mats", "Tan Leather-Bound Floor Mats", 9000, "Deep carpet with tan leather edge binding.", "#3a2c22", {"color": "#3a2c22", "roughness": 0.85}, ["floor_mats"])

        # Details
        add_opt("trim_chrome", "details", "window_trim", "Satin Brightwork Trim", 0, "Classic brushed silver daylight opening surround.", "#c2c6cc", {"color": "#c2c6cc", "metalness": 0.94, "roughness": 0.16}, ["window_trim", "door_handles", "exhaust_tips"], default=True)
        add_opt("trim_gloss_black", "details", "window_trim", "Shadowline Gloss Black", 16000, "Blacked-out window surround, handles & exhaust.", "#181a1d", {"color": "#181a1d", "metalness": 0.82, "roughness": 0.16}, ["window_trim", "door_handles", "exhaust_tips", "front_grille"])
        add_opt("trim_champagne_gold", "details", "window_trim", "Champagne Gold Atelier Pack", 28000, "Warm champagne gold window & exhaust finishers.", "#c99b58", {"color": "#c99b58", "metalness": 0.92, "roughness": 0.18}, ["window_trim", "door_handles", "exhaust_tips", "badges_emblems"])

        add_opt("glass_clear", "details", "window_tint", "Acoustic Clear Glass", 0, "UV-insulated light architectural tint.", "#1d242c", {"opacity": 0.42}, ["windscreen_rear", "windows_side"], default=True)
        add_opt("glass_privacy", "details", "window_tint", "Rear Privacy Tint (35%)", 12000, "Smoked rear cabin glass for thermal & visual privacy.", "#0d1014", {"opacity": 0.78}, ["windscreen_rear", "windows_side"])

        # Accessories (toggleable multi-select!)
        add_opt("acc_roof_rack", "accessories", "roof_carry", "Anodized Touring Roof Rack", 18000, "Quick-lock crossbars for touring gear.", "#a8acb4", {"visible": True}, ["accessory_roof_rack"], ["SUV", "Electric", "Hatchback"])
        add_opt("acc_roof_box", "accessories", "roof_carry", "Aerodynamic 420L Roof Box", 38000, "Gloss obsidian low-drag cargo pod (requires Roof Rack).", "#1c1e22", {"visible": True}, ["accessory_roof_box"], ["SUV", "Electric", "Hatchback"])
        add_opt("acc_side_steps", "accessories", "exterior_utility", "Brushed Alloy Side Steps", 26000, "Integrated entry running boards.", "#b8bcc4", {"visible": True}, ["accessory_side_steps"], ["SUV"])
        add_opt("acc_mud_flaps", "accessories", "exterior_utility", "Sculpted Aero Mud Flaps", 8500, "All-weather stone-chip protection.", "#1c1e22", {"visible": True}, ["accessory_mud_flaps"])
        add_opt("acc_luggage_pack", "accessories", "interior_utility", "Bespoke Boot Organizer Pack", 14500, "Tailored compartment dividers & tie-downs.", "#2d2f34", {}, [])

        db.flush()

        # 5. Compatibility Rules
        rules = [
            CompatibilityRule(
                rule_type="requires",
                source_option_code="acc_roof_box",
                target_option_code="acc_roof_rack",
                message="Aerodynamic 420L Roof Box requires the Anodized Touring Roof Rack.",
            ),
            CompatibilityRule(
                rule_type="excludes",
                source_option_code="disc_carbon_ceramic",
                target_option_code="wheel_classic_19",
                message="Cross-Drilled Carbon Ceramic brakes require 20-inch or larger wheels (incompatible with 19\" Classic Multi-Spoke).",
            ),
            CompatibilityRule(
                rule_type="requires",
                source_option_code="wheel_turbine_22",
                target_option_code="tyre_285_35_r22",
                message="22\" Turbine Forged wheels require 285/35 R22 Track Pilot tyres.",
            ),
            CompatibilityRule(
                rule_type="requires",
                source_option_code="wheel_y_spoke_21",
                target_option_code="tyre_275_40_r21",
                message="21\" Y-Spoke Motorsport wheels require 275/40 R21 Ultra-High Performance tyres.",
            ),
            CompatibilityRule(
                rule_type="requires",
                source_option_code="wheel_twin5_20",
                target_option_code="tyre_275_45_r20",
                message="20\" 5-Twin-Spoke Forged wheels require 275/45 R20 All-Season Sport tyres.",
            ),
        ]
        db.add_all(rules)
        db.flush()

    # 6. Initial Saved Configurations (including exact reference ₹20,38,000 build!)
    if db.query(SavedConfiguration).count() == 0:
        aurelia = db.query(Vehicle).filter(Vehicle.slug == "aurelia-gt").first()
        if aurelia:
            # Options totaling ₹1,48,000 on top of ₹18,90,000 = ₹20,38,000!
            # 25k paint + 48k y-spoke 21" + 22k tyres + 12k gloss black wheel finish + 14k red caliper + 19k? Wait:
            # Let's check exact sum: 25000 (Cosmic Black) + 48000 (21" Y-Spoke) + 22000 (275/40 R21) + 12000 (Gloss Black wheels) + 14000 (Rosso Caliper) + 32000 (Tan Nappa) = 153000.
            # Or 25000 (Cosmic Black) + 28000 (20" 5-Twin-Spoke) + 12000 (275/45 R20) + 12000 (Gloss Black wheels) + 14000 (Rosso Calipers) + 35000 (Sport Aero) + 22000 (Brushed Champagne Dash) = 1,48,000!!
            ref_options = {
                "paint": "paint_cosmic_black",       # 25,000
                "finish": "finish_gloss",            # 0
                "wrap": "wrap_none",                 # 0
                "protection": "ppf_none",            # 0
                "body_kit": "bodykit_sport_aero",    # 35,000
                "lighting": "light_matrix_5500k",    # 0
                "roof_options": "roof_standard",     # 0
                "wheel_design": "wheel_twin5_20",    # 28,000
                "wheel_finish": "wfinish_gloss_black",# 12,000
                "tyre": "tyre_275_45_r20",           # 12,000
                "caliper": "caliper_rosso_red",      # 14,000
                "brake_disc": "disc_ventilated",     # 0
                "seat_material": "seat_obsidian_nappa", # 0
                "stitching": "stitch_tonal",         # 0
                "dash_trim": "dash_brushed_champagne", # 22,000
                "steering": "steer_nappa",           # 0
                "ambient_light": "ambient_champagne",# 0
                "floor_mats": "mats_velvet",         # 0
                "window_trim": "trim_chrome",        # 0
                "window_tint": "glass_clear",        # 0
            }
            pricing = validate_and_price_configuration(db, "aurelia-gt", ref_options, [])
            cfg = SavedConfiguration(
                user_id=demo_user.id,
                vehicle_id=aurelia.id,
                variant_id=pricing.variant_id,
                name="Aurelia GT — Atelier Signature",
                notes="Cosmic Black Metallic with 20-inch Gloss Black Forged wheels, Rosso calipers, and Sport Aero Package.",
                selected_options_json={"options": ref_options, "accessories": []},
                base_price_inr=pricing.base_price_inr + pricing.variant_delta_inr,
                options_price_inr=pricing.options_price_inr,
                accessories_price_inr=pricing.accessories_price_inr,
                discount_inr=pricing.discount_inr,
                tax_inr=pricing.tax_inr,
                total_price_inr=pricing.total_inr,
                currency="INR",
                share_token=uuid.uuid4().hex[:16],
                is_public=True,
            )
            db.add(cfg)
            db.flush()
            for item in pricing.items:
                db.add(
                    ConfigurationItem(
                        configuration_id=cfg.id,
                        option_code=item.option_code,
                        option_name=item.name,
                        category_slug=item.category_slug,
                        unit_price_inr=item.net_price_inr,
                    )
                )
            db.add(
                ConfigurationSnapshot(
                    configuration_id=cfg.id,
                    version_number=1,
                    snapshot_json={"options": ref_options, "accessories": []},
                    total_price_inr=pricing.total_inr,
                )
            )

    db.commit()
