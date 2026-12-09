# MOTRÉVA — Testing & QA Guide

## Automated Test Commands
- Backend API & DB suite: `.venv\Scripts\python.exe -m pytest backend\tests -v`
- Frontend unit tests: `npm --prefix frontend run test`
- Frontend TypeScript & Vite build: `npm --prefix frontend run build`
- Full Playwright E2E + Screenshot + FPS verification: `.venv\Scripts\python.exe scripts\verify_e2e.py`
