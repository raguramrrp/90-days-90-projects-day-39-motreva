# Data Directory & Schema Overview

This directory stores the local SQLite database (`motreva.db`) when `DATABASE_URL` uses SQLite, plus database schema documentation.

## Core Relational Entities (18 Tables)

- **Identity & Preferences:** `roles`, `users`, `user_preferences`, `audit_records`
- **Vehicle Catalogue & 3D Assets:** `vehicles`, `vehicle_variants`, `vehicle_specifications`, `assets_3d`, `model_components`
- **Customization & Pricing:** `customization_categories`, `customization_options`, `option_prices`, `compatibility_rules`
- **User Builds & Media:** `saved_configurations`, `configuration_items`, `configuration_snapshots`, `comparison_records`, `photography_captures`

All seed data is deterministic and idempotent via `python -m backend.app.cli init-db`.
