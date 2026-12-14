"""
Reproducible Blender 5.0 (bpy) 3D Sculpture Builder — Datawhale Floating Sculpture
-------------------------------------------------------------------------------
Reads the official Datawhale logo (`public/images/orgs/datawhalechina.png`),
extracts exact silhouette & hole contours (body, eye, smile, twin water spouts),
sculpts a volumetric glossy-resin + aqua-crystal-glass + pearl-inlay 3D floating
sculpture, and exports:
  1. Editable Blender source: `assets/blender/datawhale-sculpture.blend`
  2. Production GLB 2.0:      `public/models/datawhale-sculpture.glb`
  3. Studio preview renders:  optional front & 3/4 oblique PNGs when `--render-dir` is passed.

Run via:
  uv run --python 3.11 --with bpy --with pillow --with numpy \
    python scripts/blender/build_datawhale_sculpture.py
"""

from __future__ import annotations

import argparse
import math
import os
from collections import deque
from pathlib import Path

import bpy
import numpy as np
from PIL import Image


# =============================================================================
# 1. Exact Silhouette & Hole Extraction (Marching Squares + Chaikin Smoothing)
# =============================================================================

def _polygon_area(pts: list[tuple[float, float]]) -> float:
    area = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % n]
        area += x1 * y2 - x2 * y1
    return 0.5 * area


def _chaikin_smooth_closed(pts: list[tuple[float, float]], iterations: int = 3) -> list[tuple[float, float]]:
    cur = list(pts)
    for _ in range(iterations):
        nxt: list[tuple[float, float]] = []
        n = len(cur)
        for i in range(n):
            p0 = cur[i]
            p1 = cur[(i + 1) % n]
            nxt.append((0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]))
            nxt.append((0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]))
        cur = nxt
    return cur


def _resample_closed(pts: list[tuple[float, float]], target_count: int) -> list[tuple[float, float]]:
    n = len(pts)
    if n <= target_count:
        return pts
    dists = [0.0]
    for i in range(n):
        p0 = pts[i]
        p1 = pts[(i + 1) % n]
        dists.append(dists[-1] + math.hypot(p1[0] - p0[0], p1[1] - p0[1]))
    total = dists[-1]
    if total <= 1e-6:
        return pts
    out: list[tuple[float, float]] = []
    step = total / target_count
    seg = 0
    for k in range(target_count):
        d = k * step
        while seg < n - 1 and dists[seg + 1] < d:
            seg += 1
        d0, d1 = dists[seg], dists[seg + 1]
        t = 0.0 if d1 <= d0 else (d - d0) / (d1 - d0)
        p0 = pts[seg]
        p1 = pts[(seg + 1) % n]
        out.append((p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t))
    return out


def extract_contours(mask: np.ndarray) -> list[list[tuple[float, float]]]:
    """Extract closed iso-contours from a padded boolean mask using Marching Squares."""
    padded = np.pad(mask.astype(np.uint8), 1, mode="constant", constant_values=0)
    h, w = padded.shape

    # Marching squares lookup: segments between edge midpoints
    # Edges: 0=top(x+0.5, y), 1=right(x+1, y+0.5), 2=bottom(x+0.5, y+1), 3=left(x, y+0.5)
    ms_table = {
        1: [(3, 2)],
        2: [(2, 1)],
        3: [(3, 1)],
        4: [(0, 1)],
        5: [(3, 0), (2, 1)],
        6: [(0, 2)],
        7: [(3, 0)],
        8: [(0, 3)],
        9: [(0, 2)],
        10: [(0, 1), (2, 3)],
        11: [(0, 1)],
        12: [(1, 3)],
        13: [(1, 2)],
        14: [(2, 3)],
    }

    def edge_pt(x: int, y: int, edge: int) -> tuple[float, float]:
        if edge == 0:
            return (x + 0.5, float(y))
        if edge == 1:
            return (float(x + 1), y + 0.5)
        if edge == 2:
            return (x + 0.5, float(y + 1))
        return (float(x), y + 0.5)

    adj: dict[tuple[float, float], list[tuple[float, float]]] = {}
    for y in range(h - 1):
        for x in range(w - 1):
            tl = padded[y, x]
            tr = padded[y, x + 1]
            br = padded[y + 1, x + 1]
            bl = padded[y + 1, x]
            code = (tl << 3) | (tr << 2) | (br << 1) | bl
            segs = ms_table.get(code)
            if not segs:
                continue
            for e0, e1 in segs:
                p0 = edge_pt(x, y, e0)
                p1 = edge_pt(x, y, e1)
                adj.setdefault(p0, []).append(p1)
                adj.setdefault(p1, []).append(p0)

    visited_edges: set[tuple[tuple[float, float], tuple[float, float]]] = set()
    loops: list[list[tuple[float, float]]] = []

    for start_pt, nbrs in adj.items():
        for nxt in nbrs:
            e_key = (start_pt, nxt) if start_pt < nxt else (nxt, start_pt)
            if e_key in visited_edges:
                continue
            loop = [start_pt]
            prev = start_pt
            curr = nxt
            visited_edges.add(e_key)
            while curr != start_pt:
                loop.append(curr)
                candidates = adj.get(curr, [])
                chosen = None
                for c in candidates:
                    if c == prev:
                        continue
                    ck = (curr, c) if curr < c else (c, curr)
                    if ck not in visited_edges:
                        chosen = c
                        visited_edges.add(ck)
                        break
                if chosen is None:
                    break
                prev, curr = curr, chosen
            if len(loop) >= 12:
                # Undo padding offset (-1, -1)
                loops.append([(px - 1.0, py - 1.0) for px, py in loop])

    return loops


