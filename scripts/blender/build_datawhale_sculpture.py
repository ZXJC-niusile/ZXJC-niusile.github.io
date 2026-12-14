"""
Reproducible Blender 5.0 (bpy) 3D Sculpture Builder — Spherical Datawhale Sculpture
---------------------------------------------------------------------------------
Reads the official Datawhale logo (`public/images/orgs/datawhalechina.png`),
extracts exact outer silhouette, eye, smile, and twin water spout regions, and
sculpts a TRUE SPHERICAL / VOLUMETRIC 3D whale (circular cross-section, zero flat
pancake slab) using Euclidean interior distance -> spherical dome heightfield
`z = +- R * sqrt(1 - (1 - d_norm)^2)`, Blender Voxel Remesh, and smooth flow.

Outputs:
  1. Editable Blender source: `assets/blender/datawhale-sculpture.blend`
  2. Production GLB 2.0:      `public/models/datawhale-sculpture.glb`
  3. Studio preview renders:  front, 90-deg side, and 3/4 oblique PNGs when `--render-dir` is passed.

Run via:
  uv run --python 3.11 --with bpy --with pillow --with numpy \
    python scripts/blender/build_datawhale_sculpture.py
"""

from __future__ import annotations

import argparse
import math
from collections import deque
from pathlib import Path

import bpy
import bmesh
import numpy as np
from mathutils import Vector
from PIL import Image


# =============================================================================
# 1. Silhouette Connected Components & Exact Euclidean Distance Field
# =============================================================================

def connected_components(mask: np.ndarray) -> list[np.ndarray]:
    """Return boolean masks for each 4-connected component, sorted by pixel area descending."""
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    comps: list[tuple[int, np.ndarray]] = []

    for y in range(h):
        for x in range(w):
            if mask[y, x] and not visited[y, x]:
                comp = np.zeros((h, w), dtype=bool)
                q: deque[tuple[int, int]] = deque([(y, x)])
                visited[y, x] = True
                count = 0
                while q:
                    cy, cx = q.popleft()
                    comp[cy, cx] = True
                    count += 1
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                if count >= 20:
                    comps.append((count, comp))

    comps.sort(key=lambda item: item[0], reverse=True)
    return [c for _, c in comps]


