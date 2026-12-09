from __future__ import annotations

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.config import get_settings
from backend.app.database import Base, get_db
from backend.app.main import create_app
from backend.app.seed import seed_database


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    db_file = tmp_path_factory.mktemp("motreva_test") / "test.db"
    engine = create_engine(f"sqlite:///{db_file.as_posix()}", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSession()
    seed_database(db)
    db.close()

    app = create_app()

    def override_get_db():
        session = TestingSession()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, email: str, password: str) -> str:
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200
    return resp.json()["access_token"]


def test_health_and_catalog(client: TestClient):
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json()["app"] == "MOTRÉVA"

    vehicles = client.get("/api/catalog/vehicles").json()
    assert len(vehicles) == 5
    slugs = {v["slug"] for v in vehicles}
    assert {"aurelia-gt", "sovereign-s1", "veloce-r", "eon-ev", "urbania-h"} <= slugs

    aurelia = client.get("/api/catalog/vehicles/aurelia-gt").json()
    assert aurelia["base_price_inr"] == 1890000.0
    assert aurelia["active_asset"]["node_count"] >= 45

    cats = client.get("/api/catalog/categories").json()
    assert [c["slug"] for c in cats] == ["exterior", "interior", "wheels", "accessories", "details"]


def test_pricing_engine_and_compatibility(client: TestClient):
    # Reference exact calculation: 18,90,000 + 1,48,000 = 20,38,000
    res = client.post(
        "/api/configurator/price",
        json={
            "vehicle_slug": "aurelia-gt",
            "selected_options": {
                "paint": "paint_cosmic_black",
                "body_kit": "bodykit_sport_aero",
                "wheel_design": "wheel_twin5_20",
                "wheel_finish": "wfinish_gloss_black",
                "tyre": "tyre_275_45_r20",
                "caliper": "caliper_rosso_red",
                "dash_trim": "dash_brushed_champagne",
            },
            "selected_accessories": [],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["base_price_inr"] == 1890000.0
    assert data["options_price_inr"] == 148000.0
    assert data["total_inr"] == 2038000.0
    assert data["compatibility_valid"] is True

    # Incompatible wheel + brake disc check
    bad = client.post(
        "/api/configurator/price",
        json={
            "vehicle_slug": "aurelia-gt",
            "selected_options": {
                "wheel_design": "wheel_classic_19",
                "brake_disc": "disc_carbon_ceramic",
            },
            "selected_accessories": ["acc_roof_box"],
        },
    )
    assert bad.status_code == 200
    bad_data = bad.json()
    assert bad_data["compatibility_valid"] is False
    assert len(bad_data["compatibility_issues"]) >= 2


def test_garage_crud_and_user_isolation(client: TestClient):
    settings = get_settings()
    user_token = _login(client, settings.DEMO_USER_EMAIL, settings.DEMO_USER_PASSWORD)

    # Register second user
    reg = client.post(
        "/api/auth/register",
        json={"email": "other@motreva.local", "full_name": "Other Driver", "password": "Password!123"},
    )
    assert reg.status_code == 201
    other_token = reg.json()["access_token"]

    # Create private configuration as demo user
    created = client.post(
        "/api/configurator/garage",
        headers={"Authorization": f"Bearer {user_token}"},
        json={
            "vehicle_slug": "veloce-r",
            "name": "Track Crimson Build",
            "selected_options": {
                "paint": "paint_crimson_velvet",
                "wheel_design": "wheel_y_spoke_21",
                "tyre": "tyre_275_40_r21",
            },
            "selected_accessories": ["acc_mud_flaps"],
            "is_public": False,
        },
    )
    assert created.status_code == 201
    cfg = created.json()
    cfg_id = cfg["id"]
    assert cfg["total_price_inr"] > 2680000.0

    # Other user cannot read or delete private build
    forbidden_read = client.get(
        f"/api/configurator/garage/{cfg_id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert forbidden_read.status_code == 403

    forbidden_del = client.delete(
        f"/api/configurator/garage/{cfg_id}",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert forbidden_del.status_code == 403

    # Owner renames, duplicates, and deletes
    patched = client.patch(
        f"/api/configurator/garage/{cfg_id}",
        headers={"Authorization": f"Bearer {user_token}"},
        json={"name": "Track Crimson V2"},
    )
    assert patched.status_code == 200
    assert patched.json()["name"] == "Track Crimson V2"

    dup = client.post(
        f"/api/configurator/garage/{cfg_id}/duplicate",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert dup.status_code == 201
    assert "(Copy)" in dup.json()["name"]

    del_res = client.delete(
        f"/api/configurator/garage/{dup.json()['id']}",
        headers={"Authorization": f"Bearer {user_token}"},
    )
    assert del_res.status_code == 204


def test_photography_and_ai_assistant_honesty(client: TestClient):
    settings = get_settings()
    user_token = _login(client, settings.DEMO_USER_EMAIL, settings.DEMO_USER_PASSWORD)

    cap = client.post(
        "/api/photography/captures",
        headers={"Authorization": f"Bearer {user_token}"},
        json={
            "vehicle_slug": "aurelia-gt",
            "title": "Dusk Showroom Three-Quarter",
            "environment_preset": "luxury-showroom",
            "camera_preset": "three-quarter",
            "resolution": "1920x1080",
            "image_data_url": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        },
    )
    assert cap.status_code == 201
    assert len(client.get("/api/photography/captures", headers={"Authorization": f"Bearer {user_token}"}).json()) == 1

    # AI status must honestly report unconfigured when keys are blank
    st = client.get("/api/assistant/status").json()
    if not settings.GEMINI_API_KEY and not settings.OPENAI_API_KEY:
        assert st["ai_configured"] is False
        res = client.post(
            "/api/assistant/suggest",
            json={"vehicle_slug": "aurelia-gt", "prompt": "black and bronze exterior", "mode": "auto"},
        ).json()
        assert res["ai_configured"] is False
        assert res["mode_used"] == "unavailable"

    # Explicit deterministic catalog matcher works transparently
    matcher = client.post(
        "/api/assistant/suggest",
        json={"vehicle_slug": "aurelia-gt", "prompt": "luxury tan leather interior and bronze exterior", "mode": "catalog_matcher"},
    )
    assert matcher.status_code == 200
    assert matcher.json()["mode_used"] == "catalog_matcher"
    assert "seat_material" in matcher.json()["proposed_options"]


def test_admin_rbac_analytics_and_asset_validation(client: TestClient):
    settings = get_settings()
    user_token = _login(client, settings.DEMO_USER_EMAIL, settings.DEMO_USER_PASSWORD)
    admin_token = _login(client, settings.ADMIN_EMAIL, settings.ADMIN_PASSWORD)

    # Regular customer blocked from admin endpoints
    assert client.get("/api/admin/analytics", headers={"Authorization": f"Bearer {user_token}"}).status_code == 403

    # Admin analytics returns real DB stats
    analytics = client.get("/api/admin/analytics", headers={"Authorization": f"Bearer {admin_token}"})
    assert analytics.status_code == 200
    assert analytics.json()["summary"]["published_vehicles"] == 5

    # Asset validation
    val = client.get("/api/admin/assets/aurelia-gt/validate", headers={"Authorization": f"Bearer {admin_token}"})
    assert val.status_code == 200
    assert val.json()["valid"] is True
    assert val.json()["missing_components"] == []
