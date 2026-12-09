# MOTRÉVA — The Art of Personal Motion

> **Day 39 of the 90 Days – 90 Projects Challenge** · Premium Interactive 3D Automotive Customization & Virtual Showroom Platform.

MOTRÉVA is a full-stack interactive 3D automotive configurator and digital showroom built with **React, TypeScript, Three.js, Tailwind CSS, Python FastAPI, SQLAlchemy, and Alembic**. It combines a translucent frosted-glass interface with a live PBR 3D WebGL vehicle studio, component-level customization across verified `CC-BY-4.0` automotive `.glb` models, sculpted 3D accessories, an authoritative backend pricing and compatibility engine, persistent personal garage storage, side-by-side comparison, virtual photography capture, and an administration suite.

---

## Problem Statement & Motivation

Conventional online vehicle configurators frequently rely on pre-rendered static image swaps that break immersion, hide option compatibility rules, or separate pricing from real component changes. MOTRÉVA addresses this by coupling a **real-time WebGL PBR 3D showroom** directly to a **catalogue-driven backend pricing and compatibility engine**, allowing buyers and designers to inspect every exterior, wheel, brake, cabin, and accessory change at 360° in real time.

## Objectives & Intended Users

- **Automotive Collectors & Buyers:** Explore vehicles, customize exterior/interior/wheels/details, validate compatibility, compare builds, and save personal configurations.
- **Studio Photographers & Designers:** Stage vehicles under studio, daylight, sunset, or night lighting presets and export 1080p/4K WebGL renders.
- **Catalogue & 3D Asset Administrators:** Publish vehicles, inspect GLB node hierarchies, validate component mappings, update pricing, and track real database analytics.

---

## Key Features

- **Real-Time 3D WebGL Showroom (`Three.js`):** Full 360° orbital camera, vertical clamping (never clips under floor), smooth preset transitions (`Front`, `Side`, `Rear`, `Interior`, `Top`, `Detail`, `Free Camera`), auto-rotate, fullscreen, and WebGL PNG capture.
- **Detailed CC-BY-4.0 3D Vehicle Lineup:** 5 de-badged, commercially licensed automotive `.glb` models (`MOTRÉVA Aurelia GT` SUV, `Sovereign GT`, `Veloce R`, `Eon EV`, `Aurelia Spider`) with separately addressable body paint, secondary roof/trim, multi-spoke forged alloys, perforated brake discs, painted calipers, glass tint, cabin leather/stitching/dash/mats, and anchor-fitted 3D accessories (`Anodized Touring Roof Rack`, `420L Roof Box`, `Side Steps`, `Mud Flaps`). See [assets/ATTRIBUTION.md](assets/ATTRIBUTION.md).
- **Transparent Frosted-Glass UI:** Reference-matched translucent glass navigation, left category & camera dock, right scrollable customization drawer, 3 quick-view preview cards, and floating bottom pricing bar.
- **Authoritative Backend Pricing & Compatibility Engine:** Server-side validation of option prices, Indian Rupee (`₹`) formatting by default (configurable INR/USD/EUR/GBP), GST toggle, and `requires`/`excludes` compatibility rules.
- **My Garage & Shareable Snapshots:** Authenticated CRUD (save, rename, duplicate, delete, JSON download, public share token, user isolation).
- **Side-by-Side Comparison:** Synchronized dual 3D viewports with option-by-option diff and exact price delta.
- **Virtual Photography Studio:** 6 lighting/environment presets, hide-HUD mode, 1080p/4K capture, and persistent user capture gallery.
- **AI Design Assistant (Honest Integration Boundary):** Connects to Gemini or OpenAI when `GEMINI_API_KEY` or `OPENAI_API_KEY` is configured in `.env`; clearly reports unconfigured status otherwise, with an explicit local deterministic Catalog Rule Matcher option.
- **AR Preview & GLB Export:** Detects WebXR `immersive-ar` / mobile QuickLook/Scene Viewer capability and exports configured 1:1 metric `.glb` models via `GLTFExporter`.
- **Administration & Asset Management:** Role-protected dashboard analytics, vehicle & option CRUD, live pricing manager, and `.glb`/`.gltf` uploader with node hierarchy validator.

