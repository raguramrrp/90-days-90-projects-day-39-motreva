@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================================
echo MOTREVA - The Art of Personal Motion (Windows Setup)
echo ============================================================

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed or not on PATH. Install Python 3.11+ and retry.
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not on PATH. Install Node.js 18+ and retry.
    exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
    echo Creating Python virtual environment in .venv...
    python -m venv .venv
    if errorlevel 1 (
        echo [ERROR] Failed to create virtual environment.
        exit /b 1
    )
)

echo Installing Python dependencies...
".venv\Scripts\python.exe" -m pip install --upgrade pip
".venv\Scripts\python.exe" -m pip install --prefer-binary -r requirements.txt
if errorlevel 1 (
    echo [ERROR] Python dependency installation failed.
    exit /b 1
)

echo Installing frontend Node.js dependencies...
call npm --prefix frontend install
if errorlevel 1 (
    echo [ERROR] Frontend dependency installation failed.
    exit /b 1
)

if not exist "data" mkdir data
if not exist "screenshots" mkdir screenshots
if not exist "assets\models" mkdir assets\models

if not exist ".env" (
    echo Creating .env from .env.example...
    copy ".env.example" ".env" >nul
) else (
    echo Preserving existing .env file.
)

echo Verifying 3D GLB vehicle assets and Draco decoders...
for %%M in (aurelia-gt sovereign-s1 veloce-r eon-ev urbania-h) do (
    if not exist "assets\models\%%M.glb" (
        echo [ERROR] Missing required 3D asset: assets\models\%%M.glb
        exit /b 1
    )
)
if not exist "frontend\public\draco" mkdir "frontend\public\draco"
copy /y "frontend\node_modules\three\examples\jsm\libs\draco\gltf\*" "frontend\public\draco\" >nul
if errorlevel 1 (
    echo [ERROR] Failed to stage Three.js Draco glTF decoders.
    exit /b 1
)

echo Running Alembic database migrations and seeding catalogue...
".venv\Scripts\alembic.exe" -c backend\alembic.ini upgrade head
".venv\Scripts\python.exe" -m backend.app.cli init-db
if errorlevel 1 (
    echo [ERROR] Database initialization failed.
    exit /b 1
)

echo Building production frontend bundle...
call npm --prefix frontend run build
if errorlevel 1 (
    echo [ERROR] Frontend build failed.
    exit /b 1
)

echo.
echo [SUCCESS] MOTREVA setup complete.
echo Run "run.bat" to start MOTREVA at http://127.0.0.1:8000
echo Run "test.bat" to execute all backend and frontend automated tests.
exit /b 0