def compute_interior_distance(mask: np.ndarray) -> np.ndarray:
    """Fast BFS Manhattan-approximated + smoothed interior distance map (0 outside, 1 at deepest core)."""
    h, w = mask.shape
    dist = np.full((h, w), -1, dtype=np.int32)
    q: deque[tuple[int, int]] = deque()
    for y in range(h):
        for x in range(w):
            if not mask[y, x]:
                dist[y, x] = 0
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        nd = dist[cy, cx] + 1
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and dist[ny, nx] == -1:
                dist[ny, nx] = nd
                q.append((ny, nx))

    dist_f = np.maximum(dist, 0).astype(np.float32)
    # 3x3 box blur passes for organic pillow dome smoothness
    for _ in range(5):
        p = np.pad(dist_f, 1, mode="edge")
        dist_f = (
            p[:-2, :-2] + p[:-2, 1:-1] + p[:-2, 2:]
            + p[1:-1, :-2] + p[1:-1, 1:-1] + p[1:-1, 2:]
            + p[2:, :-2] + p[2:, 1:-1] + p[2:, 2:]
        ) / 9.0
    max_val = float(dist_f.max())
    return dist_f / max_val if max_val > 0 else dist_f


# =============================================================================
# 2. Blender 5.0 Scene, PBR Materials & Sculptural Geometry Builders
# =============================================================================