---

## Screenshots

*(Captured at `1920×1080` 16:9 from the running Three.js WebGL showroom via Playwright Chromium)*

| Main 3D Studio Showroom (`Aurelia GT`) | Sculpted 3D Accessories (`Roof Rack, Box, Steps, Flaps`) |
|---|---|
| ![Main 3D Studio Showroom](screenshots/studio-main.png) | ![Sculpted 3D Accessories](screenshots/studio-accessories.png) |

| Wheel, Perforated Rotor & Caliper Detail (`Veloce R`) | Open-Top Interior Cockpit (`Aurelia Spider`) |
|---|---|
| ![Wheel & Brake Detail](screenshots/vehicle-wheel-detail.png) | ![Interior Cabin Studio](screenshots/studio-interior.png) |

| Synchronized Dual-Viewport Comparison | Virtual Photography Studio (`Golden Sunset`) |
|---|---|
| ![Vehicle Comparison](screenshots/compare.png) | ![Virtual Photography Studio](screenshots/photography.png) |

---

## Architecture Overview

```
React + TypeScript + Vite (Three.js PBR Engine + Zustand Store)
         │  REST / JSON + JWT Bearer + Multipart GLB Upload
         ▼
FastAPI Backend (Auth/RBAC, Catalog, Pricing & Compatibility, Garage, Photography, Admin)
         │  SQLAlchemy 2.x + Alembic Migrations
         ▼
SQLite (Zero-Config Windows) / PostgreSQL (Production)  +  assets/models/*.glb
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full Mermaid diagram, API endpoints, and database schema.

## Technology Stack

- **Frontend:** React 18, TypeScript 5.6, Vite 6, Tailwind CSS 3.4, Three.js 0.171, Zustand 5, Lucide Icons, Vitest.
- **Backend:** Python 3.11+ (verified on Python 3.14.7), FastAPI, Uvicorn, SQLAlchemy 2.x, Alembic, Pydantic v2, PyJWT, bcrypt, httpx.
- **3D Asset Pipeline:** `trimesh`, `numpy`, `Pillow`, glTF 2.0 / Draco `.glb` with PBR metallic-roughness, clearcoat, normal/roughness maps, and Three.js `DRACOLoader`.
- **Testing & QA:** Pytest, Vitest, Playwright Chromium E2E & visual verification.

---

## Project Directory Structure

```
90-days-90-projects-day-39-motreva/
├── assets/
│   ├── ATTRIBUTION.md              # 3D asset licensing & provenance
│   └── models/                     # Generated multi-component .glb vehicle models
├── backend/
│   ├── alembic/                    # Alembic migration scripts
│   ├── alembic.ini
│   ├── app/
│   │   ├── routers/                # auth, catalog, configurator, photography, assistant, admin
│   │   ├── ai_assistant.py         # Honest AI boundary + deterministic catalog matcher
│   │   ├── auth.py                 # bcrypt + JWT + RBAC guards
│   │   ├── cli.py                  # Database init/seed CLI
│   │   ├── config.py               # Environment settings
│   │   ├── database.py             # SQLAlchemy engine (SQLite or PostgreSQL)
│   │   ├── main.py                 # FastAPI app & SPA static serving
│   │   ├── models.py               # 18 relational ORM tables
│   │   ├── pricing.py              # Authoritative pricing & compatibility engine
│   │   ├── schemas.py              # Pydantic v2 schemas
│   │   └── seed.py                 # Seed catalogue & demo accounts
│   └── tests/test_api.py           # Pytest integration & unit suite
├── data/                           # Local SQLite DB & data dictionary
├── docs/                           # Architecture, User Guide, Testing, Troubleshooting
├── frontend/
│   └── src/
│       ├── api/                    # Typed REST API client
│       ├── components/             # TopNav, LeftDock, RightPanel, BottomBar, PreviewCards, Modals
│       ├── pages/                  # All 22 application routes
│       ├── store/                  # Zustand state + undo/redo stack
│       ├── three/                  # ShowroomViewport, VehicleMutator, textures, arExport
│       └── __tests__/              # Vitest unit tests
├── scripts/
│   ├── generate_vehicles.py        # Multi-component parametric GLB generator
│   └── verify_e2e.py               # Playwright E2E, FPS & screenshot verification
├── .env.example
├── .gitignore
├── DEMO_SCRIPT.md
├── LICENSE
├── QUICKSTART.md
├── requirements.txt
├── setup.bat
├── run.bat
└── test.bat
```

---

## Prerequisites

- **Windows 10/11**
- **Python 3.11+** (tested on Python 3.14.7)
- **Node.js 18+** & **npm** (tested on Node v24.19.0)
- Optional: **PostgreSQL 14+** (SQLite works zero-config by default)

## Step-by-Step Windows Installation & Quick Start

1. Open Command Prompt or PowerShell inside `90-days-90-projects-day-39-motreva`:
   ```bat
   setup.bat
   ```
   This creates `.venv`, installs Python & npm dependencies, copies `.env.example` to `.env` if absent, verifies all 5 `CC-BY-4.0` `.glb` models and stages Three.js Draco decoders, runs Alembic migrations + database seeding, and builds `frontend/dist`.

2. Start the platform:
   ```bat
   run.bat
   ```
   Open `http://127.0.0.1:8000/studio/aurelia-gt` in Chrome or Edge.

