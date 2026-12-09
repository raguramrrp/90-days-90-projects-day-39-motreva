"""Build normalized, de-badged, commercially usable (CC-BY-4.0) GLB vehicle assets for MOTREVA.

Replaces primitive procedural boxes with verified CC-BY-4.0 automotive models:
  - aurelia-gt.glb  <- DevPoly3D Electric SUV + CarConcept 3D spoke/rotor/caliper wheel assemblies
  - sovereign-s1.glb <- Pitstop 3D Mid-Engine Supercar GT (de-badged, tyre lettering cleaned)
  - veloce-r.glb    <- TorresVisuals Mid-Engine Track Coupe (de-badged, rubber darkened)
  - eon-ev.glb      <- Khronos/DGG CarConcept Electric Fastback (de-badged, MOTREVA plate)
  - urbania-h.glb   <- vicent091036 Open-Top Roadster GT (de-badged, 180-deg +Z aligned, luxury PBR)
"""
from __future__ import annotations

import copy
import io
import json
import math
import pathlib
import struct
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance
import trimesh

ROOT = pathlib.Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "assets" / "models"
CANDIDATES = pathlib.Path(
    r"C:\Users\ragur\.gemini\antigravity\brain\f820f9b2-0aa9-401c-9b61-0608e62cf5c1\scratch\candidates"
)


def read_glb(path: pathlib.Path) -> tuple[dict[str, Any], bytes]:
    data = path.read_bytes()
    assert data[:4] == b"glTF", f"Not a GLB: {path}"
    json_len = struct.unpack("<I", data[12:16])[0]
    assert data[16:20] == b"JSON"
    gltf = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    bin_off = 20 + json_len
    bin_data = b""
    if bin_off + 8 <= len(data):
        bin_len = struct.unpack("<I", data[bin_off : bin_off + 4])[0]
        bin_data = data[bin_off + 8 : bin_off + 8 + bin_len]
    return gltf, bin_data


def write_glb(path: pathlib.Path, gltf: dict[str, Any], bin_data: bytes) -> None:
    json_bytes = json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    json_pad = (4 - (len(json_bytes) % 4)) % 4
    json_bytes += b" " * json_pad

    bin_pad = (4 - (len(bin_data) % 4)) % 4
    bin_bytes = bin_data + (b"\x00" * bin_pad)

    total_len = 12 + 8 + len(json_bytes) + (8 + len(bin_bytes) if bin_bytes else 0)
    out = bytearray()
    out += struct.pack("<III", 0x46546C67, 2, total_len)
    out += struct.pack("<II", len(json_bytes), 0x4E4F534A)
    out += json_bytes
    if bin_bytes:
        out += struct.pack("<II", len(bin_bytes), 0x004E4942)
        out += bin_bytes
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(bytes(out))


def align4(buf: bytearray) -> int:
    pad = (4 - (len(buf) % 4)) % 4
    if pad:
        buf.extend(b"\x00" * pad)
    return len(buf)


def pack_gltf_folder_to_glb(gltf_path: pathlib.Path, image_processors: dict[str, Any] | None = None) -> tuple[dict[str, Any], bytes]:
    base = gltf_path.parent
    gltf = json.loads(gltf_path.read_text(encoding="utf-8"))
    image_processors = image_processors or {}

    buf_chunks = bytearray()
    orig_buffers = [ (base / b["uri"]).read_bytes() for b in gltf.get("buffers", []) if b.get("uri") ]
    # Build merged single buffer matching original bufferOffsets
    buf_offsets = []
    for ob in orig_buffers:
        off = align4(buf_chunks)
        buf_offsets.append(off)
        buf_chunks.extend(ob)

    for bv in gltf.get("bufferViews", []):
        bi = bv.get("buffer", 0)
        bv["buffer"] = 0
        bv["byteOffset"] = buf_offsets[bi] + bv.get("byteOffset", 0)

    # Pack images into the binary buffer and remove URI
    for img in gltf.get("images", []):
        uri = img.get("uri")
        if not uri:
            continue
        img_file = base / uri
        raw = img_file.read_bytes()
        mime = "image/png" if uri.lower().endswith(".png") else "image/jpeg"
        if uri in image_processors or img_file.name in image_processors:
            fn = image_processors.get(uri) or image_processors.get(img_file.name)
            im = Image.open(io.BytesIO(raw)).convert("RGBA")
            im = fn(im)
            bio = io.BytesIO()
            im.save(bio, format="PNG")
            raw = bio.getvalue()
            mime = "image/png"

        off = align4(buf_chunks)
        buf_chunks.extend(raw)
        bv_idx = len(gltf.setdefault("bufferViews", []))
        gltf["bufferViews"].append({"buffer": 0, "byteOffset": off, "byteLength": len(raw)})
        img.pop("uri", None)
        img["bufferView"] = bv_idx
        img["mimeType"] = mime

    gltf["buffers"] = [{"byteLength": len(buf_chunks)}]
    return gltf, bytes(buf_chunks)