def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material_glossy_resin() -> bpy.types.Material:
    mat = bpy.data.materials.new("Mat_Datawhale_GlossyResin")
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    # Refined translucent-feeling deep azure resin (sophisticated gallery sculpture, not plastic toy)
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
    # Hand-blown crystal aqua glass for floating water spouts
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
    # Crisp luminous porcelain-pearl inlay for eye cabochon & crescent smile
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
    # Brushed cool platinum-titanium for sculptural mid-seam spine & eye micro-bezel
    bsdf.inputs["Base Color"].default_value = (0.86, 0.92, 0.98, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.94
    bsdf.inputs["Roughness"].default_value = 0.18
    return mat


def create_curve_mesh(
    name: str,
    loops_world: list[list[tuple[float, float]]],
    extrude: float,
    bevel_depth: float,
    bevel_res: int,
    material: bpy.types.Material,
    voxel_size: float | None = None,
    decimate_ratio: float | None = None,
    dist_map: np.ndarray | None = None,
    img_w: int = 256,
    img_h: int = 256,
    scale_world: float = 2.0,
    puff_strength: float = 0.0,
) -> bpy.types.Object:
    curve_data = bpy.data.curves.new(name=f"{name}_Curve", type="CURVE")
    curve_data.dimensions = "2D"
    curve_data.fill_mode = "BOTH"
    curve_data.extrude = extrude
    curve_data.bevel_depth = bevel_depth
    curve_data.bevel_resolution = bevel_res
    curve_data.resolution_u = 24

    for loop in loops_world:
        spline = curve_data.splines.new("POLY")
        spline.points.add(len(loop) - 1)
        for idx, (wx, wy) in enumerate(loop):
            spline.points[idx].co = (wx, wy, 0.0, 1.0)
        spline.use_cyclic_u = True

    obj = bpy.data.objects.new(name, curve_data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)

    # Convert 2D curve with bevel into true 3D polygon mesh
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.active_object

    # Voxel remesh creates watertight uniform quad topology for smooth volumetric sculpting
    if voxel_size is not None:
        remesh = obj.modifiers.new(name="VoxelRemesh", type="REMESH")
        remesh.mode = "VOXEL"
        remesh.voxel_size = voxel_size
        remesh.use_smooth_shade = True
        bpy.ops.object.modifier_apply(modifier=remesh.name)

    # Organic volumetric pillow inflation based on interior distance field
    if puff_strength > 0.0 and dist_map is not None:
        mesh = obj.data
        for v in mesh.vertices:
            px = (v.co.x / scale_world + 0.5) * img_w
            py = (0.5 - v.co.y / scale_world) * img_h
            ix = int(max(0, min(img_w - 1, round(px))))
            iy = int(max(0, min(img_h - 1, round(py))))
            d = float(dist_map[iy, ix])
            if d > 0.02:
                # Smooth dome inflation preserving beveled edges
                puff = puff_strength * (d ** 0.68)
                sign_z = 1.0 if v.co.z >= 0.0 else -1.0
                v.co.z += sign_z * puff
        mesh.update()

    # Smooth corrective pass for liquid-gloss highlight flow
    smooth = obj.modifiers.new(name="SmoothFlow", type="SMOOTH")
    smooth.factor = 0.45
    smooth.iterations = 4
    bpy.ops.object.modifier_apply(modifier=smooth.name)

    if decimate_ratio is not None:
        dec = obj.modifiers.new(name="OptimizeMesh", type="DECIMATE")
        dec.ratio = decimate_ratio
        bpy.ops.object.modifier_apply(modifier=dec.name)

    # Smooth shading on all faces
    for poly in obj.data.polygons:
        poly.use_smooth = True

    obj.data.materials.append(material)
    obj.select_set(False)
    return obj


def build_sculpture(logo_path: Path, blend_out: Path, glb_out: Path, render_dir: Path | None = None) -> None:
    clear_scene()

    img = Image.open(logo_path).convert("RGBA")
    arr = np.array(img)
    img_h, img_w = arr.shape[:2]
    mask = arr[:, :, 3] > 128

    raw_loops = extract_contours(mask)
    if len(raw_loops) < 5:
        raise RuntimeError(f"Expected >= 5 contours in Datawhale logo, found {len(raw_loops)}")

    # Sort contours by absolute area descending:
    # 0: Whale outer body, 1: Smile hole, 2: Right large spout, 3: Eye hole, 4: Left small spout
    loops_with_meta = []
    for lp in raw_loops:
        area = abs(_polygon_area(lp))
        cx = sum(p[0] for p in lp) / len(lp)
        cy = sum(p[1] for p in lp) / len(lp)
        loops_with_meta.append((area, cx, cy, lp))
    loops_with_meta.sort(key=lambda item: item[0], reverse=True)

    # Identify contours geometrically (robust & deterministic)
    body_loop = loops_with_meta[0][3]
    # Spouts sit in the upper region (cy < img_h * 0.30); eye & smile sit inside lower-right body
    spouts = [item for item in loops_with_meta[1:6] if item[2] < img_h * 0.30]
    inner_holes = [item for item in loops_with_meta[1:6] if item[2] >= img_h * 0.30]
    inner_holes.sort(key=lambda item: item[0], reverse=True)  # [0]=smile, [1]=eye
    smile_loop = inner_holes[0][3]
    eye_item = inner_holes[1]
    eye_loop = eye_item[3]

    scale_world = 2.15  # Normalized sculpture width ~2.0m centered at origin

    def to_world(lp: list[tuple[float, float]], target_pts: int) -> list[tuple[float, float]]:
        sm = _chaikin_smooth_closed(lp, iterations=3)
        rs = _resample_closed(sm, target_pts)
        return [((x / img_w - 0.5) * scale_world, (0.5 - y / img_h) * scale_world) for x, y in rs]

    body_w = to_world(body_loop, 140)
    smile_w = to_world(smile_loop, 64)
    eye_w = to_world(eye_loop, 36)

    dist_map = compute_interior_distance(mask)

    mat_resin = make_material_glossy_resin()
    mat_glass = make_material_aqua_glass()
    mat_pearl = make_material_pearl_inlay()
    mat_chrome = make_material_chrome_accent()

    # Root empty for clean hierarchy in .blend and .glb
    root = bpy.data.objects.new("Datawhale_Sculpture_Root", None)
    bpy.context.collection.objects.link(root)

    # 1. Main Whale Body (sleeker sculptural bevel + refined organic dome, avoids balloon-toy look)
    whale_body = create_curve_mesh(
        name="Datawhale_Body",
        loops_world=[body_w, smile_w, eye_w],
        extrude=0.115,
        bevel_depth=0.058,
        bevel_res=8,
        material=mat_resin,
        voxel_size=0.019,
        decimate_ratio=0.28,
        dist_map=dist_map,
        img_w=img_w,
        img_h=img_h,
        scale_world=scale_world,
        puff_strength=0.125,
    )
    whale_body.parent = root

    # 1b. Brushed Titanium Precision Mid-Seam Spine (subtle jeweler's metallic edge visible on 3/4 turn)
    metal_spine = create_curve_mesh(
        name="Datawhale_Metal_Spine",
        loops_world=[body_w],
        extrude=0.018,
        bevel_depth=0.012,
        bevel_res=4,
        material=mat_chrome,
        voxel_size=None,
        decimate_ratio=None,
        dist_map=None,
        puff_strength=0.0,
    )
    metal_spine.scale = (1.012, 1.012, 1.0)
    bpy.context.view_layer.objects.active = metal_spine
    metal_spine.select_set(True)
    bpy.ops.object.transform_apply(scale=True)
    metal_spine.select_set(False)
    metal_spine.parent = root

    # 2. Luminous Pearl-Porcelain Crescent Smile Inlay (cleanly flush-proud against puffed body)
    smile_inlay = create_curve_mesh(
        name="Datawhale_Smile_Inlay",
        loops_world=[smile_w],
        extrude=0.175,
        bevel_depth=0.036,
        bevel_res=6,
        material=mat_pearl,
        voxel_size=0.016,
        decimate_ratio=0.35,
        dist_map=dist_map,
        img_w=img_w,
        img_h=img_h,
        scale_world=scale_world,
        puff_strength=0.075,
    )
    smile_inlay.parent = root

    # 3. Tactile Pearl Cabochon Eye + Brushed Platinum Micro-Bezel Ring
    eye_cx = (eye_item[1] / img_w - 0.5) * scale_world
    eye_cy = (0.5 - eye_item[2] / img_h) * scale_world
    eye_radius = math.sqrt(eye_item[0] / math.pi) / img_w * scale_world * 1.04

    ex_px = int(max(0, min(img_w - 1, round(eye_item[1]))))
    ey_px = int(max(0, min(img_h - 1, round(eye_item[2]))))
    local_half_z = 0.115 + 0.058 + 0.125 * (float(dist_map[ey_px, ex_px]) ** 0.68)

    for side_idx, z_sign in enumerate((1.0, -1.0)):
        eye_z = z_sign * (local_half_z * 0.88)
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=32,
            ring_count=20,
            radius=eye_radius,
            location=(eye_cx, eye_cy, eye_z),
        )
        eye_obj = bpy.context.active_object
        eye_obj.name = f"Datawhale_Eye_Pearl_{side_idx + 1}"
        eye_obj.scale = (1.0, 1.0, 0.68)
        bpy.ops.object.transform_apply(scale=True)
        for p in eye_obj.data.polygons:
            p.use_smooth = True
        eye_obj.data.materials.append(mat_pearl)
        eye_obj.parent = root

        bpy.ops.mesh.primitive_torus_add(
            major_radius=eye_radius * 1.05,
            minor_radius=0.009,
            major_segments=32,
            minor_segments=12,
            location=(eye_cx, eye_cy, eye_z),
        )
        bezel_obj = bpy.context.active_object
        bezel_obj.name = f"Datawhale_Eye_Bezel_{side_idx + 1}"
        for p in bezel_obj.data.polygons:
            p.use_smooth = True
        bezel_obj.data.materials.append(mat_chrome)
        bezel_obj.parent = root

    # 4. Sculpted Aqua-Crystal Glass Water Spouts (volumetric droplets floating cleanly above crown)
    spouts.sort(key=lambda item: item[1])  # left to right
    for idx, (s_area, scx, scy, sloop) in enumerate(spouts):
        s_world = to_world(sloop, 48)
        spout_obj = create_curve_mesh(
            name=f"Datawhale_Spout_{idx + 1}",
            loops_world=[s_world],
            extrude=0.055,
            bevel_depth=0.052,
            bevel_res=7,
            material=mat_glass,
            voxel_size=0.015,
            decimate_ratio=0.38,
            dist_map=dist_map,
            img_w=img_w,
            img_h=img_h,
            scale_world=scale_world,
            puff_strength=0.085,
        )
        # Clean air-gap above crown + subtle Z stagger for spatial depth
        spout_obj.location.y += 0.115
        spout_obj.location.z = 0.06 if idx == 1 else -0.055
        spout_obj.parent = root

    # 5. Two tiny brushed-chrome zero-gravity micro-droplets near the spout (minimal spatial accent)
    micro_specs = [
        ("Datawhale_MicroDroplet_A", (0.42, 0.88, 0.14), 0.036),
        ("Datawhale_MicroDroplet_B", (-0.08, 0.96, -0.11), 0.024),
    ]
    for m_name, m_pos, m_rad in micro_specs:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=m_rad, location=m_pos)
        m_obj = bpy.context.active_object
        m_obj.name = m_name
        for p in m_obj.data.polygons:
            p.use_smooth = True
        m_obj.data.materials.append(mat_chrome)
        m_obj.parent = root

    # Stand sculpture upright in Blender Z-up space (facing -Y, +Z up) so both
    # Blender (.blend) and glTF/Three.js (.glb with export_yup=True) are 100% upright!
    root.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    # Studio Lighting & Camera inside .blend so opening it in Blender immediately looks great
    world = bpy.data.worlds.new("StudioWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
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

    add_area_light("Key_Softbox", (3.2, -3.5, 3.0), (58, 0, 42), 260, 2.8, (1.0, 0.97, 0.93))
    add_area_light("Fill_Cyan", (-3.8, -2.2, 1.4), (72, 0, -56), 140, 3.4, (0.72, 0.90, 1.0))
    add_area_light("Rim_Top", (0.2, 3.2, 2.8), (-132, 0, 0), 210, 2.6, (0.88, 0.95, 1.0))

    # Save editable .blend source
    blend_out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_out.resolve()))

    # Export clean GLB 2.0 (only the sculpture hierarchy, no studio lights/camera)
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

    # Print triangle & file stats
    total_tris = 0
    for child in root.children:
        if child.type == "MESH":
            total_tris += sum(len(p.vertices) - 2 for p in child.data.polygons)
    glb_kb = glb_out.stat().st_size / 1024.0
    print(f"BUILT_BLEND: {blend_out}")
    print(f"BUILT_GLB:   {glb_out} ({glb_kb:.1f} KB, {total_tris} triangles)")

    # Optional Cycles CPU studio renders (Front + 3/4 Oblique)
    if render_dir is not None:
        render_dir.mkdir(parents=True, exist_ok=True)
        scene = bpy.context.scene
        scene.render.engine = "CYCLES"
        scene.cycles.device = "CPU"
        scene.cycles.samples = 48
        scene.cycles.use_denoising = False
        scene.render.resolution_x = 960
        scene.render.resolution_y = 720
        scene.render.image_settings.file_format = "PNG"

        cam_data = bpy.data.cameras.new("StudioCam")
        cam_data.lens = 58
        cam_obj = bpy.data.objects.new("StudioCam", cam_data)
        bpy.context.collection.objects.link(cam_obj)
        scene.camera = cam_obj

        # Upright Blender Z-up look-at helper (sculpture stands upright in XZ plane facing -Y, +Z up)
        from mathutils import Vector

        def aim_camera(loc: tuple[float, float, float], target: tuple[float, float, float] = (0.0, 0.0, 0.06)) -> None:
            cam_obj.location = Vector(loc)
            direction = Vector(target) - Vector(loc)
            cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

        # Adjust studio softboxes for crisp Luni / Adobe Taking Shape reflections
        for obj in list(bpy.context.collection.objects):
            if obj.type == "LIGHT":
                bpy.data.objects.remove(obj, do_unlink=True)

        add_area_light("Key_FrontRight", (2.8, -3.5, 2.4), (54, 0, 38), 360, 2.6, (1.0, 0.98, 0.95))
        add_area_light("Fill_Left", (-3.4, -2.5, 0.8), (78, 0, -52), 180, 3.2, (0.72, 0.92, 1.0))
        add_area_light("Rim_Back", (-0.6, 3.0, 2.4), (-130, 0, 12), 290, 2.4, (0.85, 0.95, 1.0))

        # Front view (upright: spouts on top, tail on left, smiling right)
        aim_camera((0.0, -4.15, 0.06))
        scene.render.filepath = str((render_dir / "datawhale-front.png").resolve())
        bpy.ops.render.render(write_still=True)

        # 3/4 Oblique view (revealing volumetric thickness, pearl eye/smile, glass spout depth)
        aim_camera((2.35, -3.35, 0.72))
        scene.render.filepath = str((render_dir / "datawhale-oblique.png").resolve())
        bpy.ops.render.render(write_still=True)
        print(f"RENDERED_PREVIEWS: {render_dir}")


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
