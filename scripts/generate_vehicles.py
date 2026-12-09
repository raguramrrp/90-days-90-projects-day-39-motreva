"""
MOTRÉVA — Parametric Multi-Component Automotive GLB Generator
Generates original, commercially clean, high-detail glTF 2.0 (.glb) vehicle models
with 40+ independently addressable component nodes for Three.js PBR customization.

Coordinate system (glTF right-handed, Y-up, meters):
  +X : Vehicle Left (Port)  | -X : Vehicle Right (Starboard)
  +Y : Up                   | Ground plane at Y = 0.0
  +Z : Front (Nose)         | -Z : Rear (Tail)
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Iterable

import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial


ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "models"


@dataclass(frozen=True)
class VehicleSpec:
    slug: str
    name: str
    length: float
    width: float
    height: float
    wheelbase: float
    front_axle_z: float
    rear_axle_z: float
    track_width: float
    wheel_radius: float
    rim_radius: float
    tyre_width: float
    ground_clearance: float
    bonnet_height: float
    beltline_y: float
    roof_y: float
    hood_end_z: float
    cabin_start_z: float
    cabin_end_z: float
    tail_taper: float
    body_style: str  # suv | sedan | coupe | ev | hatchback
    default_paint_rgba: tuple[int, int, int, int] = (34, 38, 44, 255)


VEHICLE_SPECS: list[VehicleSpec] = [
    VehicleSpec(
        slug="aurelia-gt",
        name="MOTRÉVA Aurelia GT",
        length=4.92,
        width=2.00,
        height=1.68,
        wheelbase=2.96,
        front_axle_z=1.50,
        rear_axle_z=-1.46,
        track_width=1.70,
        wheel_radius=0.385,
        rim_radius=0.275,
        tyre_width=0.275,
        ground_clearance=0.21,
        bonnet_height=1.08,
        beltline_y=1.16,
        roof_y=1.68,
        hood_end_z=0.72,
        cabin_start_z=0.62,
        cabin_end_z=-1.92,
        tail_taper=0.84,
        body_style="suv",
        default_paint_rgba=(32, 35, 41, 255),
    ),
    VehicleSpec(
        slug="sovereign-s1",
        name="MOTRÉVA Sovereign S1",
        length=5.06,
        width=1.94,
        height=1.44,
        wheelbase=3.02,
        front_axle_z=1.54,
        rear_axle_z=-1.48,
        track_width=1.66,
        wheel_radius=0.355,
        rim_radius=0.260,
        tyre_width=0.255,
        ground_clearance=0.145,
        bonnet_height=0.86,
        beltline_y=0.96,
        roof_y=1.44,
        hood_end_z=0.70,
        cabin_start_z=0.58,
        cabin_end_z=-1.36,
        tail_taper=0.80,
        body_style="sedan",
        default_paint_rgba=(44, 48, 56, 255),
    ),
    VehicleSpec(
        slug="veloce-r",
        name="MOTRÉVA Veloce R",
        length=4.68,
        width=1.98,
        height=1.30,
        wheelbase=2.76,
        front_axle_z=1.40,
        rear_axle_z=-1.36,
        track_width=1.70,
        wheel_radius=0.350,
        rim_radius=0.265,
        tyre_width=0.285,
        ground_clearance=0.12,
        bonnet_height=0.78,
        beltline_y=0.88,
        roof_y=1.30,
        hood_end_z=0.55,
        cabin_start_z=0.45,
        cabin_end_z=-1.48,
        tail_taper=0.78,
        body_style="coupe",
        default_paint_rgba=(138, 22, 32, 255),
    ),
    VehicleSpec(
        slug="eon-ev",
        name="MOTRÉVA Eon EV",
        length=4.84,
        width=1.96,
        height=1.54,
        wheelbase=2.98,
        front_axle_z=1.52,
        rear_axle_z=-1.46,
        track_width=1.68,
        wheel_radius=0.370,
        rim_radius=0.270,
        tyre_width=0.260,
        ground_clearance=0.175,
        bonnet_height=0.92,
        beltline_y=1.04,
        roof_y=1.54,
        hood_end_z=0.78,
        cabin_start_z=0.66,
        cabin_end_z=-1.80,
        tail_taper=0.82,
        body_style="ev",
        default_paint_rgba=(215, 220, 228, 255),
    ),
    VehicleSpec(
        slug="urbania-h",
        name="MOTRÉVA Urbania H",
        length=4.38,
        width=1.86,
        height=1.46,
        wheelbase=2.70,
        front_axle_z=1.38,
        rear_axle_z=-1.32,
        track_width=1.60,
        wheel_radius=0.340,
        rim_radius=0.250,
        tyre_width=0.235,
        ground_clearance=0.15,
        bonnet_height=0.88,
        beltline_y=0.98,
        roof_y=1.46,
        hood_end_z=0.64,
        cabin_start_z=0.54,
        cabin_end_z=-1.78,
        tail_taper=0.86,
        body_style="hatchback",
        default_paint_rgba=(28, 48, 72, 255),
    ),
]


def _mat(
    name: str,
    rgba: tuple[int, int, int, int],
    metallic: float = 0.2,
    roughness: float = 0.4,
    emissive: tuple[float, float, float] | None = None,
) -> PBRMaterial:
    base = [c / 255.0 for c in rgba]
    kwargs: dict = {
        "name": name,
        "baseColorFactor": base,
        "metallicFactor": float(metallic),
        "roughnessFactor": float(roughness),
        "doubleSided": False,
    }
    if rgba[3] < 255:
        kwargs["alphaMode"] = "BLEND"
    if emissive is not None:
        kwargs["emissiveFactor"] = list(emissive)
    return PBRMaterial(**kwargs)


def _catmull_rom(pts: np.ndarray, samples_per_seg: int = 8) -> np.ndarray:
    """Smooth Catmull-Rom spline interpolation through 3D control points."""
    n = len(pts)
    if n < 2:
        return pts
    padded = np.vstack([pts[0:1], pts, pts[-1:]])
    out = []
    for i in range(1, n):
        p0, p1, p2, p3 = padded[i - 1], padded[i], padded[i + 1], padded[i + 2]
        for j in range(samples_per_seg):
            t = j / samples_per_seg
            t2 = t * t
            t3 = t2 * t
            pt = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(pt)
    out.append(pts[-1])
    return np.asarray(out, dtype=np.float64)


def _loft_rings(rings: list[np.ndarray], close_loop: bool = False, cap_ends: bool = False) -> trimesh.Trimesh:
    """Loft a sequence of equal-length 3D rings into a clean manifold triangle mesh."""
    rings_arr = [np.asarray(r, dtype=np.float64) for r in rings]
    m = len(rings_arr)
    n = len(rings_arr[0])
    verts = np.vstack(rings_arr)
    faces = []
    for i in range(m - 1):
        r0 = i * n
        r1 = (i + 1) * n
        span = n if close_loop else n - 1
        for j in range(span):
            jn = (j + 1) % n
            a = r0 + j
            b = r0 + jn
            c = r1 + jn
            d = r1 + j
            faces.append([a, b, c])
            faces.append([a, c, d])
    if cap_ends and close_loop and n >= 3:
        center_start = len(verts)
        verts = np.vstack([verts, rings_arr[0].mean(axis=0)])
        for j in range(n):
            faces.append([center_start, (j + 1) % n, j])
        center_end = len(verts)
        verts = np.vstack([verts, rings_arr[-1].mean(axis=0)])
        base = (m - 1) * n
        for j in range(n):
            faces.append([center_end, base + j, base + (j + 1) % n])

    mesh = trimesh.Trimesh(vertices=verts, faces=np.asarray(faces, dtype=np.int64), process=False)
    # Orient EVERY face radially outward from the vehicle centerline spine (0, 0.75, fc.z)
    v0 = verts[mesh.faces[:, 0]]
    v1 = verts[mesh.faces[:, 1]]
    v2 = verts[mesh.faces[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    fc = (v0 + v1 + v2) / 3.0
    spine = np.column_stack([np.zeros(len(fc)), np.full(len(fc), 0.75), fc[:, 2]])
    dots = np.einsum("ij,ij->i", fn, fc - spine)
    flip_mask = dots < 0
    if np.any(flip_mask):
        mesh.faces[flip_mask] = mesh.faces[flip_mask][:, ::-1]
    return mesh


def _box(size: tuple[float, float, float], pos: tuple[float, float, float] = (0, 0, 0), rot_x: float = 0.0, rot_y: float = 0.0, rot_z: float = 0.0) -> trimesh.Trimesh:
    m = trimesh.creation.box(extents=size)
    if rot_x:
        m.apply_transform(trimesh.transformations.rotation_matrix(rot_x, [1, 0, 0]))
    if rot_y:
        m.apply_transform(trimesh.transformations.rotation_matrix(rot_y, [0, 1, 0]))
    if rot_z:
        m.apply_transform(trimesh.transformations.rotation_matrix(rot_z, [0, 0, 1]))
    m.apply_translation(pos)
    return m


def _cyl(radius: float, height: float, sections: int = 36, pos: tuple[float, float, float] = (0, 0, 0), axis: str = "y") -> trimesh.Trimesh:
    m = trimesh.creation.cylinder(radius=radius, height=height, sections=sections)
    if axis == "x":
        m.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2.0, [0, 1, 0]))
    elif axis == "z":
        m.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2.0, [1, 0, 0]))
    m.apply_translation(pos)
    return m


def _torus(major_r: float, minor_r: float, major_seg: int = 44, minor_seg: int = 18) -> trimesh.Trimesh:
    m = trimesh.creation.torus(major_radius=major_r, minor_radius=minor_r, major_sections=major_seg, minor_sections=minor_seg)
    return m


def _combine(meshes: Iterable[trimesh.Trimesh], mat: PBRMaterial | None = None) -> trimesh.Trimesh:
    lst = [m for m in meshes if m is not None and len(m.vertices) > 0]
    if not lst:
        return trimesh.Trimesh()
    combined = trimesh.util.concatenate(lst)
    if mat is not None:
        combined.visual = trimesh.visual.TextureVisuals(material=mat)
    return combined


def _arch_lift(z: float, spec: VehicleSpec) -> float:
    """Compute vertical wheel-arch cutout lift at longitudinal station z."""
    lift = 0.0
    for az in (spec.front_axle_z, spec.rear_axle_z):
        arch_r = spec.wheel_radius + 0.065
        dz = abs(z - az)
        if dz < arch_r:
            u = dz / arch_r
            # Smooth semicircular arch recess
            val = math.sqrt(max(0.0, 1.0 - u * u)) * (arch_r * 0.92)
            lift = max(lift, val)
    return lift


def _half_width_at(z: float, spec: VehicleSpec) -> float:
    """Sculpted planform half-width along Z with muscular fender haunches."""
    half_len = spec.length * 0.5
    z_norm = z / half_len  # -1 rear .. +1 front
    hw = spec.width * 0.5
    # Nose taper
    if z_norm > 0.72:
        t = (z_norm - 0.72) / 0.28
        hw *= 1.0 - 0.14 * (t ** 1.7)
    # Rear taper
    elif z_norm < -0.74:
        t = (-0.74 - z_norm) / 0.26
        hw *= 1.0 - (1.0 - spec.tail_taper) * 0.65 * (t ** 1.5)
    # Subtle waist Coke-bottle sculpting between axles
    if spec.rear_axle_z < z < spec.front_axle_z:
        mid = (spec.front_axle_z + spec.rear_axle_z) * 0.5
        span = (spec.front_axle_z - spec.rear_axle_z) * 0.5
        u = abs(z - mid) / max(span, 0.1)
        hw *= 0.965 + 0.035 * (u ** 2)
    return hw


def _build_body_shell(spec: VehicleSpec, paint_mat: PBRMaterial) -> trimesh.Trimesh:
    """
    Build sculpted main lower & upper body flanks + fenders + pillars + roof frame
    using smooth lofted stations with crisp wheel-arch clearance.
    """
    half_len = spec.length * 0.5
    z_front = half_len - 0.14
    z_rear = -half_len + 0.12

    # Uniform dense Z stations for silky-smooth specular flanks and clean wheel arches
    zs = np.linspace(z_rear, z_front, 76)

    lower_rings: list[np.ndarray] = []
    for z in zs:
        hw = _half_width_at(z, spec)
        arch = _arch_lift(z, spec)
        y_sill = spec.ground_clearance + arch
        x_sill = hw * (0.90 if arch < 0.02 else 0.96)
        x_flare = hw * (1.015 if arch > 0.05 else 0.995)
        y_mid = spec.ground_clearance + 0.24 + arch * 0.55
        if y_mid < y_sill + 0.05:
            y_mid = y_sill + 0.05
        z_frac = (z - z_rear) / (z_front - z_rear)
        y_belt = spec.beltline_y - 0.05 * max(0.0, z_frac - 0.55)
        if spec.body_style == "coupe":
            y_belt += 0.04 * math.sin(z_frac * math.pi)
        x_belt = hw * 0.92
        x_deck = hw * 0.80

        # Carve open cabin tub inside [cabin_end_z, cabin_start_z] so Interior View is unobstructed!
        in_cabin = spec.cabin_end_z <= z <= spec.cabin_start_z
        y_inner = spec.ground_clearance + 0.08 if in_cabin else y_belt + 0.02

        ring = np.array([
            [-x_sill * 0.78, spec.ground_clearance + 0.02, z],
            [-x_sill, y_sill, z],
            [-x_flare, y_mid, z],
            [-x_belt, y_belt, z],
            [-x_deck, y_belt + 0.03, z],
            [-x_deck * 0.85, y_inner, z],
            [x_deck * 0.85, y_inner, z],
            [x_deck, y_belt + 0.03, z],
            [x_belt, y_belt, z],
            [x_flare, y_mid, z],
            [x_sill, y_sill, z],
            [x_sill * 0.78, spec.ground_clearance + 0.02, z],
        ])
        lower_rings.append(ring)

    body_lower = _loft_rings(lower_rings, close_loop=True, cap_ends=True)

    # Greenhouse pillars (A, B, C, D pillars) & roof rails frame
    pillars: list[trimesh.Trimesh] = []
    roof_hw = spec.width * 0.34
    belt_hw = spec.width * 0.45
    y_b = spec.beltline_y + 0.01
    y_r = spec.roof_y - 0.02

    # A-pillar (left & right)
    a_z0, a_z1 = spec.cabin_start_z + 0.16, spec.cabin_start_z - 0.42
    # C/D-pillar (rear)
    c_z0 = spec.cabin_end_z + 0.38
    c_z1 = spec.cabin_end_z - 0.08
    if spec.body_style in ("sedan", "coupe"):
        c_z0 += 0.15
        c_z1 += 0.10

    for side in (-1.0, 1.0):
        # A-pillar loft
        a_pts = np.array([
            [side * belt_hw * 0.96, y_b, a_z0],
            [side * (belt_hw + roof_hw) * 0.5, (y_b + y_r) * 0.52, (a_z0 + a_z1) * 0.5],
            [side * roof_hw * 1.02, y_r, a_z1],
        ])
        a_curve = _catmull_rom(a_pts, 6)
        a_rings = []
        for p in a_curve:
            a_rings.append([
                [p[0] - side * 0.035, p[1], p[2] - 0.03],
                [p[0], p[1] + 0.02, p[2] - 0.03],
                [p[0], p[1] + 0.02, p[2] + 0.03],
                [p[0] - side * 0.035, p[1], p[2] + 0.03],
            ])
        pillars.append(_loft_rings(a_rings, close_loop=True, cap_ends=True))

        # B-pillar
        b_z = (a_z1 + c_z0) * 0.45
        b_rings = [
            [
                [side * belt_hw * 0.94, y_b, b_z - 0.045],
                [side * (belt_hw + 0.01), y_b, b_z - 0.045],
                [side * (belt_hw + 0.01), y_b, b_z + 0.045],
                [side * belt_hw * 0.94, y_b, b_z + 0.045],
            ],
            [
                [side * roof_hw * 0.98, y_r, b_z - 0.04],
                [side * roof_hw * 1.05, y_r, b_z - 0.04],
                [side * roof_hw * 1.05, y_r, b_z + 0.04],
                [side * roof_hw * 0.98, y_r, b_z + 0.04],
            ],
        ]
        pillars.append(_loft_rings(b_rings, close_loop=True, cap_ends=True))

        # Rear C/D pillar (wider sculpted sail panel)
        c_pts = np.array([
            [side * belt_hw * 0.96, y_b, c_z1],
            [side * (belt_hw + roof_hw) * 0.50, (y_b + y_r) * 0.52, (c_z0 + c_z1) * 0.5],
            [side * roof_hw * 1.00, y_r, c_z0],
        ])
        c_curve = _catmull_rom(c_pts, 6)
        c_rings = []
        for p in c_curve:
            c_rings.append([
                [p[0] - side * 0.045, p[1], p[2] - 0.08],
                [p[0], p[1] + 0.02, p[2] - 0.08],
                [p[0], p[1] + 0.02, p[2] + 0.08],
                [p[0] - side * 0.045, p[1], p[2] + 0.08],
            ])
        pillars.append(_loft_rings(c_rings, close_loop=True, cap_ends=True))

        # Cantrail (roof side arch connecting A to C)
        cant_zs = np.linspace(c_z0, a_z1, 14)
        cant_rings = []
        for cz in cant_zs:
            u = (cz - c_z0) / max(a_z1 - c_z0, 0.1)
            arch_y = y_r + 0.025 * math.sin(u * math.pi)
            cant_rings.append([
                [side * (roof_hw - 0.03), arch_y - 0.02, cz],
                [side * (roof_hw + 0.03), arch_y - 0.01, cz],
                [side * (roof_hw + 0.015), arch_y + 0.025, cz],
                [side * (roof_hw - 0.04), arch_y + 0.025, cz],
            ])
        pillars.append(_loft_rings(cant_rings, close_loop=True, cap_ends=True))

    return _combine([body_lower, *pillars], paint_mat)


def _build_bonnet(spec: VehicleSpec, paint_mat: PBRMaterial) -> trimesh.Trimesh:
    """Separately addressable sculpted bonnet with power dome creases."""
    z0 = spec.cabin_start_z + 0.12
    z1 = spec.length * 0.5 - 0.16
    zs = np.linspace(z0, z1, 16)
    rings = []
    for z in zs:
        u = (z - z0) / max(z1 - z0, 0.1)
        hw = _half_width_at(z, spec) * 0.78 * (1.0 - 0.08 * u)
        y_base = spec.beltline_y + 0.02 - (spec.beltline_y - spec.bonnet_height) * (u ** 1.15)
        dome = 0.022 * math.sin(u * math.pi)
        rings.append([
            [-hw, y_base - 0.02, z],
            [-hw * 0.55, y_base + 0.015, z],
            [-hw * 0.25, y_base + 0.025 + dome, z],
            [0.0, y_base + 0.032 + dome, z],
            [hw * 0.25, y_base + 0.025 + dome, z],
            [hw * 0.55, y_base + 0.015, z],
            [hw, y_base - 0.02, z],
        ])
    return _combine([_loft_rings(rings, close_loop=True, cap_ends=True)], paint_mat)


def _build_roof(spec: VehicleSpec, paint_mat: PBRMaterial, glass_mat: PBRMaterial) -> tuple[trimesh.Trimesh, trimesh.Trimesh]:
    """Separately addressable solid roof + panoramic glass insert."""
    z_front = spec.cabin_start_z - 0.38
    z_rear = spec.cabin_end_z + 0.34
    if spec.body_style in ("sedan", "coupe"):
        z_rear += 0.16
    roof_hw = spec.width * 0.33
    zs = np.linspace(z_rear, z_front, 14)
    solid_rings = []
    glass_rings = []
    for z in zs:
        u = (z - z_rear) / max(z_front - z_rear, 0.1)
        y_r = spec.roof_y + 0.022 * math.sin(u * math.pi)
        solid_rings.append([
            [-roof_hw, y_r - 0.012, z],
            [0.0, y_r + 0.014, z],
            [roof_hw, y_r - 0.012, z],
            [roof_hw, y_r - 0.028, z],
            [-roof_hw, y_r - 0.028, z],
        ])
        if 0.14 < u < 0.84:
            ghw = roof_hw * 0.78
            glass_rings.append([
                [-ghw, y_r + 0.015, z],
                [0.0, y_r + 0.022, z],
                [ghw, y_r + 0.015, z],
                [ghw, y_r + 0.002, z],
                [-ghw, y_r + 0.002, z],
            ])
    roof_mesh = _combine([_loft_rings(solid_rings, close_loop=True, cap_ends=True)], paint_mat)
    pano_mesh = _combine([_loft_rings(glass_rings, close_loop=True, cap_ends=True)], glass_mat) if glass_rings else trimesh.Trimesh()
    return roof_mesh, pano_mesh


def _build_bumpers_and_aero(spec: VehicleSpec, paint_mat: PBRMaterial, dark_trim_mat: PBRMaterial) -> dict[str, trimesh.Trimesh]:
    """Front & rear bumpers, front grille (vertical luxury slats), splitter, side skirts, rear diffuser, spoiler."""
    half_len = spec.length * 0.5
    hw = spec.width * 0.46
    y_bot = spec.ground_clearance + 0.03
    y_mid = spec.bonnet_height * 0.62

    # Front bumper (sleek contoured wrap-around apron)
    fb_z = half_len - 0.13
    fb_main = _box((hw * 1.56, y_mid - y_bot, 0.14), (0.0, (y_mid + y_bot) * 0.5, fb_z))
    fb_cheek_l = _box((0.22, y_mid - y_bot, 0.18), (hw * 0.72, (y_mid + y_bot) * 0.5, fb_z - 0.09), rot_y=-0.42)
    fb_cheek_r = _box((0.22, y_mid - y_bot, 0.18), (-hw * 0.72, (y_mid + y_bot) * 0.5, fb_z - 0.09), rot_y=0.42)
    front_bumper = _combine([fb_main, fb_cheek_l, fb_cheek_r], paint_mat)

    # Front grille (recessed luxury vertical slats flush with nose)
    grille_w = spec.width * 0.36
    grille_h = (spec.bonnet_height - y_bot) * 0.46
    grille_y = y_bot + grille_h * 0.78
    grille_z = half_len - 0.075
    grille_parts = [
        _box((grille_w, 0.026, 0.05), (0, grille_y + grille_h * 0.5, grille_z)),
        _box((grille_w, 0.026, 0.05), (0, grille_y - grille_h * 0.5, grille_z)),
        _box((0.028, grille_h, 0.05), (-grille_w * 0.5, grille_y, grille_z)),
        _box((0.028, grille_h, 0.05), (grille_w * 0.5, grille_y, grille_z)),
        _box((grille_w * 0.96, grille_h * 0.94, 0.025), (0, grille_y, grille_z - 0.015)),
    ]
    if spec.body_style != "ev":
        n_slats = 13
        for sx in np.linspace(-grille_w * 0.44, grille_w * 0.44, n_slats):
            grille_parts.append(_box((0.014, grille_h * 0.90, 0.042), (float(sx), grille_y, grille_z + 0.006)))
    front_grille = _combine(grille_parts, dark_trim_mat)

    # Front splitter
    splitter = _combine([
        _box((hw * 1.66, 0.024, 0.18), (0.0, spec.ground_clearance + 0.012, half_len - 0.12)),
        _box((0.025, 0.055, 0.15), (hw * 0.80, spec.ground_clearance + 0.03, half_len - 0.15)),
        _box((0.025, 0.055, 0.15), (-hw * 0.80, spec.ground_clearance + 0.03, half_len - 0.15)),
    ], dark_trim_mat)

    # Rear bumper
    rb_z = -half_len + 0.06
    rb_h = spec.beltline_y * 0.45
    rear_bumper = _combine([
        _box((hw * 1.84, rb_h, 0.18), (0.0, y_bot + rb_h * 0.5, rb_z)),
        _box((0.26, rb_h, 0.22), (hw * 0.76, y_bot + rb_h * 0.5, rb_z + 0.08), rot_y=0.32),
        _box((0.26, rb_h, 0.22), (-hw * 0.76, y_bot + rb_h * 0.5, rb_z + 0.08), rot_y=-0.32),
    ], paint_mat)

    # Rear diffuser with vertical aero fins
    diff_parts = [_box((hw * 1.56, 0.11, 0.16), (0.0, spec.ground_clearance + 0.055, rb_z - 0.04))]
    for fx in np.linspace(-hw * 0.60, hw * 0.60, 5):
        diff_parts.append(_box((0.018, 0.13, 0.19), (float(fx), spec.ground_clearance + 0.055, rb_z - 0.05)))
    rear_diffuser = _combine(diff_parts, dark_trim_mat)

    # Side skirts between front & rear arches
    sk_len = (spec.front_axle_z - spec.rear_axle_z) - (spec.wheel_radius * 2.25)
    sk_z = (spec.front_axle_z + spec.rear_axle_z) * 0.5
    side_skirts = _combine([
        _box((0.12, 0.055, sk_len), (hw * 0.98, spec.ground_clearance + 0.035, sk_z)),
        _box((0.12, 0.055, sk_len), (-hw * 0.98, spec.ground_clearance + 0.035, sk_z)),
    ], dark_trim_mat)

    # Rear spoiler (roof lip or GT wing for coupe)
    sp_z = spec.cabin_end_z + 0.08 if spec.body_style in ("suv", "ev", "hatchback") else -half_len + 0.22
    sp_y = spec.roof_y - 0.01 if spec.body_style in ("suv", "ev", "hatchback") else spec.beltline_y + 0.12
    sp_parts = [_box((spec.width * 0.66, 0.025, 0.18), (0.0, sp_y, sp_z), rot_x=-0.12)]
    if spec.body_style == "coupe":
        sp_parts.append(_box((0.03, 0.14, 0.12), (0.42, sp_y - 0.07, sp_z + 0.02)))
        sp_parts.append(_box((0.03, 0.14, 0.12), (-0.42, sp_y - 0.07, sp_z + 0.02)))
    rear_spoiler = _combine(sp_parts, dark_trim_mat)

    return {
        "front_bumper": front_bumper,
        "rear_bumper": rear_bumper,
        "front_grille": front_grille,
        "front_splitter": splitter,
        "side_skirts": side_skirts,
        "rear_diffuser": rear_diffuser,
        "rear_spoiler": rear_spoiler,
    }


def _build_doors_mirrors_trim(spec: VehicleSpec, paint_mat: PBRMaterial, chrome_mat: PBRMaterial, glass_mat: PBRMaterial) -> dict[str, trimesh.Trimesh]:
    """Door skins, flush door handles, side mirrors, window trim, windscreens, side glass."""
    hw = spec.width * 0.48
    mid_z = (spec.front_axle_z + spec.rear_axle_z) * 0.5
    door_h = (spec.beltline_y - spec.ground_clearance) * 0.58
    door_y = spec.ground_clearance + 0.14 + door_h * 0.5

    # Front & rear door panels (subtle flush relief on body flanks)
    df_parts, dr_parts, handle_parts = [], [], []
    for side in (-1.0, 1.0):
        df_parts.append(_box((0.025, door_h, 0.92), (side * hw, door_y, mid_z + 0.34)))
        if spec.body_style != "coupe":
            dr_parts.append(_box((0.025, door_h, 0.84), (side * hw, door_y, mid_z - 0.56)))
            handle_parts.append(_box((0.032, 0.026, 0.15), (side * (hw + 0.012), spec.beltline_y - 0.14, mid_z - 0.72)))
        handle_parts.append(_box((0.032, 0.026, 0.15), (side * (hw + 0.012), spec.beltline_y - 0.14, mid_z + 0.06)))

    doors_front = _combine(df_parts, paint_mat)
    doors_rear = _combine(dr_parts, paint_mat) if dr_parts else _box((0.001, 0.001, 0.001), (0, 0.5, 0))
    door_handles = _combine(handle_parts, chrome_mat)

    # Side mirrors
    mir_z = spec.cabin_start_z - 0.10
    mir_y = spec.beltline_y + 0.05
    mir_x = spec.width * 0.49
    mirror_parts = []
    for side in (-1.0, 1.0):
        mirror_parts.append(_box((0.14, 0.035, 0.06), (side * (mir_x - 0.02), mir_y - 0.02, mir_z), rot_z=side * 0.25))
        mirror_parts.append(_box((0.19, 0.095, 0.11), (side * (mir_x + 0.07), mir_y + 0.02, mir_z - 0.02), rot_y=-side * 0.20))
    side_mirrors = _combine(mirror_parts, paint_mat)

    # Front & rear windscreens
    roof_hw = spec.width * 0.32
    belt_hw = spec.width * 0.44
    a_z0, a_z1 = spec.cabin_start_z + 0.13, spec.cabin_start_z - 0.40
    ws_rings = [
        [[-belt_hw * 0.94, spec.beltline_y + 0.01, a_z0], [0.0, spec.beltline_y + 0.03, a_z0 + 0.05], [belt_hw * 0.94, spec.beltline_y + 0.01, a_z0]],
        [[-roof_hw * 0.96, spec.roof_y - 0.01, a_z1], [0.0, spec.roof_y + 0.01, a_z1 + 0.03], [roof_hw * 0.96, spec.roof_y - 0.01, a_z1]],
    ]
    # Thicken glass slightly by building front/back surface
    ws_front = _combine([_loft_rings(ws_rings, close_loop=False), _loft_rings([[p + np.array([0, -0.01, -0.01]) for p in r] for r in ws_rings[::-1]])], glass_mat)

    c_z0 = spec.cabin_end_z + 0.36
    c_z1 = spec.cabin_end_z - 0.06
    if spec.body_style in ("sedan", "coupe"):
        c_z0 += 0.15
        c_z1 += 0.10
    rs_rings = [
        [[-roof_hw * 0.94, spec.roof_y - 0.01, c_z0], [0.0, spec.roof_y + 0.01, c_z0 - 0.03], [roof_hw * 0.94, spec.roof_y - 0.01, c_z0]],
        [[-belt_hw * 0.90, spec.beltline_y + 0.02, c_z1], [0.0, spec.beltline_y + 0.04, c_z1 - 0.04], [belt_hw * 0.90, spec.beltline_y + 0.02, c_z1]],
    ]
    ws_rear = _combine([_loft_rings(rs_rings, close_loop=False), _loft_rings([[p + np.array([0, -0.01, 0.01]) for p in r] for r in rs_rings[::-1]])], glass_mat)

    # Side windows + Window trim
    sw_parts = []
    trim_parts = []
    for side in (-1.0, 1.0):
        sw_rings = [
            [[side * belt_hw * 0.95, spec.beltline_y + 0.01, c_z1 + 0.04], [side * belt_hw * 0.95, spec.beltline_y + 0.01, a_z0 - 0.04]],
            [[side * roof_hw * 0.99, spec.roof_y - 0.02, c_z0], [side * roof_hw * 0.99, spec.roof_y - 0.02, a_z1]],
        ]
        sw_parts.append(_loft_rings(sw_rings))
        # Lower & upper window trim strips
        trim_parts.append(_box((0.02, 0.022, abs(a_z0 - c_z1)), (side * belt_hw * 0.97, spec.beltline_y + 0.015, (a_z0 + c_z1) * 0.5)))
        trim_parts.append(_box((0.02, 0.020, abs(a_z1 - c_z0)), (side * roof_hw * 1.01, spec.roof_y - 0.01, (a_z1 + c_z0) * 0.5)))

    windows_side = _combine(sw_parts, glass_mat)
    window_trim = _combine(trim_parts, chrome_mat)

    return {
        "doors_front": doors_front,
        "doors_rear": doors_rear,
        "door_handles": door_handles,
        "side_mirrors": side_mirrors,
        "window_trim": window_trim,
        "windscreen_front": ws_front,
        "windscreen_rear": ws_rear,
        "windows_side": windows_side,
    }


def _build_lights_and_details(spec: VehicleSpec, chrome_mat: PBRMaterial, dark_mat: PBRMaterial) -> dict[str, trimesh.Trimesh]:
    """Headlights, DRL blades, taillights, fog lights, exhaust tips, roof rails, badges, number plate, undercarriage."""
    half_len = spec.length * 0.5
    hw = spec.width * 0.45

    headlight_mat = _mat("HeadlightEmissive", (245, 248, 255, 255), metallic=0.1, roughness=0.08, emissive=(0.95, 0.97, 1.0))
    taillight_mat = _mat("TaillightEmissive", (225, 24, 30, 255), metallic=0.1, roughness=0.1, emissive=(0.95, 0.08, 0.08))
    fog_mat = _mat("FoglightEmissive", (255, 238, 200, 255), metallic=0.1, roughness=0.1, emissive=(0.8, 0.72, 0.5))

    hl_parts, tl_parts, fog_parts = [], [], []
    hl_y = spec.bonnet_height - 0.07
    hl_z = half_len - 0.13
    for side in (-1.0, 1.0):
        # Sleek horizontal LED projector blade flush inside tapered front fascia
        hl_parts.append(_box((0.25, 0.038, 0.09), (side * hw * 0.58, hl_y, hl_z), rot_y=-side * 0.26))
        # Lower fog light / air-curtain LED bar
        fog_parts.append(_box((0.12, 0.022, 0.05), (side * hw * 0.62, spec.ground_clearance + 0.19, hl_z + 0.01), rot_y=-side * 0.26))
        # Taillight blade
        tl_parts.append(_box((0.26, 0.040, 0.08), (side * hw * 0.56, spec.beltline_y - 0.07, -half_len + 0.10), rot_y=side * 0.20))

    # Full-width rear lightbar
    tl_parts.append(_box((hw * 1.02, 0.020, 0.05), (0.0, spec.beltline_y - 0.07, -half_len + 0.09)))

    # Quad / Twin sculpted exhaust tips
    ex_parts = []
    if spec.body_style != "ev":
        ex_z = -half_len + 0.01
        ex_y = spec.ground_clearance + 0.075
        for sx in (-hw * 0.68, -hw * 0.56, hw * 0.56, hw * 0.68):
            ex_parts.append(_cyl(0.036, 0.12, sections=20, pos=(float(sx), ex_y, ex_z), axis="z"))
    else:
        ex_parts.append(_box((0.01, 0.01, 0.01), (0, spec.ground_clearance + 0.05, -half_len + 0.2)))

    # Roof rails
    rail_len = abs((spec.cabin_start_z - 0.45) - (spec.cabin_end_z + 0.42))
    rail_z = ((spec.cabin_start_z - 0.45) + (spec.cabin_end_z + 0.42)) * 0.5
    rail_x = spec.width * 0.30
    roof_rails = _combine([
        _box((0.028, 0.038, rail_len), (rail_x, spec.roof_y + 0.028, rail_z)),
        _box((0.028, 0.038, rail_len), (-rail_x, spec.roof_y + 0.028, rail_z)),
    ], chrome_mat)

    # Badges & Emblems (front hood crest & rear emblem)
    badge_mat = _mat("MotrevaGoldBadge", (201, 155, 88, 255), metallic=0.95, roughness=0.18)
    badges = _combine([
        _cyl(0.038, 0.012, sections=24, pos=(0.0, spec.bonnet_height - 0.02, half_len - 0.05), axis="y"),
        _cyl(0.034, 0.012, sections=24, pos=(0.0, spec.beltline_y - 0.03, -half_len + 0.03), axis="z"),
    ], badge_mat)

    # Number plate
    plate_mat = _mat("ShowroomPlate", (22, 24, 28, 255), metallic=0.3, roughness=0.35)
    number_plate = _combine([
        _box((0.46, 0.11, 0.018), (0.0, spec.ground_clearance + 0.20, half_len + 0.03)),
        _box((0.46, 0.11, 0.018), (0.0, spec.ground_clearance + 0.36, -half_len + 0.02)),
    ], plate_mat)

    # Undercarriage & inner wheelhouse liners (recessed cleanly behind wheel assemblies!)
    under_parts = [
        _box((spec.width * 0.68, 0.05, spec.length * 0.80), (0.0, spec.ground_clearance + 0.03, 0.0)),
    ]
    for az in (spec.front_axle_z, spec.rear_axle_z):
        for side in (-1.0, 1.0):
            liner = _cyl(spec.wheel_radius + 0.035, 0.06, sections=24, pos=(side * (spec.track_width * 0.5 - spec.tyre_width * 0.68), spec.wheel_radius, az), axis="x")
            under_parts.append(liner)
    undercarriage = _combine(under_parts, dark_mat)

    return {
        "headlights": _combine(hl_parts, headlight_mat),
        "taillights": _combine(tl_parts, taillight_mat),
        "fog_lights": _combine(fog_parts, fog_mat),
        "exhaust_tips": _combine(ex_parts, chrome_mat),
        "roof_rails": roof_rails,
        "badges_emblems": badges,
        "number_plate": number_plate,
        "undercarriage": undercarriage,
    }


def _build_wheel_assembly(spec: VehicleSpec, label: str, x_pos: float, z_pos: float, is_left: bool) -> dict[str, trimesh.Trimesh]:
    """Build complete wheel: tyre, multi-spoke sculpted alloy rim, center cap, slotted brake disc, and caliper."""
    y_pos = spec.wheel_radius
    sign = 1.0 if is_left else -1.0

    tyre_mat = _mat("TyreRubber", (26, 27, 30, 255), metallic=0.05, roughness=0.86)
    rim_mat = _mat("AlloyRim", (34, 36, 40, 255), metallic=0.92, roughness=0.20)
    disc_mat = _mat("BrakeDiscSteel", (165, 168, 174, 255), metallic=0.95, roughness=0.28)
    caliper_mat = _mat("BrakeCaliperRed", (175, 22, 28, 255), metallic=0.65, roughness=0.25)
    cap_mat = _mat("WheelCapGold", (201, 155, 88, 255), metallic=0.9, roughness=0.22)

    # Tyre profile: outer sidewall torus + tread cylinder
    major_r = (spec.wheel_radius + spec.rim_radius) * 0.5
    minor_r = (spec.wheel_radius - spec.rim_radius) * 0.52
    t1 = _torus(major_r, minor_r, major_seg=44, minor_seg=16)
    t1.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2.0, [0, 1, 0]))
    t1.apply_translation((x_pos + sign * (spec.tyre_width * 0.24), y_pos, z_pos))

    t2 = _torus(major_r, minor_r, major_seg=44, minor_seg=16)
    t2.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2.0, [0, 1, 0]))
    t2.apply_translation((x_pos - sign * (spec.tyre_width * 0.24), y_pos, z_pos))

    tread = _cyl(spec.wheel_radius, spec.tyre_width * 0.62, sections=44, pos=(x_pos, y_pos, z_pos), axis="x")
    tyre = _combine([t1, t2, tread], tyre_mat)

    # Alloy Rim: hollow outer barrel + inner lip + 10 twin-Y spokes (open window to see brake disc & caliper!)
    barrel_outer = _torus(spec.rim_radius, 0.020, major_seg=44, minor_seg=12)
    barrel_outer.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2.0, [0, 1, 0]))
    barrel_outer.apply_translation((x_pos + sign * (spec.tyre_width * 0.42), y_pos, z_pos))

    barrel_mid = _torus(spec.rim_radius * 0.96, 0.018, major_seg=44, minor_seg=10)
    barrel_mid.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2.0, [0, 1, 0]))
    barrel_mid.apply_translation((x_pos + sign * (spec.tyre_width * 0.10), y_pos, z_pos))

    barrel_back = _torus(spec.rim_radius * 0.94, 0.018, major_seg=44, minor_seg=10)
    barrel_back.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2.0, [0, 1, 0]))
    barrel_back.apply_translation((x_pos - sign * (spec.tyre_width * 0.30), y_pos, z_pos))

    hub = _cyl(0.068, 0.075, sections=24, pos=(x_pos + sign * (spec.tyre_width * 0.36), y_pos, z_pos), axis="x")

    spoke_meshes = [barrel_outer, barrel_mid, barrel_back, hub]
    num_spokes = 10
    for k in range(num_spokes):
        angle = (2.0 * math.pi * k) / num_spokes + (0.09 if k % 2 == 0 else -0.09)
        dy = math.cos(angle) * (spec.rim_radius * 0.50)
        dz = math.sin(angle) * (spec.rim_radius * 0.50)
        sp = _box((0.024, spec.rim_radius * 0.90, 0.024), (0, 0, 0), rot_x=angle)
        sp.apply_translation((x_pos + sign * (spec.tyre_width * 0.40), y_pos + dy * 0.05, z_pos + dz * 0.05))
        spoke_meshes.append(sp)
    wheel = _combine(spoke_meshes, rim_mat)

    # Center cap
    cap = _combine([_cyl(0.045, 0.026, sections=20, pos=(x_pos + sign * (spec.tyre_width * 0.45), y_pos, z_pos), axis="x")], cap_mat)

    # Brake disc & multi-piston caliper (positioned inside the barrel, clearly visible through open spokes)
    disc_x = x_pos + sign * (spec.tyre_width * 0.16)
    disc = _combine([_cyl(spec.rim_radius * 0.76, 0.024, sections=36, pos=(disc_x, y_pos, z_pos), axis="x")], disc_mat)

    caliper_z_offset = -0.13 if z_pos > 0 else 0.13
    caliper = _combine([
        _box((0.062, 0.145, 0.095), (disc_x + sign * 0.035, y_pos + 0.05, z_pos + caliper_z_offset), rot_x=0.35),
    ], caliper_mat)

    return {
        f"wheel_{label}": wheel,
        f"tyre_{label}": tyre,
        f"brake_disc_{label}": disc,
        f"brake_caliper_{label}": caliper,
        f"wheel_cap_{label}": cap,
    }


def _build_interior(spec: VehicleSpec) -> dict[str, trimesh.Trimesh]:
    """Build complete luxury cabin: sculpted seats, contrast stitching, dashboard, trim inlay, steering wheel, console, door trims, mats, ambient light."""
    tan_leather = _mat("TanNappaLeather", (166, 110, 62, 255), metallic=0.05, roughness=0.58)
    stitch_mat = _mat("ContrastStitching", (233, 211, 174, 255), metallic=0.1, roughness=0.45)
    dash_mat = _mat("SoftTouchDash", (30, 32, 36, 255), metallic=0.08, roughness=0.65)
    dash_trim_mat = _mat("DashWalnutWood", (72, 46, 28, 255), metallic=0.15, roughness=0.32)
    screen_mat = _mat("InfotainmentDisplay", (30, 42, 58, 255), metallic=0.2, roughness=0.1, emissive=(0.14, 0.22, 0.34))
    ambient_mat = _mat("CabinAmbientLight", (201, 155, 88, 255), metallic=0.0, roughness=0.2, emissive=(0.90, 0.68, 0.32))
    carpet_mat = _mat("LuxuryCarpet", (24, 25, 28, 255), metallic=0.0, roughness=0.92)
    panel_mat = _mat("CabinHeadliner", (42, 43, 47, 255), metallic=0.02, roughness=0.85)

    floor_y = spec.ground_clearance + 0.11
    mid_z = (spec.cabin_start_z + spec.cabin_end_z) * 0.5
    front_seat_z = spec.cabin_start_z - 0.72
    rear_seat_z = front_seat_z - 0.88
    seat_x = spec.width * 0.20

    # Front bucket seats + rear bench
    seat_parts, stitch_parts = [], []
    for sx in (-seat_x, seat_x):
        # Seat cushion + side bolsters
        seat_parts.append(_box((0.46, 0.12, 0.50), (sx, floor_y + 0.18, front_seat_z)))
        seat_parts.append(_box((0.08, 0.16, 0.48), (sx - 0.22, floor_y + 0.22, front_seat_z), rot_z=0.18))
        seat_parts.append(_box((0.08, 0.16, 0.48), (sx + 0.22, floor_y + 0.22, front_seat_z), rot_z=-0.18))
        # Backrest + bolsters
        seat_parts.append(_box((0.44, 0.58, 0.13), (sx, floor_y + 0.50, front_seat_z - 0.24), rot_x=-0.18))
        # Headrest
        seat_parts.append(_box((0.22, 0.18, 0.10), (sx, floor_y + 0.86, front_seat_z - 0.30), rot_x=-0.10))
        # Contrast stitching piping along bolsters
        stitch_parts.append(_box((0.015, 0.015, 0.46), (sx - 0.18, floor_y + 0.25, front_seat_z)))
        stitch_parts.append(_box((0.015, 0.015, 0.46), (sx + 0.18, floor_y + 0.25, front_seat_z)))
        stitch_parts.append(_box((0.015, 0.50, 0.015), (sx - 0.18, floor_y + 0.50, front_seat_z - 0.18), rot_x=-0.18))
        stitch_parts.append(_box((0.015, 0.50, 0.015), (sx + 0.18, floor_y + 0.50, front_seat_z - 0.18), rot_x=-0.18))

    if spec.body_style != "coupe":
        # Rear bench
        seat_parts.append(_box((spec.width * 0.68, 0.14, 0.48), (0.0, floor_y + 0.20, rear_seat_z)))
        seat_parts.append(_box((spec.width * 0.66, 0.52, 0.13), (0.0, floor_y + 0.48, rear_seat_z - 0.24), rot_x=-0.20))
        for rx in (-seat_x, 0.0, seat_x):
            seat_parts.append(_box((0.20, 0.15, 0.09), (rx, floor_y + 0.78, rear_seat_z - 0.30)))
        stitch_parts.append(_box((spec.width * 0.60, 0.015, 0.015), (0.0, floor_y + 0.28, rear_seat_z + 0.16)))

    # Dashboard
    dash_z = spec.cabin_start_z - 0.22
    dash_y = spec.beltline_y - 0.12
    dash_w = spec.width * 0.76
    dashboard = _combine([
        _box((dash_w, 0.22, 0.38), (0.0, dash_y, dash_z)),
        _box((0.40, 0.08, 0.22), (seat_x, dash_y + 0.13, dash_z - 0.04)),  # Driver binnacle
    ], dash_mat)

    dashboard_trim = _combine([
        _box((dash_w * 0.94, 0.045, 0.04), (0.0, dash_y - 0.02, dash_z - 0.19)),
        _box((0.42, 0.14, 0.025), (0.0, dash_y + 0.08, dash_z - 0.17)),  # Center infotainment screen
    ], dash_trim_mat)

    # Steering wheel (left-hand drive at +seat_x)
    sw_z = dash_z - 0.26
    sw_y = dash_y + 0.04
    sw_ring = _torus(0.175, 0.020, major_seg=32, minor_seg=12)
    sw_ring.apply_transform(trimesh.transformations.rotation_matrix(0.32, [1, 0, 0]))
    sw_ring.apply_translation((seat_x, sw_y, sw_z))
    sw_hub = _cyl(0.055, 0.06, sections=20, pos=(seat_x, sw_y, sw_z), axis="z")
    sw_col = _cyl(0.032, 0.22, sections=16, pos=(seat_x, sw_y - 0.03, sw_z + 0.10), axis="z")
    steering_wheel = _combine([sw_ring, sw_hub, sw_col], dash_mat)

    # Center console
    center_console = _combine([
        _box((0.26, 0.24, 1.15), (0.0, floor_y + 0.20, front_seat_z + 0.12)),
        _box((0.22, 0.05, 0.42), (0.0, floor_y + 0.34, front_seat_z - 0.10)),  # Armrest lid
        _cyl(0.025, 0.045, sections=16, pos=(0.0, floor_y + 0.34, front_seat_z + 0.26), axis="y"),  # Rotary selector
    ], dash_mat)

    # Door trims (interior armrests & panels)
    dt_parts = []
    for side in (-1.0, 1.0):
        dt_parts.append(_box((0.06, 0.38, 1.55), (side * (spec.width * 0.42), floor_y + 0.32, mid_z + 0.05)))
        dt_parts.append(_box((0.09, 0.05, 0.85), (side * (spec.width * 0.39), floor_y + 0.30, front_seat_z + 0.05)))
    door_trims = _combine(dt_parts, tan_leather)

    # Floor mats + interior floor/headliner panels
    floor_mats = _combine([
        _box((0.44, 0.018, 0.56), (seat_x, floor_y + 0.012, front_seat_z + 0.26)),
        _box((0.44, 0.018, 0.56), (-seat_x, floor_y + 0.012, front_seat_z + 0.26)),
        _box((spec.width * 0.62, 0.018, 0.38), (0.0, floor_y + 0.012, rear_seat_z + 0.24)),
    ], carpet_mat)

    interior_panels = _combine([
        _box((spec.width * 0.78, 0.04, abs(spec.cabin_start_z - spec.cabin_end_z)), (0.0, floor_y, mid_z)),
        _box((spec.width * 0.58, 0.02, abs(spec.cabin_start_z - spec.cabin_end_z) * 0.75), (0.0, spec.roof_y - 0.045, mid_z)),
    ], panel_mat)

    # Ambient lighting LED strips
    ambient_lighting = _combine([
        _box((dash_w * 0.90, 0.010, 0.012), (0.0, dash_y - 0.05, dash_z - 0.19)),
        _box((0.012, 0.010, 1.35), (spec.width * 0.39, floor_y + 0.42, mid_z + 0.05)),
        _box((0.012, 0.010, 1.35), (-spec.width * 0.39, floor_y + 0.42, mid_z + 0.05)),
        _box((0.012, 0.010, 0.95), (0.135, floor_y + 0.32, front_seat_z + 0.10)),
        _box((0.012, 0.010, 0.95), (-0.135, floor_y + 0.32, front_seat_z + 0.10)),
    ], ambient_mat)

    return {
        "interior_seats": _combine(seat_parts, tan_leather),
        "interior_stitching": _combine(stitch_parts, stitch_mat),
        "dashboard": dashboard,
        "dashboard_trim": dashboard_trim,
        "steering_wheel": steering_wheel,
        "center_console": center_console,
        "door_trims": door_trims,
        "floor_mats": floor_mats,
        "interior_panels": interior_panels,
        "ambient_lighting": ambient_lighting,
        "interior_screens": _combine([_box((0.40, 0.125, 0.015), (0.0, dash_y + 0.08, dash_z - 0.175))], screen_mat),
    }


def _build_accessories(spec: VehicleSpec, dark_mat: PBRMaterial, chrome_mat: PBRMaterial) -> dict[str, trimesh.Trimesh]:
    """Optional toggleable 3D accessories (hidden by default unless equipped)."""
    rail_x = spec.width * 0.30
    rail_z = ((spec.cabin_start_z - 0.45) + (spec.cabin_end_z + 0.42)) * 0.5
    roof_rack = _combine([
        _box((rail_x * 2.08, 0.025, 0.045), (0.0, spec.roof_y + 0.055, rail_z + 0.35)),
        _box((rail_x * 2.08, 0.025, 0.045), (0.0, spec.roof_y + 0.055, rail_z - 0.35)),
    ], chrome_mat)

    roof_box = _combine([
        _box((0.68, 0.24, 1.55), (0.0, spec.roof_y + 0.18, rail_z - 0.08)),
    ], dark_mat)

    sk_len = (spec.front_axle_z - spec.rear_axle_z) - (spec.wheel_radius * 2.35)
    sk_z = (spec.front_axle_z + spec.rear_axle_z) * 0.5
    hw = spec.width * 0.50
    side_steps = _combine([
        _box((0.15, 0.032, sk_len), (hw + 0.04, spec.ground_clearance + 0.02, sk_z)),
        _box((0.15, 0.032, sk_len), (-hw - 0.04, spec.ground_clearance + 0.02, sk_z)),
    ], chrome_mat)

    mud_flaps = _combine([
        _box((0.24, 0.18, 0.02), (spec.track_width * 0.5, spec.ground_clearance + 0.06, spec.front_axle_z - spec.wheel_radius - 0.04)),
        _box((0.24, 0.18, 0.02), (-spec.track_width * 0.5, spec.ground_clearance + 0.06, spec.front_axle_z - spec.wheel_radius - 0.04)),
        _box((0.24, 0.18, 0.02), (spec.track_width * 0.5, spec.ground_clearance + 0.06, spec.rear_axle_z - spec.wheel_radius - 0.04)),
        _box((0.24, 0.18, 0.02), (-spec.track_width * 0.5, spec.ground_clearance + 0.06, spec.rear_axle_z - spec.wheel_radius - 0.04)),
    ], dark_mat)

    return {
        "accessory_roof_rack": roof_rack,
        "accessory_roof_box": roof_box,
        "accessory_side_steps": side_steps,
        "accessory_mud_flaps": mud_flaps,
    }


def build_vehicle_scene(spec: VehicleSpec) -> trimesh.Scene:
    """Assemble all 40+ named component meshes into a clean glTF 2.0 Scene."""
    paint_mat = _mat("BodyPaint", spec.default_paint_rgba, metallic=0.72, roughness=0.22)
    dark_trim_mat = _mat("ExteriorDarkTrim", (28, 30, 34, 255), metallic=0.35, roughness=0.38)
    chrome_mat = _mat("ExteriorBrightwork", (195, 198, 204, 255), metallic=0.95, roughness=0.14)
    glass_mat = _mat("AutomotiveGlass", (18, 22, 28, 120), metallic=0.1, roughness=0.05)

    parts: dict[str, trimesh.Trimesh] = {}
    parts["body_shell"] = _build_body_shell(spec, paint_mat)
    parts["bonnet"] = _build_bonnet(spec, paint_mat)
    roof_solid, roof_pano = _build_roof(spec, paint_mat, glass_mat)
    parts["roof"] = roof_solid
    if len(roof_pano.vertices) > 0:
        parts["roof_panoramic_glass"] = roof_pano

    parts.update(_build_bumpers_and_aero(spec, paint_mat, dark_trim_mat))
    parts.update(_build_doors_mirrors_trim(spec, paint_mat, chrome_mat, glass_mat))
    parts.update(_build_lights_and_details(spec, chrome_mat, dark_trim_mat))

    # Four wheel assemblies
    wx = spec.track_width * 0.5
    parts.update(_build_wheel_assembly(spec, "fl", wx, spec.front_axle_z, True))
    parts.update(_build_wheel_assembly(spec, "fr", -wx, spec.front_axle_z, False))
    parts.update(_build_wheel_assembly(spec, "rl", wx, spec.rear_axle_z, True))
    parts.update(_build_wheel_assembly(spec, "rr", -wx, spec.rear_axle_z, False))

    parts.update(_build_interior(spec))
    parts.update(_build_accessories(spec, dark_trim_mat, chrome_mat))

    scene = trimesh.Scene()
    for name, mesh in parts.items():
        if mesh is not None and len(mesh.vertices) > 0:
            scene.add_geometry(mesh, node_name=name, geom_name=name)
    return scene


def generate_all() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for spec in VEHICLE_SPECS:
        scene = build_vehicle_scene(spec)
        out_path = OUT_DIR / f"{spec.slug}.glb"
        glb_bytes = scene.export(file_type="glb")
        out_path.write_bytes(glb_bytes)
        print(
            f"[OK] {spec.name:24s} -> {out_path.name:18s} "
            f"({len(glb_bytes) / 1024:.1f} KB, {len(scene.geometry)} named components)"
        )


if __name__ == "__main__":
    generate_all()
