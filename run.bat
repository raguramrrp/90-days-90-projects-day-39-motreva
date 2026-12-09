@echo off
setlocal
cd /d "%~dp0"

echo ============================================================
echo Starting MOTREVA Digital Showroom ^& 3D Configurator
echo ============================================================

if not exist ".venv\Scripts\python.exe" (
    echo [ERROR] Virtual environment not found. Run setup.bat first.
    pause
    exit /b 1
)

if not exist "frontend\dist\index.html" (
    echo Building frontend production bundle...
    call npm --prefix frontend run build
    if errorlevel 1 (
        echo [ERROR] Frontend build failed.
        pause
        exit /b 1
    )
)

echo.
echo Showroom URL : http://127.0.0.1:8000
echo Studio URL   : http://127.0.0.1:8000/studio/aurelia-gt
echo API Docs     : http://127.0.0.1:8000/docs
echo.
".venv\Scripts\python.exe" -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
if errorlevel 1 (
    echo [ERROR] MOTREVA server exited with an error.
    pause
    exit /b 1
)
