# MOTRÉVA — System Architecture

```mermaid
flowchart LR
    UI["React + Vite + Tailwind Glass UI"] --> Store["Zustand Store (Undo/Redo + Config State)"]
    Store --> Three["Three.js PBR Showroom Engine"]
    Three --> GLB["62-Node Multi-Part GLB Assets"]
    Store --> API["FastAPI REST API"]
    API --> Pricing["Pricing & Compatibility Engine"]
    API --> Auth["JWT Auth & RBAC"]
    API --> DB["SQLAlchemy + Alembic (SQLite / PostgreSQL)"]
```

## Key API Routes
- `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `PATCH /api/auth/preferences`
- `GET /api/catalog/vehicles`, `GET /api/catalog/vehicles/{slug}`, `GET /api/catalog/options`, `GET /api/catalog/compatibility`
- `POST /api/configurator/price`, `GET/POST /api/configurator/garage`, `PATCH/DELETE /api/configurator/garage/{id}`
- `GET/POST/DELETE /api/photography/captures`
- `GET /api/assistant/status`, `POST /api/assistant/suggest`
- `GET /api/admin/analytics`, `POST/PATCH /api/admin/vehicles`, `POST/PATCH /api/admin/options`, `GET /api/admin/assets/{slug}/validate`, `POST /api/admin/assets/{slug}/upload`