def fill_interior_holes(comp_mask: np.ndarray) -> tuple[np.ndarray, list[np.ndarray]]:
    """
    Flood-fill from image border on ~comp_mask to separate exterior background from
    interior holes (eye & smile). Returns (filled_solid_mask, list_of_hole_masks).
    """
    h, w = comp_mask.shape
    exterior = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        for y in (0, h - 1):
            if not comp_mask[y, x] and not exterior[y, x]:
                exterior[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if not comp_mask[y, x] and not exterior[y, x]:
                exterior[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not comp_mask[ny, nx] and not exterior[ny, nx]:
                exterior[ny, nx] = True
                q.append((ny, nx))

    filled = ~exterior
    holes_mask = filled & (~comp_mask)
    hole_comps = connected_components(holes_mask)
    return filled, hole_comps


def exact_euclidean_distance(mask: np.ndarray) -> np.ndarray:
    """
    True 2D Euclidean Distance Transform (Felzenszwalb & Huttenlocher O(N) exact algorithm)
    so spherical inflation has exact circular cross-sections with zero diamond/Manhattan artifacts.
    """
    h, w = mask.shape
    inf = 1e9
    f = np.where(mask, inf, 0.0).astype(np.float64)

    def edt_1d(arr: np.ndarray) -> np.ndarray:
        n = arr.shape[0]
        v = np.zeros(n, dtype=np.int32)
        z = np.zeros(n + 1, dtype=np.float64)
        k = 0
        v[0] = 0
        z[0] = -inf
        z[1] = inf
        for q in range(1, n):
            while True:
                vk = v[k]
                s = ((arr[q] + q * q) - (arr[vk] + vk * vk)) / (2.0 * (q - vk))
                if s <= z[k]:
                    k -= 1
                else:
                    break
            k += 1
            v[k] = q
            z[k] = s
            z[k + 1] = inf
        out = np.empty(n, dtype=np.float64)
        k = 0
        for q in range(n):
            while z[k + 1] < q:
                k += 1
            d = q - v[k]
            out[q] = d * d + arr[v[k]]
        return out

    # Pass 1: columns
    for x in range(w):
        f[:, x] = edt_1d(f[:, x])
    # Pass 2: rows
    for y in range(h):
        f[y, :] = edt_1d(f[y, :])

    dist = np.sqrt(np.maximum(f, 0.0)).astype(np.float32)

    # Gentle Gaussian-like smoothing passes for organic liquid-resin continuity
    for _ in range(3):
        p = np.pad(dist, 1, mode="edge")
        dist = (
            p[:-2, :-2] + 2 * p[:-2, 1:-1] + p[:-2, 2:]
            + 2 * p[1:-1, :-2] + 4 * p[1:-1, 1:-1] + 2 * p[1:-1, 2:]
            + p[2:, :-2] + 2 * p[2:, 1:-1] + p[2:, 2:]
        ) / 16.0
        dist *= mask.astype(np.float32)
    return dist


# =============================================================================
# 2. Spherical Volumetric Mesh Builder (True Round Cross-Section, Zero Pancake)
# =============================================================================

def build_spherical_mesh_from_mask(
    name: str,
    solid_mask: np.ndarray,
    dist_px: np.ndarray,
    scale_world: float,
    thickness_ratio: float,
    voxel_size: float,
    decimate_ratio: float,
    material: bpy.types.Material,
    grid_step: int = 2,
    smooth_iters: int = 8,
) -> tuple[bpy.types.Object, np.ndarray]:
    """
    Constructs a true spherical/ellipsoidal 3D mesh from a 2D silhouette mask:
      half_z(x, y) = R * sqrt(1 - (1 - d_norm)^2)
    where R = max_dist_world * thickness_ratio.
    When thickness_ratio ~ 0.95, a circular region becomes a true sphere!
    Returns (blender_object, half_z_world_map).
    """
    img_h, img_w = solid_mask.shape
    max_d_px = float(dist_px.max())
    if max_d_px <= 1e-4:
        raise RuntimeError(f"Empty distance map for {name}")

    d_norm = np.clip(dist_px / max_d_px, 0.0, 1.0)
    max_d_world = (max_d_px / img_w) * scale_world
    radius_z = max_d_world * thickness_ratio

    # Exact spherical dome profile: circular cross-section, smooth vertical tangent at rim
    half_z_map = np.where(
        solid_mask,
        radius_z * np.sqrt(np.maximum(0.0, 1.0 - (1.0 - d_norm) ** 2)),
        0.0,
    ).astype(np.float32)

    # Subsample grid for clean closed dual-shell construction prior to Voxel Remesh
    ys = list(range(0, img_h, grid_step))
    xs = list(range(0, img_w, grid_step))
    gh, gw = len(ys), len(xs)

    bm = bmesh.new()
    top_verts: list[list[bmesh.types.BMVert | None]] = [[None] * gw for _ in range(gh)]
    bot_verts: list[list[bmesh.types.BMVert | None]] = [[None] * gw for _ in range(gh)]

    for gy, py in enumerate(ys):
        for gx, px in enumerate(xs):
            hz = float(half_z_map[py, px])
            if hz > 0.002:
                wx = (px / img_w - 0.5) * scale_world
                wy = (0.5 - py / img_h) * scale_world
                top_verts[gy][gx] = bm.verts.new((wx, wy, hz))
                bot_verts[gy][gx] = bm.verts.new((wx, wy, -hz))

    bm.verts.ensure_lookup_table()

    # Build front (+Z), back (-Z), and stitched perimeter rim quads
    for gy in range(gh - 1):
        for gx in range(gw - 1):
            t00 = top_verts[gy][gx]
            t10 = top_verts[gy][gx + 1]
            t11 = top_verts[gy + 1][gx + 1]
            t01 = top_verts[gy + 1][gx]
            if t00 and t10 and t11 and t01:
                try:
                    bm.faces.new((t00, t01, t11, t10))
                except ValueError:
                    pass
                b00 = bot_verts[gy][gx]
                b10 = bot_verts[gy][gx + 1]
                b11 = bot_verts[gy + 1][gx + 1]
                b01 = bot_verts[gy + 1][gx]
                try:
                    bm.faces.new((b00, b10, b11, b01))
                except ValueError:
                    pass

    # Stitch outer rim between front & back shells wherever a cell borders empty space
    def stitch_edge(g0y: int, g0x: int, g1y: int, g1x: int) -> None:
        ta, tb = top_verts[g0y][g0x], top_verts[g1y][g1x]
        ba, bb = bot_verts[g0y][g0x], bot_verts[g1y][g1x]
        if ta and tb and ba and bb:
            try:
                bm.faces.new((ta, tb, bb, ba))
            except ValueError:
                pass

    for gy in range(gh - 1):
        for gx in range(gw - 1):
            inside = (
                top_verts[gy][gx] is not None
                and top_verts[gy][gx + 1] is not None
                and top_verts[gy + 1][gx + 1] is not None
                and top_verts[gy + 1][gx] is not None
            )
            if not inside:
                continue
            # Top border
            if gy == 0 or top_verts[gy - 1][gx] is None or top_verts[gy - 1][gx + 1] is None:
                stitch_edge(gy, gx, gy, gx + 1)
            # Bottom border
            if gy == gh - 2 or top_verts[gy + 2][gx] is None or top_verts[gy + 2][gx + 1] is None:
                stitch_edge(gy + 1, gx + 1, gy + 1, gx)
            # Left border
            if gx == 0 or top_verts[gy][gx - 1] is None or top_verts[gy + 1][gx - 1] is None:
                stitch_edge(gy + 1, gx, gy, gx)
            # Right border
            if gx == gw - 2 or top_verts[gy][gx + 2] is None or top_verts[gy + 1][gx + 2] is None:
                stitch_edge(gy, gx + 1, gy + 1, gx + 1)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh_data = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh_data)
    bm.free()

    obj = bpy.data.objects.new(name, mesh_data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    # Voxel Remesh welds into a single watertight, ultra-smooth organic sculpture
    remesh = obj.modifiers.new(name="VoxelRemesh", type="REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = voxel_size
    remesh.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=remesh.name)

    # Smooth passes for liquid-gloss highlight flow
    smooth = obj.modifiers.new(name="SmoothFlow", type="SMOOTH")
    smooth.factor = 0.5
    smooth.iterations = smooth_iters
    bpy.ops.object.modifier_apply(modifier=smooth.name)

    if decimate_ratio < 0.99:
        dec = obj.modifiers.new(name="OptimizeMesh", type="DECIMATE")
        dec.ratio = decimate_ratio
        bpy.ops.object.modifier_apply(modifier=dec.name)

    for poly in obj.data.polygons:
        poly.use_smooth = True

    obj.data.materials.append(material)
    obj.select_set(False)
    return obj, half_z_map


def build_curved_surface_inlay(
    name: str,
    hole_mask: np.ndarray,
    body_half_z_map: np.ndarray,
    scale_world: float,
    z_sign: float,
    protrude: float,
    thickness: float,
    material: bpy.types.Material,
) -> bpy.types.Object:
    """
    Projects a 2D inlay (like the joyful crescent smile) directly onto the curved
    spherical whale surface so it wraps seamlessly around the round belly!
    """
    img_h, img_w = hole_mask.shape
    bm = bmesh.new()
    step = 1
    ys = list(range(0, img_h, step))
    xs = list(range(0, img_w, step))
    gh, gw = len(ys), len(xs)

    outer_v: list[list[bmesh.types.BMVert | None]] = [[None] * gw for _ in range(gh)]
    inner_v: list[list[bmesh.types.BMVert | None]] = [[None] * gw for _ in range(gh)]

    for gy, py in enumerate(ys):
        for gx, px in enumerate(xs):
            if hole_mask[py, px]:
                hz = float(body_half_z_map[py, px])
                wx = (px / img_w - 0.5) * scale_world
                wy = (0.5 - py / img_h) * scale_world
                z_out = z_sign * (hz + protrude)
                z_in = z_sign * max(0.0, hz - thickness)
                outer_v[gy][gx] = bm.verts.new((wx, wy, z_out))
                inner_v[gy][gx] = bm.verts.new((wx, wy, z_in))

    for gy in range(gh - 1):
        for gx in range(gw - 1):
            o00, o10, o11, o01 = outer_v[gy][gx], outer_v[gy][gx + 1], outer_v[gy + 1][gx + 1], outer_v[gy + 1][gx]
            if o00 and o10 and o11 and o01:
                i00, i10, i11, i01 = inner_v[gy][gx], inner_v[gy][gx + 1], inner_v[gy + 1][gx + 1], inner_v[gy + 1][gx]
                try:
                    bm.faces.new((o00, o01, o11, o10) if z_sign > 0 else (o00, o10, o11, o01))
                    bm.faces.new((i00, i10, i11, i01) if z_sign > 0 else (i00, i01, i11, i10))
                except ValueError:
                    pass

    # Stitch rim
    for gy in range(gh - 1):
        for gx in range(gw - 1):
            inside = (
                outer_v[gy][gx] is not None
                and outer_v[gy][gx + 1] is not None
                and outer_v[gy + 1][gx + 1] is not None
                and outer_v[gy + 1][gx] is not None
            )
            if not inside:
                continue
            edges = []
            if gy == 0 or outer_v[gy - 1][gx] is None or outer_v[gy - 1][gx + 1] is None:
                edges.append(((gy, gx), (gy, gx + 1)))
            if gy == gh - 2 or outer_v[gy + 2][gx] is None or outer_v[gy + 2][gx + 1] is None:
                edges.append(((gy + 1, gx + 1), (gy + 1, gx)))
            if gx == 0 or outer_v[gy][gx - 1] is None or outer_v[gy + 1][gx - 1] is None:
                edges.append(((gy + 1, gx), (gy, gx)))
            if gx == gw - 2 or outer_v[gy][gx + 2] is None or outer_v[gy + 1][gx + 2] is None:
                edges.append(((gy, gx + 1), (gy + 1, gx + 1)))
            for (y0, x0), (y1, x1) in edges:
                oa, ob = outer_v[y0][x0], outer_v[y1][x1]
                ia, ib = inner_v[y0][x0], inner_v[y1][x1]
                if oa and ob and ia and ib:
                    try:
                        bm.faces.new((oa, ob, ib, ia))
                    except ValueError:
                        pass

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh_data = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh_data)
    bm.free()

    obj = bpy.data.objects.new(name, mesh_data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    remesh = obj.modifiers.new(name="VoxelRemesh", type="REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = 0.015
    remesh.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=remesh.name)

    smooth = obj.modifiers.new(name="SmoothFlow", type="SMOOTH")
    smooth.factor = 0.55
    smooth.iterations = 10
    bpy.ops.object.modifier_apply(modifier=smooth.name)

    dec = obj.modifiers.new(name="OptimizeMesh", type="DECIMATE")
    dec.ratio = 0.35
    bpy.ops.object.modifier_apply(modifier=dec.name)

    for poly in obj.data.polygons:
        poly.use_smooth = True

    obj.data.materials.append(material)
    obj.select_set(False)
    return obj


# =============================================================================
# 3. PBR Materials & Main Build Pipeline
# =============================================================================

def make_material_glossy_resin() -> bpy.types.Material:
    mat = bpy.data.materials.new("Mat_Datawhale_GlossyResin")
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.014, 0.145, 0.56, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.04
    bsdf.inputs["Roughness"].default_value = 0.09
    bsdf.inputs["IOR"].default_value = 1.54
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = 0.14
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 1.0
        bsdf.inputs["Coat Roughness"].default_value = 0.025
        bsdf.inputs["Coat IOR"].default_value = 1.58
    return mat


def make_material_aqua_glass() -> bpy.types.Material:
    mat = bpy.data.materials.new("Mat_Datawhale_AquaGlass")
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.12, 0.66, 0.98, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.02
    bsdf.inputs["Roughness"].default_value = 0.04
    bsdf.inputs["IOR"].default_value = 1.49
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = 0.78
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 1.0
        bsdf.inputs["Coat Roughness"].default_value = 0.02
    return mat


def make_material_pearl_inlay() -> bpy.types.Material:
    mat = bpy.data.materials.new("Mat_Datawhale_PearlInlay")
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.97, 0.985, 1.0, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.12
    bsdf.inputs["Roughness"].default_value = 0.14
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.95
        bsdf.inputs["Coat Roughness"].default_value = 0.04
    return mat


def make_material_chrome_accent() -> bpy.types.Material:
    mat = bpy.data.materials.new("Mat_Datawhale_ChromeAccent")
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.86, 0.92, 0.98, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.94
    bsdf.inputs["Roughness"].default_value = 0.16
    return mat


def build_sculpture(logo_path: Path, blend_out: Path, glb_out: Path, render_dir: Path | None = None) -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)

    img = Image.open(logo_path).convert("RGBA")
    arr = np.array(img)
    img_h, img_w = arr.shape[:2]
    alpha_mask = arr[:, :, 3] > 128

    comps = connected_components(alpha_mask)
    if len(comps) < 3:
        raise RuntimeError(f"Expected >= 3 components (body + 2 spouts), found {len(comps)}")

    whale_raw = comps[0]
    spout_masks = comps[1:3]

    # Separate whale solid outer silhouette from eye & smile holes
    whale_solid, holes = fill_interior_holes(whale_raw)
    if len(holes) < 2:
        raise RuntimeError(f"Expected 2 interior holes (smile + eye), found {len(holes)}")
    smile_mask = holes[0]  # Larger crescent
    eye_mask = holes[1]    # Smaller circle

    scale_world = 2.15

    mat_resin = make_material_glossy_resin()
    mat_glass = make_material_aqua_glass()
    mat_pearl = make_material_pearl_inlay()
    mat_chrome = make_material_chrome_accent()

    root = bpy.data.objects.new("Datawhale_Sculpture_Root", None)
    bpy.context.collection.objects.link(root)

    # 1. Truly Spherical 3D Whale Body (thickness_ratio=0.92 -> plump circular cross-section!)
    whale_dist = exact_euclidean_distance(whale_solid)
    whale_body, body_hz_map = build_spherical_mesh_from_mask(
        name="Datawhale_Body_Spherical",
        solid_mask=whale_solid,
        dist_px=whale_dist,
        scale_world=scale_world,
        thickness_ratio=0.92,
        voxel_size=0.024,
        decimate_ratio=0.34,
        material=mat_resin,
        grid_step=2,
        smooth_iters=9,
    )
    whale_body.parent = root

    # 2. Curved Pearl-Porcelain Crescent Smile hugging the spherical belly on both sides
    for side_idx, z_sign in enumerate((1.0, -1.0)):
        smile_obj = build_curved_surface_inlay(
            name=f"Datawhale_Smile_{side_idx + 1}",
            hole_mask=smile_mask,
            body_half_z_map=body_hz_map,
            scale_world=scale_world,
            z_sign=z_sign,
            protrude=0.016,
            thickness=0.04,
            material=mat_pearl,
        )
        smile_obj.parent = root

    # 3. Spherical Pearl Eye Cabochons + Brushed Platinum Micro-Bezels nestled on the round cheek
    ey_ys, ey_xs = np.where(eye_mask)
    eye_px_x = float(ey_xs.mean())
    eye_px_y = float(ey_ys.mean())
    eye_radius = math.sqrt(len(ey_xs) / math.pi) / img_w * scale_world * 1.05
    eye_wx = (eye_px_x / img_w - 0.5) * scale_world
    eye_wy = (0.5 - eye_px_y / img_h) * scale_world
    eye_hz = float(body_hz_map[int(round(eye_px_y)), int(round(eye_px_x))])

    # Estimate local surface normal on the spherical cheek so the eye bezel sits flush!
    ix = int(max(1, min(img_w - 2, round(eye_px_x))))
    iy = int(max(1, min(img_h - 2, round(eye_px_y))))
    px_step = scale_world / img_w
    dh_dx = (float(body_hz_map[iy, ix + 1]) - float(body_hz_map[iy, ix - 1])) / (2.0 * px_step)
    dh_dy = -(float(body_hz_map[iy + 1, ix]) - float(body_hz_map[iy - 1, ix])) / (2.0 * px_step)

    for side_idx, z_sign in enumerate((1.0, -1.0)):
        n_vec = Vector((-dh_dx * z_sign, -dh_dy * z_sign, z_sign)).normalized()
        rot_quat = Vector((0.0, 0.0, 1.0)).rotation_difference(n_vec)
        eye_loc = Vector((eye_wx, eye_wy, z_sign * eye_hz)) + n_vec * 0.008

        bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=eye_radius, location=eye_loc)
        eye_obj = bpy.context.active_object
        eye_obj.name = f"Datawhale_Eye_Pearl_{side_idx + 1}"
        eye_obj.rotation_mode = "QUATERNION"
        eye_obj.rotation_quaternion = rot_quat
        eye_obj.scale = (1.0, 1.0, 0.65)
        bpy.ops.object.transform_apply(scale=True)
        for p in eye_obj.data.polygons:
            p.use_smooth = True
        eye_obj.data.materials.append(mat_pearl)
        eye_obj.parent = root

        bpy.ops.mesh.primitive_torus_add(
            major_radius=eye_radius * 1.04,
            minor_radius=0.01,
            major_segments=28,
            minor_segments=12,
            location=eye_loc - n_vec * 0.004,
        )
        bezel_obj = bpy.context.active_object
        bezel_obj.name = f"Datawhale_Eye_Bezel_{side_idx + 1}"
        bezel_obj.rotation_mode = "QUATERNION"
        bezel_obj.rotation_quaternion = rot_quat
        for p in bezel_obj.data.polygons:
            p.use_smooth = True
        bezel_obj.data.materials.append(mat_chrome)
        bezel_obj.parent = root

    # 4. Truly Round 3D Teardrop Aqua-Crystal Glass Water Spouts (thickness_ratio=0.95 -> round droplets!)
    spout_with_x = [(float(np.where(m)[1].mean()), m) for m in spout_masks]
    spout_with_x.sort(key=lambda item: item[0])
    for idx, (_, smask) in enumerate(spout_with_x):
        sdist = exact_euclidean_distance(smask)
        spout_obj, _ = build_spherical_mesh_from_mask(
            name=f"Datawhale_Spout_Droplet_{idx + 1}",
            solid_mask=smask,
            dist_px=sdist,
            scale_world=scale_world,
            thickness_ratio=0.95,
            voxel_size=0.016,
            decimate_ratio=0.4,
            material=mat_glass,
            grid_step=2,
            smooth_iters=7,
        )
        spout_obj.location.y += 0.045
        spout_obj.location.z = 0.045 if idx == 1 else -0.04
        spout_obj.parent = root

    # 5. Two delicate zero-gravity brushed-chrome water micro-beads near the spout
    for m_name, m_pos, m_rad in (
        ("Datawhale_MicroDroplet_A", (0.42, 0.84, 0.14), 0.036),
        ("Datawhale_MicroDroplet_B", (-0.08, 0.90, -0.11), 0.025),
    ):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=m_rad, location=m_pos)
        m_obj = bpy.context.active_object
        m_obj.name = m_name
        for p in m_obj.data.polygons:
            p.use_smooth = True
        m_obj.data.materials.append(mat_chrome)
        m_obj.parent = root

    # Stand upright in Blender Z-up space (facing -Y, +Z up) for both .blend and glTF Y-up .glb
    root.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    # Studio World & Lights for .blend
    world = bpy.data.worlds.new("StudioWorld")
    bpy.context.scene.world = world
    bg_node = world.node_tree.nodes.get("Background")
    bg_node.inputs[0].default_value = (0.91, 0.94, 0.99, 1.0)
    bg_node.inputs[1].default_value = 0.95

    def add_area_light(name: str, loc: tuple[float, float, float], rot_deg: tuple[float, float, float], energy: float, size: float, color: tuple[float, float, float]) -> None:
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        lo.location = loc
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        bpy.context.collection.objects.link(lo)

    add_area_light("Key_FrontRight", (2.8, -3.5, 2.4), (54, 0, 38), 360, 2.6, (1.0, 0.98, 0.95))
    add_area_light("Fill_Left", (-3.4, -2.5, 0.8), (78, 0, -52), 180, 3.2, (0.72, 0.92, 1.0))
    add_area_light("Rim_Back", (-0.6, 3.0, 2.4), (-130, 0, 12), 290, 2.4, (0.85, 0.95, 1.0))

    # Save .blend
    blend_out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_out.resolve()))

    # Export GLB 2.0
    glb_out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    for child in root.children:
        child.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=str(glb_out.resolve()),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
    )

    total_tris = sum(
        sum(len(p.vertices) - 2 for p in c.data.polygons)
        for c in root.children
        if c.type == "MESH"
    )
    glb_kb = glb_out.stat().st_size / 1024.0
    print(f"BUILT_BLEND: {blend_out}")
    print(f"BUILT_GLB:   {glb_out} ({glb_kb:.1f} KB, {total_tris} triangles)")

    if render_dir is not None:
        render_dir.mkdir(parents=True, exist_ok=True)
        scene = bpy.context.scene
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = 40
        scene.cycles.use_denoising = False
        scene.render.resolution_x = 900
        scene.render.resolution_y = 680
        scene.render.image_settings.file_format = "PNG"

        cam_data = bpy.data.cameras.new("StudioCam")
        cam_data.lens = 56
        cam_obj = bpy.data.objects.new("StudioCam", cam_data)
        bpy.context.collection.objects.link(cam_obj)
        scene.camera = cam_obj

        def aim_camera(loc: tuple[float, float, float], target: tuple[float, float, float] = (0.0, 0.0, 0.08)) -> None:
            cam_obj.location = Vector(loc)
            direction = Vector(target) - Vector(loc)
            cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

        # 1. Front view
        aim_camera((0.0, -4.3, 0.08))
        scene.render.filepath = str((render_dir / "spherical-front.png").resolve())
        bpy.ops.render.render(write_still=True)

        # 2. Pure 90-deg Side profile (proves round spherical body, NOT pancake!)
        aim_camera((4.3, 0.0, 0.08))
        scene.render.filepath = str((render_dir / "spherical-side.png").resolve())
        bpy.ops.render.render(write_still=True)

        # 3. 3/4 Oblique view
        aim_camera((2.6, -3.4, 0.85))
        scene.render.filepath = str((render_dir / "spherical-oblique.png").resolve())
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_SPHERICAL_PREVIEWS: {render_dir}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--logo", default="public/images/orgs/datawhalechina.png")
    parser.add_argument("--blend", default="assets/blender/datawhale-sculpture.blend")
    parser.add_argument("--glb", default="public/models/datawhale-sculpture.glb")
    parser.add_argument("--render-dir", default=None)
    args = parser.parse_args()

    build_sculpture(
        logo_path=Path(args.logo),
        blend_out=Path(args.blend),
        glb_out=Path(args.glb),
        render_dir=Path(args.render_dir) if args.render_dir else None,
    )


if __name__ == "__main__":
    main()