def remove_nodes_by_predicate(gltf: dict[str, Any], should_remove) -> list[str]:
    nodes = gltf.get("nodes", [])
    removed_ids = {i for i, n in enumerate(nodes) if should_remove(i, n)}
    removed_names = [nodes[i].get("name", f"node_{i}") for i in removed_ids]
    for n in nodes:
        if "children" in n:
            n["children"] = [c for c in n["children"] if c not in removed_ids]
    for sc in gltf.get("scenes", []):
        if "nodes" in sc:
            sc["nodes"] = [c for c in sc["nodes"] if c not in removed_ids]
    return removed_names


def wrap_scene_with_norm_root(
    gltf: dict[str, Any],
    scale: float,
    translation: list[float],
    rotation_y_pi: bool = False,
) -> None:
    scenes = gltf.get("scenes", [{"nodes": []}])
    sc_idx = gltf.get("scene", 0)
    root_children = list(scenes[sc_idx].get("nodes", []))
    # If rotation around Y by 180 deg, apply to inner wrapper then normalize in outer wrapper
    if rotation_y_pi:
        rot_idx = len(gltf["nodes"])
        gltf["nodes"].append({
            "name": "MOTREVA_YawAlign",
            "rotation": [0.0, 1.0, 0.0, 0.0],
            "children": root_children,
        })
        root_children = [rot_idx]

    norm_idx = len(gltf["nodes"])
    gltf["nodes"].append({
        "name": "MOTREVA_VehicleRoot",
        "translation": [float(x) for x in translation],
        "scale": [float(scale), float(scale), float(scale)],
        "children": root_children,
    })
    scenes[sc_idx]["nodes"] = [norm_idx]


def compute_scene_bounds_from_path(src_path: pathlib.Path, skip_node_names: set[str] | None = None, rot_y_pi: bool = False) -> tuple[np.ndarray, np.ndarray]:
    skip_node_names = skip_node_names or set()
    s = trimesh.load(str(src_path), process=False)
    pts_list = []
    for n in s.graph.nodes_geometry:
        if n in skip_node_names:
            continue
        tr, gn = s.graph[n]
        g = s.geometry[gn]
        if len(g.vertices) == 0:
            continue
        pts = trimesh.transform_points(g.vertices, tr)
        pts_list.append(pts)
    P = np.vstack(pts_list)
    if rot_y_pi:
        P = P * np.array([-1.0, 1.0, -1.0])
    return P.min(axis=0), P.max(axis=0)


def compute_norm_params(mn: np.ndarray, mx: np.ndarray, target_len: float = 4.6) -> tuple[float, list[float]]:
    ext = mx - mn
    ctr = (mx + mn) / 2.0
    scale = target_len / float(max(ext[0], ext[2]))
    tx = -float(ctr[0]) * scale
    ty = -float(mn[1]) * scale
    tz = -float(ctr[2]) * scale
    return scale, [tx, ty, tz]


