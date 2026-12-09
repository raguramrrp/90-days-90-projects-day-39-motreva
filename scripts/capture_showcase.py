"""Capture high-clarity 1920x1080 (16:9) showcase screenshots of all 5 MOTREVA vehicles and working features.

All 17 portfolio captures are saved OUTSIDE the git repo to:
  D:\\90 days\\motreva-portfolio-captures\\
Only the 6 main README images are placed in:
  <repo>\\screenshots\\
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

import httpx
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PORTFOLIO_DIR = ROOT.parent / "motreva-portfolio-captures"
REPO_SHOTS = ROOT / "screenshots"


def _find_chromium_executable() -> str | None:
    base = Path.home() / "AppData" / "Local" / "ms-playwright"
    if base.exists():
        for exe in sorted(base.glob("chromium-*/chrome-win*/chrome.exe"), reverse=True):
            return str(exe)
    return None


def wait_studio_ready(page) -> None:
    page.wait_for_selector("canvas", timeout=20000)
    page.locator("text=PREPARING").wait_for(state="hidden", timeout=20000)
    page.wait_for_timeout(900)


def main() -> int:
    PORTFOLIO_DIR.mkdir(parents=True, exist_ok=True)
    # Clear repo screenshots folder so ONLY the 6 main README images remain
    if REPO_SHOTS.exists():
        for f in REPO_SHOTS.glob("*.png"):
            f.unlink()
    REPO_SHOTS.mkdir(parents=True, exist_ok=True)

    python_exe = str(ROOT / ".venv" / "Scripts" / "python.exe")
    server_log = open(ROOT / "data" / "showcase_server.log", "w", encoding="utf-8")
    server = subprocess.Popen(
        [python_exe, "-m", "uvicorn", "backend.app.main:app", "--host", "127.0.0.1", "--port", "8000"],
        cwd=str(ROOT),
        stdout=server_log,
        stderr=subprocess.STDOUT,
        env=os.environ.copy(),
    )

    try:
        for _ in range(30):
            try:
                if httpx.get("http://127.0.0.1:8000/api/health", timeout=2.0).status_code == 200:
                    break
            except Exception:
                time.sleep(0.5)
        else:
            print("[FAIL] Server did not start")
            return 1

        with sync_playwright() as p:
            exe_path = _find_chromium_executable()
            kwargs = {
                "headless": True,
                "args": ["--enable-webgl", "--ignore-gpu-blocklist"],
            }
            if exe_path:
                kwargs["executable_path"] = exe_path
            browser = p.chromium.launch(**kwargs)
            context = browser.new_context(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
            page = context.new_page()

            def snap(filename: str) -> Path:
                out = PORTFOLIO_DIR / filename
                page.screenshot(path=str(out), animations="disabled")
                print(f"[CAPTURED 1920x1080] {out}")
                return out

            # 1. Aurelia GT Hero
            page.goto("http://127.0.0.1:8000/studio/aurelia-gt", wait_until="domcontentloaded")
            wait_studio_ready(page)
            snap("01-studio-aurelia-gt-hero.png")

            # 2. Aurelia GT Crimson + 3D Accessories
            page.get_by_role("button", name="Crimson Velvet").click()
            page.wait_for_timeout(400)
            page.get_by_role("button", name="Accessories").first.click()
            page.wait_for_timeout(300)
            for acc in (
                "Anodized Touring Roof Rack",
                "Aerodynamic 420L Roof Box",
                "Brushed Alloy Side Steps",
                "Sculpted Aero Mud Flaps",
            ):
                page.get_by_role("button", name=acc).first.click()
                page.wait_for_timeout(200)
            page.wait_for_timeout(600)
            snap("02-studio-aurelia-gt-accessories.png")

            # 3. Sovereign GT Stylish Exterior (Emerald British Metallic)
            page.goto("http://127.0.0.1:8000/studio/sovereign-s1", wait_until="domcontentloaded")
            wait_studio_ready(page)
            page.get_by_role("button", name="Emerald British").click()
            page.wait_for_timeout(500)
            snap("03-pose-sovereign-gt.png")

            # 4, 5, 6. Veloce R Exterior, Wheel/Brake Detail & Interior Cockpit
            page.goto("http://127.0.0.1:8000/studio/veloce-r", wait_until="domcontentloaded")
            wait_studio_ready(page)
            page.get_by_role("button", name="Crimson Velvet").click()
            page.wait_for_timeout(500)
            snap("04-pose-veloce-r-exterior.png")

            page.get_by_role("button", name="Detail View").click()
            page.wait_for_timeout(1000)
            snap("05-detail-veloce-r-wheel-caliper.png")

            page.get_by_role("button", name="Interior View").click()
            page.wait_for_timeout(1000)
            snap("06-interior-veloce-r-cockpit.png")

            # 7, 8. Eon EV Exterior & Central Cockpit
            page.goto("http://127.0.0.1:8000/studio/eon-ev", wait_until="domcontentloaded")
            wait_studio_ready(page)
            page.get_by_role("button", name="Titanium Silver").click()
            page.wait_for_timeout(500)
            snap("07-pose-eon-ev-exterior.png")

            page.get_by_role("button", name="Interior View").click()
            page.wait_for_timeout(1000)
            snap("08-interior-eon-ev-cockpit.png")

            # 9, 10, 11. Aurelia Spider (urbania-h) Exterior, Interior Cockpit, Rear
            page.goto("http://127.0.0.1:8000/studio/urbania-h", wait_until="domcontentloaded")
            wait_studio_ready(page)
            snap("09-pose-urbania-h-spider.png")

            page.get_by_role("button", name="Interior View").click()
            page.wait_for_timeout(1000)
            snap("10-interior-urbania-h-cockpit.png")

            page.get_by_role("button", name="Rear View").click()
            page.wait_for_timeout(1000)
            snap("11-rear-urbania-h.png")

            # 12. Collection
            page.goto("http://127.0.0.1:8000/collection", wait_until="domcontentloaded")
            page.get_by_text("MOTRÉVA Sovereign GT").wait_for(timeout=15000)
            page.wait_for_timeout(600)
            snap("12-collection.png")

            # 13. Comparison
            page.goto("http://127.0.0.1:8000/compare", wait_until="domcontentloaded")
            page.get_by_text("Vehicle Comparison").wait_for(timeout=10000)
            page.wait_for_timeout(2000)
            snap("13-comparison.png")

            # 14. Virtual Photography Studio (on Veloce R or Aurelia GT Golden Sunset)
            page.goto("http://127.0.0.1:8000/photography", wait_until="domcontentloaded")
            page.get_by_text("Virtual Photography Studio").wait_for(timeout=10000)
            page.wait_for_timeout(1800)
            page.get_by_role("button", name="Golden Sunset").click()
            page.wait_for_timeout(600)
            snap("14-photography-studio.png")

            # 15, 16. Collector Login -> My Garage & Summary
            page.goto("http://127.0.0.1:8000/auth", wait_until="domcontentloaded")
            page.get_by_role("button", name="Collector Demo").click()
            page.wait_for_url("**/garage", timeout=10000)
            page.get_by_text("Aurelia GT").first.wait_for(timeout=10000)
            page.wait_for_timeout(600)
            snap("15-my-garage.png")

            page.goto("http://127.0.0.1:8000/summary", wait_until="domcontentloaded")
            page.get_by_text("Configuration Summary").wait_for(timeout=10000)
            page.wait_for_timeout(800)
            snap("16-configuration-summary.png")

            # 17. Admin 3D Asset Inspector
            page.goto("http://127.0.0.1:8000/auth", wait_until="domcontentloaded")
            page.get_by_role("button", name="Admin Curator").click()
            page.wait_for_url("**/admin", timeout=10000)
            page.wait_for_timeout(500)
            page.goto("http://127.0.0.1:8000/admin/assets", wait_until="domcontentloaded")
            page.get_by_text("All Core Components Present").wait_for(timeout=10000)
            page.wait_for_timeout(600)
            snap("17-admin-3d-assets.png")

            browser.close()

        # Copy the 6 main README showcase screenshots into repo screenshots/
        main_six = {
            "01-studio-aurelia-gt-hero.png": "studio-main.png",
            "02-studio-aurelia-gt-accessories.png": "studio-accessories.png",
            "05-detail-veloce-r-wheel-caliper.png": "vehicle-wheel-detail.png",
            "10-interior-urbania-h-cockpit.png": "studio-interior.png",
            "13-comparison.png": "compare.png",
            "14-photography-studio.png": "photography.png",
        }
        for src_name, dst_name in main_six.items():
            shutil.copy2(PORTFOLIO_DIR / src_name, REPO_SHOTS / dst_name)
            print(f"[README SHOT] {dst_name}")

        print("[SUCCESS] 17 full 1920x1080 captures saved outside git + 6 main README images staged.")
        return 0
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()
        server_log.close()


if __name__ == "__main__":
    sys.exit(main())
