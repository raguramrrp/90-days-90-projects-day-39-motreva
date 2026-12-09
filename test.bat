@echo off
setlocal
cd /d "%~dp0"

echo ============================================================
echo MOTREVA - Running Automated Test Suite
echo ============================================================

if not exist ".venv\Scripts\python.exe" (
    echo [ERROR] Virtual environment not found. Run setup.bat first.
    exit /b 1
)

echo [1/3] Running Backend Pytest Suite...
".venv\Scripts\python.exe" -m pytest backend\tests -v
if errorlevel 1 (
    echo [FAIL] Backend tests failed.
    exit /b 1
)

echo [2/3] Running Frontend Vitest Suite...
call npm --prefix frontend run test
if errorlevel 1 (
    echo [FAIL] Frontend unit tests failed.
    exit /b 1
)

echo [3/3] Checking Frontend TypeScript ^& Vite Production Build...
call npm --prefix frontend run build
if errorlevel 1 (
    echo [FAIL] Frontend build failed.
    exit /b 1
)

echo.
echo [SUCCESS] All automated checks passed.
exit /b 0