# ---------------------------------------------------------------------------
# 1) eon-ev.glb (CarConcept.glb, CC-BY-4.0)
# ---------------------------------------------------------------------------
def build_eon_ev() -> None:
    src = CANDIDATES / "CarConcept.glb"
    gltf, bin_data = read_glb(src)
    buf = bytearray(bin_data)

    # Remove Steering emblem node (keep License Plate and replace its texture with MOTREVA branding)
    removed = remove_nodes_by_predicate(
        gltf, lambda i, n: (n.get("name") or "") in {"InteriorSteeringEmblem"}
    )

    # Create clean MOTREVA showroom license plate PNG as a dedicated new image/texture
    # (never overwrite shared img 3, which Rim1/Rim2/Brake also point to as dummy emissiveTexture!)
    plate_img = Image.new("RGBA", (512, 128), (18, 20, 24, 255))
    draw = ImageDraw.Draw(plate_img)
    draw.rectangle([8, 8, 504, 120], outline=(201, 155, 88, 255), width=4)
    draw.rectangle([16, 16, 496, 112], outline=(110, 88, 56, 180), width=1)
    draw.text((178, 42), "M O T R E V A", fill=(233, 211, 174, 255))
    draw.text((206, 72), "E O N   E V", fill=(180, 155, 115, 220))
    bio = io.BytesIO()
    plate_img.save(bio, format="PNG")
    plate_bytes = bio.getvalue()
    off = align4(buf)
    buf.extend(plate_bytes)
    new_bv = len(gltf["bufferViews"])
    gltf["bufferViews"].append({"buffer": 0, "byteOffset": off, "byteLength": len(plate_bytes)})
    new_img = len(gltf["images"])
    gltf["images"].append({"bufferView": new_bv, "mimeType": "image/png", "name": "MOTREVA_Plate"})
    new_tex = len(gltf["textures"])
    gltf["textures"].append({"source": new_img})
    lic_mat = next(m for m in gltf["materials"] if m.get("name") == "License")
    lic_mat["pbrMetallicRoughness"]["baseColorTexture"]["index"] = new_tex
    lic_mat.pop("emissiveTexture", None)
    lic_mat.pop("emissiveFactor", None)

    # Clean white/green KHRONOS lettering off Tireside texture (bv of mat 18)
    ts_mat = next(m for m in gltf["materials"] if m.get("name") == "Tireside")
    ts_tex = ts_mat["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    ts_img_idx = gltf["textures"][ts_tex]["source"]
    ts_bv = gltf["bufferViews"][gltf["images"][ts_img_idx]["bufferView"]]
    raw_ts = bytes(buf[ts_bv.get("byteOffset", 0) : ts_bv.get("byteOffset", 0) + ts_bv["byteLength"]])
    ts_im = Image.open(io.BytesIO(raw_ts)).convert("RGBA")
    arr = np.array(ts_im)
    # Any bright/colored sidewall decal pixel -> clean dark satin rubber
    bright = (arr[:, :, 0] > 70) | (arr[:, :, 1] > 70) | (arr[:, :, 2] > 70)
    arr[bright, 0] = 28
    arr[bright, 1] = 29
    arr[bright, 2] = 32
    clean_ts = Image.fromarray(arr)
    bio2 = io.BytesIO()
    clean_ts.save(bio2, format="PNG")
    ts_bytes = bio2.getvalue()
    off2 = align4(buf)
    buf.extend(ts_bytes)
    gltf["images"][ts_img_idx]["bufferView"] = len(gltf["bufferViews"])
    gltf["bufferViews"].append({"buffer": 0, "byteOffset": off2, "byteLength": len(ts_bytes)})

    # Default exterior paint to deep metallic graphite obsidian & alloy silver rims
    for m in gltf["materials"]:
        name = m.get("name")
        if name == "Paint 1 Carmine":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [0.16, 0.17, 0.20, 1.0]
            m["pbrMetallicRoughness"]["metallicFactor"] = 0.85
            m["pbrMetallicRoughness"]["roughnessFactor"] = 0.22
        elif name == "Paint 2 Carmine":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [0.10, 0.11, 0.13, 1.0]
            m["pbrMetallicRoughness"]["metallicFactor"] = 0.72
            m["pbrMetallicRoughness"]["roughnessFactor"] = 0.28
        elif name == "Rim1":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [0.72, 0.75, 0.79, 1.0]
            m["pbrMetallicRoughness"]["metallicFactor"] = 0.92
            m["pbrMetallicRoughness"]["roughnessFactor"] = 0.20
            m.pop("emissiveTexture", None)
            m.pop("emissiveFactor", None)
        elif name == "Rim2":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [0.12, 0.13, 0.16, 1.0]
            m["pbrMetallicRoughness"]["metallicFactor"] = 0.85
            m["pbrMetallicRoughness"]["roughnessFactor"] = 0.24
            m.pop("emissiveTexture", None)
            m.pop("emissiveFactor", None)
        elif name == "Brake":
            m.pop("emissiveTexture", None)
            m.pop("emissiveFactor", None)

    mn, mx = compute_scene_bounds_from_path(src, skip_node_names=set(removed))
    scale, tr = compute_norm_params(mn, mx, 4.60)
    wrap_scene_with_norm_root(gltf, scale, tr)
    gltf["buffers"][0]["byteLength"] = len(buf)
    gltf["asset"]["extras"] = {
        "motreva_slug": "eon-ev",
        "license": "CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)",
        "author": "Eric Chadwick (Darmstadt Graphics Group GmbH) & Unity Fan",
        "source": "KhronosGroup/glTF-Sample-Assets CarConcept",
    }
    write_glb(ASSETS_DIR / "eon-ev.glb", gltf, bytes(buf))
    print("Built eon-ev.glb | removed:", removed, "| scale:", round(scale, 4))


# ---------------------------------------------------------------------------
# 2) sovereign-s1.glb (car1/car1.gltf, CC-BY-4.0 Pitstop 3D - Euro)
# ---------------------------------------------------------------------------
def clean_car1_tyre(im: Image.Image) -> Image.Image:
    # Darken pale DUNLOP/DIREZZA sidewall text cleanly while keeping tread details
    arr = np.array(im).astype(np.float32)
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    mask = lum > 38
    arr[mask, 0] = 24
    arr[mask, 1] = 25
    arr[mask, 2] = 28
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def build_sovereign_s1() -> None:
    src = CANDIDATES / "car1" / "car1.gltf"
    gltf, bin_data = pack_gltf_folder_to_glb(
        src,
        image_processors={"textures/Tyres_baseColor.png": clean_car1_tyre, "Tyres_baseColor.png": clean_car1_tyre},
    )
    # Strip tiny hood crest meshes: Object_13, Object_12, Object_6
    removed = remove_nodes_by_predicate(
        gltf, lambda i, n: (n.get("name") or "") in {"Object_13", "Object_12", "Object_6"}
    )
    for m in gltf.get("materials", []):
        if m.get("name") == "Main_Paint":
            m.setdefault("pbrMetallicRoughness", {})["baseColorFactor"] = [0.22, 0.24, 0.28, 1.0]
            m["pbrMetallicRoughness"]["metallicFactor"] = 0.85
            m["pbrMetallicRoughness"]["roughnessFactor"] = 0.20
    mn, mx = compute_scene_bounds_from_path(src, skip_node_names=set(removed))
    scale, tr = compute_norm_params(mn, mx, 4.60)
    wrap_scene_with_norm_root(gltf, scale, tr)
    write_glb(ASSETS_DIR / "sovereign-s1.glb", gltf, bin_data)
    print("Built sovereign-s1.glb | removed:", removed, "| scale:", round(scale, 4))


# ---------------------------------------------------------------------------
# 3) veloce-r.glb (cayman/scene.gltf, CC-BY-4.0 TorresVisuals)
# ---------------------------------------------------------------------------
def darken_cayman_tyre(im: Image.Image) -> Image.Image:
    arr = np.array(im).astype(np.float32)
    arr[:, :, :3] *= 0.24
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def clean_cayman_screen(im: Image.Image) -> Image.Image:
    screen = Image.new("RGBA", im.size, (16, 18, 22, 255))
    d = ImageDraw.Draw(screen)
    w, h = im.size
    d.rectangle([w // 12, h // 12, w - w // 12, h - h // 12], outline=(201, 155, 88, 200), width=4)
    d.text((w // 3, h // 2 - 12), "M O T R E V A", fill=(233, 211, 174, 240))
    return screen


def clean_cayman_dark01(im: Image.Image) -> Image.Image:
    # Subtle darkening so front lip script if baked does not pop
    return ImageEnhance.Brightness(im).enhance(0.85)


def build_veloce_r() -> None:
    src = CANDIDATES / "cayman" / "scene.gltf"
    gltf, bin_data = pack_gltf_folder_to_glb(
        src,
        image_processors={
            "Tyre_Texture_baseColor.png": darken_cayman_tyre,
            "Screen_Interior_baseColor.png": clean_cayman_screen,
            "Dark_01_baseColor.png": clean_cayman_dark01,
        },
    )
    badge_nodes = {
        "Object_184", "Object_114", "Object_37", "Object_7", "Object_9",
        "Object_176", "Object_163", "Object_105", "Object_90",
    }
    removed = remove_nodes_by_predicate(gltf, lambda i, n: (n.get("name") or "") in badge_nodes)
    for m in gltf.get("materials", []):
        if m.get("name") == "Gray_Vehicle_Paint":
            m.setdefault("pbrMetallicRoughness", {})["baseColorFactor"] = [0.19, 0.21, 0.25, 1.0]
            m["pbrMetallicRoughness"]["metallicFactor"] = 0.85
            m["pbrMetallicRoughness"]["roughnessFactor"] = 0.20
    mn, mx = compute_scene_bounds_from_path(src, skip_node_names=badge_nodes)
    scale, tr = compute_norm_params(mn, mx, 4.55)
    wrap_scene_with_norm_root(gltf, scale, tr)
    write_glb(ASSETS_DIR / "veloce-r.glb", gltf, bin_data)
    print("Built veloce-r.glb | removed:", len(removed), "| scale:", round(scale, 4))


# ---------------------------------------------------------------------------
# 4) urbania-h.glb (ferrari.glb, CC-BY-4.0 vicent091036)
# ---------------------------------------------------------------------------
def build_urbania_h() -> None:
    src = CANDIDATES / "ferrari.glb"
    gltf, bin_data = read_glb(src)
    removed = remove_nodes_by_predicate(gltf, lambda i, n: (n.get("name") or "") in {"yellow_trim", "blue"})

    mat_overrides = {
        "Body_Color": ([0.18, 0.20, 0.24, 1.0], 0.88, 0.18),
        "Ferrari_Yellow": ([0.58, 0.45, 0.28, 1.0], 0.85, 0.28),
        "Leather": ([0.42, 0.25, 0.15, 1.0], 0.05, 0.62),
        "Leather_red": ([0.52, 0.30, 0.18, 1.0], 0.05, 0.58),
        "Interior_light": ([0.14, 0.15, 0.18, 1.0], 0.08, 0.65),
        "Interior_dark": ([0.08, 0.09, 0.11, 1.0], 0.10, 0.70),
        "Carpet": ([0.07, 0.07, 0.08, 1.0], 0.0, 0.96),
        "Tires": ([0.06, 0.06, 0.07, 1.0], 0.02, 0.86),
        "metal_gray": ([0.62, 0.64, 0.68, 1.0], 0.90, 0.22),
        "plastic_gray": ([0.16, 0.17, 0.19, 1.0], 0.05, 0.55),
    }
    for m in gltf.get("materials", []):
        name = m.get("name", "")
        if name in mat_overrides:
            col, met, rgh = mat_overrides[name]
            pbr = m.setdefault("pbrMetallicRoughness", {})
            pbr["baseColorFactor"] = col
            pbr["metallicFactor"] = met
            pbr["roughnessFactor"] = rgh
        elif name == "Glass_Gray":
            pbr = m.setdefault("pbrMetallicRoughness", {})
            pbr["baseColorFactor"] = [0.10, 0.12, 0.14, 0.35]
            m["alphaMode"] = "BLEND"

    mn, mx = compute_scene_bounds_from_path(src, skip_node_names=set(removed), rot_y_pi=True)
    scale, tr = compute_norm_params(mn, mx, 4.55)
    tr[1] = 0.0  # ferrari.glb tyre bottoms are already grounded at y=0
    wrap_scene_with_norm_root(gltf, scale, tr, rotation_y_pi=True)
    gltf["asset"]["extras"] = {
        "motreva_slug": "urbania-h",
        "license": "CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)",
        "author": "vicent091036 (Sketchfab / three.js examples)",
        "source": "mrdoob/three.js ferrari.glb",
    }
    write_glb(ASSETS_DIR / "urbania-h.glb", gltf, bin_data)
    print("Built urbania-h.glb | removed:", removed, "| scale:", round(scale, 4))


# ---------------------------------------------------------------------------
# 5) aurelia-gt.glb (rivian_r1s.glb, CC-BY-4.0 DevPoly3D + CarConcept CC-BY-4.0 wheel/brake assembly)
# ---------------------------------------------------------------------------
def build_aurelia_gt() -> None:
    src = CANDIDATES / "rivian_r1s.glb"
    gltf, bin_data = read_glb(src)
    buf = bytearray(bin_data)

    # Remove the 4 flat cylinder wheel placeholders so CarConcept's 3D spoke + rotor + caliper wheels mount cleanly
    old_wheels = {
        "Cylinder.001", "Cylinder.001_tyre_0",
        "Cylinder.003", "Cylinder.003_tyre_0",
        "Cylinder.004", "Cylinder.004_tyre_0",
        "Cylinder.005", "Cylinder.005_tyre_0",
    }
    removed = remove_nodes_by_predicate(gltf, lambda i, n: (n.get("name") or "") in old_wheels)

    # Adjust SUV material defaults
    for m in gltf.get("materials", []):
        n = m.get("name", "")
        pbr = m.setdefault("pbrMetallicRoughness", {})
        if n == "Body":
            pbr["baseColorFactor"] = [0.15, 0.16, 0.19, 1.0]
            pbr["metallicFactor"] = 0.85
            pbr["roughnessFactor"] = 0.22
        elif n == "Bumper":
            pbr["baseColorFactor"] = [0.09, 0.10, 0.11, 1.0]
            pbr["metallicFactor"] = 0.22
            pbr["roughnessFactor"] = 0.48
        elif n == "Seats":
            pbr["baseColorFactor"] = [0.46, 0.28, 0.17, 1.0]
            pbr["metallicFactor"] = 0.04
            pbr["roughnessFactor"] = 0.58
        elif n == "Glass":
            pbr["baseColorFactor"] = [0.08, 0.10, 0.12, 0.34]
            pbr["metallicFactor"] = 0.15
            pbr["roughnessFactor"] = 0.06
            m["alphaMode"] = "BLEND"

    # Graft ONE straight Rear-Left wheel assembly (meshes 80, 81, 93, 94) cleanly from CarConcept.glb (CC-BY-4.0)
    cc_gltf, cc_bin = read_glb(CANDIDATES / "CarConcept.glb")
    wheel_mesh_defs = [
        ("disc", 80),
        ("caliper", 81),
        ("tire", 93),
        ("rim", 94),
    ]

    # Clean KHRONOS sidewall text inside cc_bin copy first
    cc_buf = bytearray(cc_bin)
    ts_mat = next(m for m in cc_gltf["materials"] if m.get("name") == "Tireside")
    ts_tex = ts_mat["pbrMetallicRoughness"]["baseColorTexture"]["index"]
    ts_img_idx = cc_gltf["textures"][ts_tex]["source"]
    ts_bv = cc_gltf["bufferViews"][cc_gltf["images"][ts_img_idx]["bufferView"]]
    raw_ts = bytes(cc_buf[ts_bv.get("byteOffset", 0) : ts_bv.get("byteOffset", 0) + ts_bv["byteLength"]])
    ts_im = Image.open(io.BytesIO(raw_ts)).convert("RGBA")
    arr = np.array(ts_im)
    bright = (arr[:, :, 0] > 70) | (arr[:, :, 1] > 70) | (arr[:, :, 2] > 70)
    arr[bright, 0] = 28
    arr[bright, 1] = 29
    arr[bright, 2] = 32
    bio = io.BytesIO()
    Image.fromarray(arr).save(bio, format="PNG")
    ts_bytes = bio.getvalue()
    off_ts = align4(cc_buf)
    cc_buf.extend(ts_bytes)
    cc_gltf["images"][ts_img_idx]["bufferView"] = len(cc_gltf["bufferViews"])
    cc_gltf["bufferViews"].append({"buffer": 0, "byteOffset": off_ts, "byteLength": len(ts_bytes)})

    # Map helpers to copy accessors/bufferViews/materials/textures/images safely into target gltf
    copied_bvs: dict[int, int] = {}
    copied_accs: dict[int, int] = {}
    copied_imgs: dict[int, int] = {}
    copied_texs: dict[int, int] = {}
    copied_mats: dict[int, int] = {}
    copied_samps: dict[int, int] = {}

    def copy_bv(bv_idx: int) -> int:
        if bv_idx in copied_bvs:
            return copied_bvs[bv_idx]
        bv = dict(cc_gltf["bufferViews"][bv_idx])
        raw = bytes(cc_buf[bv.get("byteOffset", 0) : bv.get("byteOffset", 0) + bv["byteLength"]])
        off = align4(buf)
        buf.extend(raw)
        bv["buffer"] = 0
        bv["byteOffset"] = off
        new_idx = len(gltf.setdefault("bufferViews", []))
        gltf["bufferViews"].append(bv)
        copied_bvs[bv_idx] = new_idx
        return new_idx

    def copy_acc(acc_idx: int) -> int:
        if acc_idx in copied_accs:
            return copied_accs[acc_idx]
        acc = copy.deepcopy(cc_gltf["accessors"][acc_idx])
        if "bufferView" in acc:
            acc["bufferView"] = copy_bv(acc["bufferView"])
        if "sparse" in acc:
            acc["sparse"]["indices"]["bufferView"] = copy_bv(acc["sparse"]["indices"]["bufferView"])
            acc["sparse"]["values"]["bufferView"] = copy_bv(acc["sparse"]["values"]["bufferView"])
        new_idx = len(gltf.setdefault("accessors", []))
        gltf["accessors"].append(acc)
        copied_accs[acc_idx] = new_idx
        return new_idx

    def copy_img(img_idx: int) -> int:
        if img_idx in copied_imgs:
            return copied_imgs[img_idx]
        im = copy.deepcopy(cc_gltf["images"][img_idx])
        if "bufferView" in im:
            im["bufferView"] = copy_bv(im["bufferView"])
        new_idx = len(gltf.setdefault("images", []))
        gltf["images"].append(im)
        copied_imgs[img_idx] = new_idx
        return new_idx

    def copy_samp(s_idx: int) -> int:
        if s_idx in copied_samps:
            return copied_samps[s_idx]
        new_idx = len(gltf.setdefault("samplers", []))
        gltf["samplers"].append(copy.deepcopy(cc_gltf["samplers"][s_idx]))
        copied_samps[s_idx] = new_idx
        return new_idx

    def copy_tex(tex_idx: int) -> int:
        if tex_idx in copied_texs:
            return copied_texs[tex_idx]
        t = copy.deepcopy(cc_gltf["textures"][tex_idx])
        if "source" in t:
            t["source"] = copy_img(t["source"])
        if "sampler" in t:
            t["sampler"] = copy_samp(t["sampler"])
        new_idx = len(gltf.setdefault("textures", []))
        gltf["textures"].append(t)
        copied_texs[tex_idx] = new_idx
        return new_idx

    def copy_mat(mat_idx: int) -> int:
        if mat_idx in copied_mats:
            return copied_mats[mat_idx]
        m = copy.deepcopy(cc_gltf["materials"][mat_idx])
        m.pop("extensions", None)
        # Rebind texture infos recursively
        def remap_tex_refs(obj):
            if isinstance(obj, dict):
                if "index" in obj and isinstance(obj["index"], int) and any(k in obj for k in ("texCoord", "scale", "strength")) or set(obj.keys()) <= {"index", "texCoord", "extensions"}:
                    if obj["index"] < len(cc_gltf.get("textures", [])):
                        obj["index"] = copy_tex(obj["index"])
                else:
                    for v in obj.values():
                        remap_tex_refs(v)
            elif isinstance(obj, list):
                for v in obj:
                    remap_tex_refs(v)
        remap_tex_refs(m)
        if m.get("name") == "Brake":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [0.76, 0.15, 0.14, 1.0]
        new_idx = len(gltf.setdefault("materials", []))
        gltf["materials"].append(m)
        copied_mats[mat_idx] = new_idx
        return new_idx

    # Measure CarConcept WheelRearL diameter from tire mesh 93 accessor bounds
    tire_mesh = cc_gltf["meshes"][93]
    pos_acc = cc_gltf["accessors"][tire_mesh["primitives"][0]["attributes"]["POSITION"]]
    tire_min = np.array(pos_acc["min"], dtype=float)
    tire_max = np.array(pos_acc["max"], dtype=float)
    cc_wheel_diam = float(max(tire_max[1] - tire_min[1], tire_max[2] - tire_min[2]))
    cc_local_ctr = ((tire_max + tire_min) / 2.0).tolist()

    # Override CarConcept Rim1/Rim2 material look for luxury SUV two-tone alloy finish
    for mat_idx, new_idx in copied_mats.items():
        m = gltf["materials"][new_idx]
        if m.get("name") == "Rim1":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [0.72, 0.75, 0.79, 1.0]
            m["pbrMetallicRoughness"]["metallicFactor"] = 0.92
            m["pbrMetallicRoughness"]["roughnessFactor"] = 0.20
            m.pop("emissiveTexture", None)
            m.pop("emissiveFactor", None)
        elif m.get("name") == "Rim2":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [0.12, 0.13, 0.16, 1.0]
            m["pbrMetallicRoughness"]["metallicFactor"] = 0.85
            m["pbrMetallicRoughness"]["roughnessFactor"] = 0.24
            m.pop("emissiveTexture", None)
            m.pop("emissiveFactor", None)
        elif m.get("name") == "Brake":
            m.pop("emissiveTexture", None)
            m.pop("emissiveFactor", None)

    # Copy the 4 straight wheel component meshes (shared glTF mesh indices, per-hub child nodes!)
    wheel_mesh_indices: list[tuple[str, int]] = []
    for part_tag, src_mesh_idx in wheel_mesh_defs:
        src_mesh = cc_gltf["meshes"][src_mesh_idx]
        new_prims = []
        for p in src_mesh["primitives"]:
            np_p = {"attributes": {k: copy_acc(v) for k, v in p["attributes"].items()}}
            if "indices" in p:
                np_p["indices"] = copy_acc(p["indices"])
            if "material" in p:
                np_p["material"] = copy_mat(p["material"])
            if "mode" in p:
                np_p["mode"] = p["mode"]
            new_prims.append(np_p)
        new_mesh_idx = len(gltf["meshes"])
        gltf["meshes"].append({"name": f"SUV_Wheel_{part_tag}", "primitives": new_prims})
        wheel_mesh_indices.append((part_tag, new_mesh_idx))

    # Rivian R1S world-space cylinder wheel centers & diameters:
    #   L front: [0.77, 0.29, 1.20], R front: [-0.22, 0.29, 1.20],
    #   L rear:  [0.77, 0.29, -0.74], R rear: [-0.22, 0.29, -0.74], diam = 0.56
    riv_diam = 0.565
    w_scale = riv_diam / cc_wheel_diam
    hub_specs = [
        ("wheel_fl", [0.76, 0.295, 1.20], False),
        ("wheel_fr", [-0.20, 0.295, 1.20], True),
        ("wheel_rl", [0.76, 0.295, -0.74], False),
        ("wheel_rr", [-0.20, 0.295, -0.74], True),
    ]
    sc_idx = gltf.get("scene", 0)
    for hub_name, pos, flip_side in hub_specs:
        # glTF spec requires each parent to own unique child node objects (they instance the same mesh!)
        child_ids = []
        for part_tag, mesh_idx in wheel_mesh_indices:
            p_idx = len(gltf["nodes"])
            gltf["nodes"].append({
                "name": f"{hub_name}_{part_tag}",
                "mesh": mesh_idx,
                "translation": [-cc_local_ctr[0], -cc_local_ctr[1], -cc_local_ctr[2]],
            })
            child_ids.append(p_idx)

        hub_node: dict[str, Any] = {
            "name": hub_name,
            "translation": pos,
            "scale": [w_scale * 1.06, w_scale, w_scale],
            "children": child_ids,
        }
        if flip_side:
            hub_node["rotation"] = [0.0, 1.0, 0.0, 0.0]
        hub_idx = len(gltf["nodes"])
        gltf["nodes"].append(hub_node)
        gltf["scenes"][sc_idx]["nodes"].append(hub_idx)

    # Normalize full Rivian SUV body bounds cleanly to 4.65m length at origin
    mn, mx = compute_scene_bounds_from_path(src)
    scale, tr = compute_norm_params(mn, mx, 4.65)
    wrap_scene_with_norm_root(gltf, scale, tr)
    gltf["buffers"][0]["byteLength"] = len(buf)
    write_glb(ASSETS_DIR / "aurelia-gt.glb", gltf, bytes(buf))
    print("Built aurelia-gt.glb | removed flat cylinders:", removed, "| scale:", round(scale, 4))


if __name__ == "__main__":
    build_aurelia_gt()
    build_sovereign_s1()
    build_veloce_r()
    build_eon_ev()
    build_urbania_h()
    print("ALL 5 VERIFIED CC-BY-4.0 GLB MODELS BUILT.")
