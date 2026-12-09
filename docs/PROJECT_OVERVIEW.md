# MOTRÉVA — Project Overview

## Goals & Scope
MOTRÉVA delivers an end-to-end 3D automotive digital showroom and configuration engine:
- Real-time Three.js PBR rendering of multi-part vehicles inside an architectural dusk showroom.
- Full 360° orbiting, smooth camera presets, and cabin interior inspection.
- Catalogue-driven backend pricing, compatibility validation, and user-isolated persistence.
- Administration tools for vehicles, options, pricing, analytics, and GLB asset inspection.

## MVP Boundaries
- Uses original MIT-licensed parametric GLB assets generated via `scripts/generate_vehicles.py` (or admin-uploaded custom GLBs).
- Supports zero-config SQLite locally and PostgreSQL via `DATABASE_URL`.
