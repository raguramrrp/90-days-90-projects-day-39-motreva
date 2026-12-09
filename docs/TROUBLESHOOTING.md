# MOTRÉVA — Troubleshooting

- **3D model fails to load in dev mode:** Ensure the FastAPI backend is running on `127.0.0.1:8000` (Vite proxies `/api` and `/assets` to port `8000`) and run `python scripts/generate_vehicles.py` if `assets/models/*.glb` is missing.
- **WebGL context lost or low FPS on integrated GPUs:** Open **Settings (`/settings`)** and switch **3D Rendering Quality** from `High` to `Adaptive`.
- **AI Design Assistant shows unavailable:** Add `GEMINI_API_KEY` or `OPENAI_API_KEY` to `.env` and restart the server, or use the **Catalog Rule Matcher (Local Non-AI)** button.
- **PostgreSQL connection refused:** Ensure PostgreSQL is running or keep the default SQLite `DATABASE_URL` in `.env`.