3. Run automated tests:
   ```bat
   test.bat
   ```

## Environment Variables (`.env.example`)

Copy `.env.example` to `.env` (handled automatically by `setup.bat`):

- `DATABASE_URL`: Defaults to `sqlite:///./data/motreva.db`. Switch to `postgresql+psycopg://...` for PostgreSQL.
- `SECRET_KEY`: JWT signing secret (change in production).
- `ADMIN_EMAIL` / `ADMIN_PASSWORD`: Curator admin bootstrap credentials.
- `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD`: Collector demo credentials.
- `GEMINI_API_KEY` / `OPENAI_API_KEY`: Optional LLM keys for the AI Design Assistant (leave blank to keep external AI disabled).

## 3D Asset Requirements & Adding New Vehicles

1. Export a glTF 2.0 `.glb` model containing named mesh nodes matching the MOTRÉVA component IDs (`body_shell`, `bonnet`, `roof`, `front_bumper`, `rear_bumper`, `front_grille`, `wheel_fl`..`rr`, `tyre_fl`..`rr`, `brake_caliper_fl`..`rr`, `interior_seats`, `dashboard`, `steering_wheel`, etc.).
2. Place the `.glb` in `assets/models/` or upload it directly via **Admin → 3D Assets & Hierarchy** (`/admin/assets`) to inspect its node tree and map component identifiers.
3. Add or update vehicle entries in `/admin/vehicles` and options in `/admin/options`.

## How Pricing Works

- Every option change sends the active `vehicle_slug`, `variant_id`, `selected_options`, and `selected_accessories` to `POST /api/configurator/price`.
- The backend resolves authoritative prices from `vehicles`, `vehicle_variants`, `customization_options`, and `option_prices`, enforces `compatibility_rules` (`requires` / `excludes`), and computes subtotal, optional GST (18%), and total.

## Testing Instructions & Status

- **Backend (`pytest`):** `.\.venv\Scripts\python.exe -m pytest backend\tests -v`
- **Frontend (`vitest`):** `npm --prefix frontend run test`
- **Frontend Build:** `npm --prefix frontend run build`
- **End-to-End Playwright Verification:** `.\.venv\Scripts\python.exe scripts\verify_e2e.py`

## Known Limitations

