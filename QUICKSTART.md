# MOTRÉVA — Quick Start Guide (Windows)

## 1. One-Command Automated Setup
```bat
setup.bat
run.bat
```
Then open `http://127.0.0.1:8000/studio/aurelia-gt` in Chrome or Edge.

## 2. Manual Setup (Step-by-Step)
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --prefer-binary -r requirements.txt
npm --prefix frontend install
copy .env.example .env
.\.venv\Scripts\python.exe scripts\generate_vehicles.py
.\.venv\Scripts\alembic.exe -c backend\alembic.ini upgrade head
.\.venv\Scripts\python.exe -m backend.app.cli init-db
npm --prefix frontend run build
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

## 3. Development Mode (Hot Reload Frontend + API)
Terminal 1:
```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```
Terminal 2:
```powershell
npm --prefix frontend run dev
```
Open `http://127.0.0.1:5173`.

## 4. Demo Accounts
- **Collector User:** `collector@motreva.local` / `MotrevaUser!2026`
- **Admin Curator:** `curator@motreva.local` / `MotrevaAdmin!2026`