- **SUV Asset Detail Density:** `MOTRÉVA Sovereign GT`, `Veloce R`, `Eon EV`, and `Aurelia Spider` use `199k–359k`-face detailed `CC-BY-4.0` exterior + cockpit meshes, while the flagship electric SUV (`MOTRÉVA Aurelia GT`) uses a mid-poly `14.8k`-face `CC-BY-4.0` SUV body/seat shell paired with upgraded high-detail multi-spoke alloy wheels, perforated rotors, and brake calipers; its SUV dashboard lacks granular instrument buttons until a higher-poly commercial SUV CAD asset is supplied.
- External AI suggestions require setting `GEMINI_API_KEY` or `OPENAI_API_KEY` in `.env`; without a key, only the explicitly labeled local Catalog Rule Matcher runs.
- Desktop browsers without WebXR `immersive-ar` hardware cannot launch native AR camera placement directly and instead offer `.glb` export for mobile AR viewers.

## Troubleshooting

See [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## Security & Privacy Considerations

- Passwords hashed with `bcrypt`; JWT tokens signed with HS256; private garage configurations strictly isolated per `user_id` unless explicitly marked public (`share_token`).
- Uploaded `.glb`/`.gltf` files validated by extension, byte size limit (`MAX_ASSET_UPLOAD_MB`), and `trimesh` structural parsing.

## Learning Outcomes & Resume Keywords

`Three.js`, `WebGL`, `PBR Materials`, `glTF / GLB`, `React`, `TypeScript`, `Zustand`, `FastAPI`, `SQLAlchemy`, `Alembic`, `PostgreSQL`, `JWT RBAC`, `Playwright E2E`, `Parametric 3D Geometry`

## License, Credits & 3D Asset Attribution

Application source code is licensed under the [MIT License](LICENSE).

MOTRÉVA uses commercially usable **Creative Commons Attribution 4.0 International (CC-BY-4.0)** 3D vehicle models adapted (de-badged, packed, grounded, and component-mapped) from existing automotive 3D works. Full modification notes and links are recorded in [assets/ATTRIBUTION.md](assets/ATTRIBUTION.md):

- **MOTRÉVA Aurelia GT** (`aurelia-gt.glb`) — SUV body & cabin from *"Rivian Electric SUV | Car 3D Model"* by **[DevPoly3D](https://sketchfab.com/DevPoly3D)** (Sketchfab, **CC-BY-4.0**), paired with 3D multi-spoke alloy wheels, perforated rotors & brake calipers adapted from **Car Concept** by **Eric Chadwick (Darmstadt Graphics Group GmbH)** & **Unity Fan** ([KhronosGroup/glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets), **CC-BY-4.0**).
- **MOTRÉVA Sovereign GT** (`sovereign-s1.glb`) — Adapted from *"Porsche Carrera GT 2003 Street"* by **[Pitstop 3D - Euro](https://sketchfab.com/carfan100)** (Sketchfab, **CC-BY-4.0**).
- **MOTRÉVA Veloce R** (`veloce-r.glb`) — Adapted from 3D coupe model by **TorresVisuals** (Sketchfab, **CC-BY-4.0**).
- **MOTRÉVA Eon EV** (`eon-ev.glb`) — Adapted from **Car Concept** by **Eric Chadwick (Darmstadt Graphics Group GmbH)** & **Unity Fan** ([KhronosGroup/glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets), **CC-BY-4.0** / CC0 materials).
- **MOTRÉVA Aurelia Spider** (`urbania-h.glb`) — Adapted from open-top sports roadster (`ferrari.glb`) by **vicent091036** ([mrdoob/three.js](https://github.com/mrdoob/three.js) examples / Sketchfab, **CC-BY-4.0**).
- **3D Accessories & Platform Infrastructure:** Sculpted roof rack, touring roof box, alloy side steps & mud flaps created originally for MOTRÉVA (`frontend/src/three/accessoryGeometry.ts`, MIT); Draco mesh decompression powered by `three.js` (`three@0.171.0`, MIT).
