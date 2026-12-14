"""
Reproducible Blender 5.0 (bpy) Builder — TensorLayer, BUPT-GAMMA & TsinghuaC3I 3D Sculptures
--------------------------------------------------------------------------------------------
1. TensorLayer (`tensorlayer-sculpture.glb`):
   True 3D interlocking T/L isometric architectural block sculpture (reads as T from front,
   L from side, exact iconic TensorLayer T/L from 3/4 view) in glossy teal resin + aqua glass
   + brushed silver collars.
2. BUPT-GAMMA (`gamma-sculpture.glb`):
   True 3D Graph Neural Network molecular sphere — 13 glossy indigo/obsidian/cyan graph nodes
   connected by brushed-platinum geodesic edges around a translucent frosted sapphire core.
3. TsinghuaC3I (`c3i-sculpture.glb`):
   True 3D Tsinghua Royal Purple & Brushed Imperial Gold sculptural "D" (sweeping beveled purple
   arch, stepped amethyst pillar, 3 brushed-gold upper-right bars, faceted gold triangle prism).

Run via:
  uv run --python 3.11 --with bpy --with pillow --with numpy \
    python scripts/blender/build_remaining_org_sculptures.py
"""

from __future__ import annotations

import argparse
import math
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth(obj: bpy.types.Object) -> None:
    for p in obj.data.polygons:
        p.use_smooth = True


def make_pbr_mat(
    name: str,
    color: tuple[float, float, float, float],
    metallic: float = 0.05,
    roughness: float = 0.12,
    clearcoat: float = 1.0,
    transmission: float = 0.0,
    ior: float = 1.52,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["IOR"].default_value = ior
    if "Transmission Weight" in bsdf.inputs and transmission > 0:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if "Coat Weight" in bsdf.inputs and clearcoat > 0:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
        bsdf.inputs["Coat Roughness"].default_value = 0.03
    return mat


def add_studio_world_and_lights() -> None:
    world = bpy.data.worlds.new("StudioWorld")
    bpy.context.scene.world = world
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.91, 0.94, 0.99, 1.0)
    bg.inputs[1].default_value = 0.95

    def add_area(name: str, loc: tuple[float, float, float], rot_deg: tuple[float, float, float], energy: float, size: float, color: tuple[float, float, float]) -> None:
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        lo.location = loc
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        bpy.context.collection.objects.link(lo)

    add_area("Key_FrontRight", (2.8, -3.5, 2.4), (54, 0, 38), 360, 2.6, (1.0, 0.98, 0.95))
    add_area("Fill_Left", (-3.4, -2.5, 0.8), (78, 0, -52), 180, 3.2, (0.76, 0.92, 1.0))
    add_area("Rim_Back", (-0.6, 3.0, 2.4), (-130, 0, 12), 290, 2.4, (0.88, 0.95, 1.0))


def save_and_export(root: bpy.types.Object, blend_out: Path, glb_out: Path) -> None:
    blend_out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_out.resolve()))

    glb_out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    root.select_set(True)
    for c in root.children:
        c.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=str(glb_out.resolve()),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_normals=True,
        export_materials="EXPORT",
        export_yup=True,
    )

    tris = sum(sum(len(p.vertices) - 2 for p in c.data.polygons) for c in root.children if c.type == "MESH")
    kb = glb_out.stat().st_size / 1024.0
    print(f"BUILT: {glb_out} ({kb:.1f} KB, {tris} tris) | source: {blend_out}")


def render_oblique(render_dir: Path, name: str, cam_loc: tuple[float, float, float]) -> None:
    render_dir.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 36
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 840
    scene.render.resolution_y = 640
    scene.render.image_settings.file_format = "PNG"

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 56
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    cam_obj.location = Vector(cam_loc)
    cam_obj.rotation_euler = (Vector((0, 0, 0)) - Vector(cam_loc)).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str((render_dir / f"{name}.png").resolve())
    bpy.ops.render.render(write_still=True)


# =============================================================================
# 1. TensorLayer — 立体 T/L 拼块雕塑 (3D Interlocking T/L Isometric Blocks)
# =============================================================================

def build_tensorlayer(blend_out: Path, glb_out: Path, render_dir: Path | None) -> None:
    clear_scene()

    mat_teal = make_pbr_mat("Mat_TL_TealResin", (0.04, 0.44, 0.49, 1.0), metallic=0.05, roughness=0.10, clearcoat=1.0)
    mat_aqua = make_pbr_mat("Mat_TL_AquaGlass", (0.14, 0.72, 0.78, 1.0), metallic=0.04, roughness=0.06, clearcoat=1.0, transmission=0.45)
    mat_silver = make_pbr_mat("Mat_TL_BrushedSilver", (0.86, 0.91, 0.95, 1.0), metallic=0.92, roughness=0.18, clearcoat=0.4)

    root = bpy.data.objects.new("TensorLayer_Sculpture_Root", None)
    bpy.context.collection.objects.link(root)

    def add_beveled_block(
        name: str,
        size: tuple[float, float, float],
        loc: tuple[float, float, float],
        mat: bpy.types.Material,
        bevel_w: float = 0.038,
    ) -> bpy.types.Object:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
        obj = bpy.context.active_object
        obj.name = name
        obj.scale = size
        bpy.ops.object.transform_apply(scale=True)
        bev = obj.modifiers.new("Bevel", type="BEVEL")
        bev.width = bevel_w
        bev.segments = 5
        bpy.ops.object.modifier_apply(modifier=bev.name)
        set_smooth(obj)
        obj.data.materials.append(mat)
        obj.parent = root
        return obj

    # Iconic 3D T/L block assembly (non-overlapping joints separated cleanly by brushed-silver collars):
    # - Top crossbar along X (y: +0.39 .. +0.73)
    add_beveled_block("TL_Top_Bar", (1.44, 0.34, 0.34), (0.0, 0.56, 0.0), mat_aqua)
    # - Vertical stem along Y (y: -0.37 .. +0.37, stops cleanly at silver collars — zero coplanar overlap!)
    add_beveled_block("TL_Vertical_Stem", (0.34, 0.74, 0.34), (0.0, 0.0, 0.0), mat_teal)
    # - Bottom corner hub + forward foot along +Z (y: -0.71 .. -0.37, z: -0.17 .. +0.75)
    add_beveled_block("TL_Bottom_Foot", (0.34, 0.34, 0.92), (0.0, -0.54, 0.29), mat_aqua)

    # Architectural brushed-silver joint collars & end-cap tiles (luxury interlocking block detail)
    add_beveled_block("TL_Joint_Collar_Top", (0.39, 0.055, 0.39), (0.0, 0.38, 0.0), mat_silver, bevel_w=0.012)
    add_beveled_block("TL_Joint_Collar_Bottom", (0.39, 0.055, 0.39), (0.0, -0.38, 0.0), mat_silver, bevel_w=0.012)
    add_beveled_block("TL_Cap_Left", (0.045, 0.28, 0.28), (-0.72, 0.56, 0.0), mat_silver, bevel_w=0.01)
    add_beveled_block("TL_Cap_Right", (0.045, 0.28, 0.28), (0.72, 0.56, 0.0), mat_silver, bevel_w=0.01)
    add_beveled_block("TL_Cap_Front", (0.28, 0.28, 0.045), (0.0, -0.54, 0.75), mat_silver, bevel_w=0.01)

    # Stand upright in Blender Z-up space (facing -Y, +Z up)
    root.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    add_studio_world_and_lights()
    save_and_export(root, blend_out, glb_out)
    if render_dir is not None:
        render_oblique(render_dir, "tensorlayer-oblique", (2.6, -2.9, 1.15))


# =============================================================================
# 2. BUPT-GAMMA — 立体图网络分子球 (3D Graph Neural Network Molecular Sphere)
# =============================================================================

def build_bupt_gamma(blend_out: Path, glb_out: Path, render_dir: Path | None) -> None:
    clear_scene()

    mat_indigo = make_pbr_mat("Mat_Gamma_IndigoNode", (0.09, 0.13, 0.58, 1.0), metallic=0.12, roughness=0.10, clearcoat=1.0)
    mat_obsidian = make_pbr_mat("Mat_Gamma_ObsidianNode", (0.03, 0.04, 0.08, 1.0), metallic=0.25, roughness=0.12, clearcoat=1.0)
    mat_cyan = make_pbr_mat("Mat_Gamma_CyanGlassNode", (0.14, 0.68, 0.98, 1.0), metallic=0.05, roughness=0.06, clearcoat=1.0, transmission=0.65)
    mat_core = make_pbr_mat("Mat_Gamma_CoreGlass", (0.24, 0.34, 0.92, 1.0), metallic=0.02, roughness=0.08, clearcoat=1.0, transmission=0.78, ior=1.48)
    mat_edge = make_pbr_mat("Mat_Gamma_PlatinumEdge", (0.82, 0.88, 0.96, 1.0), metallic=0.92, roughness=0.16, clearcoat=0.5)

    root = bpy.data.objects.new("BUPT_GAMMA_Sculpture_Root", None)
    bpy.context.collection.objects.link(root)

    # Generate 12 icosahedron vertices (radius 0.84) + signature lower-left Gamma pointer node
    phi = (1.0 + math.sqrt(5.0)) / 2.0
    raw_verts = [
        (-1, phi, 0), (1, phi, 0), (-1, -phi, 0), (1, -phi, 0),
        (0, -1, phi), (0, 1, phi), (0, -1, -phi), (0, 1, -phi),
        (phi, 0, -1), (phi, 0, 1), (-phi, 0, -1), (-phi, 0, 1),
    ]
    radius = 0.84
    nodes = [Vector(v).normalized() * radius for v in raw_verts]
    # Add signature Gamma brain-speech pointer tail node at bottom-left
    tail_node = Vector((-0.68, -0.88, 0.28))
    nodes.append(tail_node)

    # 1. Translucent Sapphire Glass Inner Core Sphere
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=24, radius=0.40, location=(0, 0, 0))
    core = bpy.context.active_object
    core.name = "Gamma_Core_GlassSphere"
    set_smooth(core)
    core.data.materials.append(mat_core)
    core.parent = root

    # 2. Glossy Spherical Graph Nodes
    node_mats = [mat_indigo, mat_obsidian, mat_cyan]
    for i, pos in enumerate(nodes):
        n_rad = 0.145 if i in (1, 5, 9) else (0.125 if i == len(nodes) - 1 else 0.115)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=n_rad, location=pos)
        s = bpy.context.active_object
        s.name = f"Gamma_Node_{i:02d}"
        set_smooth(s)
        s.data.materials.append(node_mats[i % len(node_mats)])
        s.parent = root

    # 3. Geodesic Metallic Graph Edges connecting nearest neighbors (icosahedron edges + core spokes)
    def add_edge(name: str, p0: Vector, p1: Vector, rad: float) -> None:
        vec = p1 - p0
        length = vec.length
        if length < 1e-4:
            return
        mid = (p0 + p1) * 0.5
        bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=rad, depth=length, location=mid)
        cyl = bpy.context.active_object
        cyl.name = name
        cyl.rotation_mode = "QUATERNION"
        cyl.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(vec.normalized())
        set_smooth(cyl)
        cyl.data.materials.append(mat_edge)
        cyl.parent = root

    edge_idx = 0
    # Outer geodesic edges (distance ~ 1.05 * radius for icosahedron)
    for i in range(12):
        for j in range(i + 1, 12):
            if (nodes[i] - nodes[j]).length < radius * 1.15:
                add_edge(f"Gamma_Edge_{edge_idx:02d}", nodes[i], nodes[j], 0.022)
                edge_idx += 1

    # Connect signature lower-left pointer node to its 2 nearest sphere nodes
    dists_to_tail = sorted([( (nodes[i] - tail_node).length, i ) for i in range(12)])
    for _, nbr_i in dists_to_tail[:2]:
        add_edge(f"Gamma_TailEdge_{nbr_i}", tail_node, nodes[nbr_i], 0.024)

    # 4 subtle internal spokes anchoring the glass core
    for idx_anchor in (0, 3, 5, 10):
        add_edge(f"Gamma_CoreSpoke_{idx_anchor}", Vector((0, 0, 0)), nodes[idx_anchor], 0.015)

    root.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    add_studio_world_and_lights()
    save_and_export(root, blend_out, glb_out)
    if render_dir is not None:
        render_oblique(render_dir, "gamma-oblique", (2.3, -3.1, 0.9))


# =============================================================================
# 3. TsinghuaC3I — 紫金立体 D (Tsinghua Royal Purple & Brushed Imperial Gold "D")
# =============================================================================

def build_tsinghua_c3i(blend_out: Path, glb_out: Path, render_dir: Path | None) -> None:
    clear_scene()

    mat_purple = make_pbr_mat("Mat_C3I_RoyalPurple", (0.24, 0.045, 0.46, 1.0), metallic=0.06, roughness=0.095, clearcoat=1.0)
    mat_amethyst = make_pbr_mat("Mat_C3I_AmethystGlass", (0.42, 0.16, 0.68, 1.0), metallic=0.04, roughness=0.07, clearcoat=1.0, transmission=0.35)
    mat_gold = make_pbr_mat("Mat_C3I_ImperialGold", (0.95, 0.76, 0.32, 1.0), metallic=0.94, roughness=0.15, clearcoat=0.6)

    root = bpy.data.objects.new("TsinghuaC3I_Sculpture_Root", None)
    bpy.context.collection.objects.link(root)

    # Helper: extruded 2D closed polygon curve -> beveled 3D sculpture piece
    def add_extruded_shape(
        name: str,
        pts_xy: list[tuple[float, float]],
        extrude: float,
        bevel_d: float,
        mat: bpy.types.Material,
        z_offset: float = 0.0,
    ) -> bpy.types.Object:
        cd = bpy.data.curves.new(f"{name}_Curve", type="CURVE")
        cd.dimensions = "2D"
        cd.fill_mode = "BOTH"
        cd.extrude = extrude
        cd.bevel_depth = bevel_d
        cd.bevel_resolution = 6
        sp = cd.splines.new("POLY")
        sp.points.add(len(pts_xy) - 1)
        for idx, (x, y) in enumerate(pts_xy):
            sp.points[idx].co = (x, y, 0.0, 1.0)
        sp.use_cyclic_u = True
        obj = bpy.data.objects.new(name, cd)
        bpy.context.collection.objects.link(obj)
        obj.location.z = z_offset
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.convert(target="MESH")
        obj = bpy.context.active_object
        set_smooth(obj)
        obj.data.materials.append(mat)
        obj.select_set(False)
        obj.parent = root
        return obj

    # 1. Bold Sculptural "D" Outer Purple Arch (sweeping clockwise from left spine to right curve — bold C3I/D silhouette)
    # Build a crisp architectural D-arch (flat vertical left spine OR C3I left-curved D — let's build a monumental
    # sculptural "D" honoring Tsinghua C3I: vertical amethyst spine on left + sweeping royal purple D-arch on right,
    # with the 3 imperial-gold signal bars and faceted gold triangle accent!)
    r_out = 0.86
    r_in = 0.44
    spine_x = -0.22
    arc_segs = 36

    # Sweeping D-curve (right semicircle from +90 deg down to -90 deg)
    d_pts: list[tuple[float, float]] = [(spine_x, r_out)]
    for i in range(arc_segs + 1):
        ang = math.pi * 0.5 - (math.pi * i) / arc_segs
        d_pts.append((spine_x + 0.16 + r_out * math.cos(ang), r_out * math.sin(ang)))
    d_pts.append((spine_x, -r_out))
    # Return along inner curve
    d_pts.append((spine_x, -r_in))
    for i in range(arc_segs + 1):
        ang = -math.pi * 0.5 + (math.pi * i) / arc_segs
        d_pts.append((spine_x + 0.14 + r_in * math.cos(ang), r_in * math.sin(ang)))
    d_pts.append((spine_x, r_in))

    add_extruded_shape("C3I_D_PurpleArch", d_pts, extrude=0.17, bevel_d=0.055, mat=mat_purple, z_offset=0.0)

    # 2. Stepped Vertical Amethyst Spine Pillar (closes the 'D' with layered architectural depth)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(spine_x - 0.16, 0.0, 0.03))
    spine = bpy.context.active_object
    spine.name = "C3I_D_AmethystSpine"
    spine.scale = (0.36, 1.72, 0.42)
    bpy.ops.object.transform_apply(scale=True)
    bev = spine.modifiers.new("Bevel", type="BEVEL")
    bev.width = 0.048
    bev.segments = 6
    bpy.ops.object.modifier_apply(modifier=bev.name)
    set_smooth(spine)
    spine.data.materials.append(mat_amethyst)
    spine.parent = root

    # 3. Imperial Gold Architectural Accents (3 signature horizontal bars + inner gold rim + faceted gold prism)
    for b_idx, by in enumerate((0.68, 0.48, 0.28)):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(spine_x - 0.16, by, 0.03))
        bar = bpy.context.active_object
        bar.name = f"C3I_Gold_Bar_{b_idx}"
        bar.scale = (0.43, 0.09, 0.47)
        bpy.ops.object.transform_apply(scale=True)
        bmod = bar.modifiers.new("Bevel", type="BEVEL")
        bmod.width = 0.018
        bmod.segments = 4
        bpy.ops.object.modifier_apply(modifier=bmod.name)
        set_smooth(bar)
        bar.data.materials.append(mat_gold)
        bar.parent = root

    # Inner Brushed-Gold Trim Arc lining the inside of the 'D' aperture
    inner_gold_pts: list[tuple[float, float]] = []
    for i in range(28 + 1):
        ang = math.pi * 0.5 - (math.pi * i) / 28
        inner_gold_pts.append((spine_x + 0.14 + (r_in + 0.01) * math.cos(ang), (r_in + 0.01) * math.sin(ang)))
    for i in range(28 + 1):
        ang = -math.pi * 0.5 + (math.pi * i) / 28
        inner_gold_pts.append((spine_x + 0.14 + (r_in - 0.055) * math.cos(ang), (r_in - 0.055) * math.sin(ang)))
    add_extruded_shape("C3I_Gold_InnerTrim", inner_gold_pts, extrude=0.20, bevel_d=0.018, mat=mat_gold, z_offset=0.0)

    # Signature Bottom Faceted Gold Pyramid/Triangle Accent (echoing TsinghuaC3I bottom triangle)
    tri_pts = [
        (spine_x - 0.34, -0.84),
        (spine_x + 0.06, -0.84),
        (spine_x - 0.14, -0.44),
    ]
    add_extruded_shape("C3I_Gold_Triangle", tri_pts, extrude=0.22, bevel_d=0.025, mat=mat_gold, z_offset=0.02)

    root.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    add_studio_world_and_lights()
    save_and_export(root, blend_out, glb_out)
    if render_dir is not None:
        render_oblique(render_dir, "c3i-oblique", (2.3, -3.2, 0.85))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--render-dir", default=None)
    args = parser.parse_args()
    rdir = Path(args.render_dir) if args.render_dir else None

    build_tensorlayer(
        blend_out=Path("assets/blender/tensorlayer-sculpture.blend"),
        glb_out=Path("public/models/tensorlayer-sculpture.glb"),
        render_dir=rdir,
    )
    build_bupt_gamma(
        blend_out=Path("assets/blender/gamma-sculpture.blend"),
        glb_out=Path("public/models/gamma-sculpture.glb"),
        render_dir=rdir,
    )
    build_tsinghua_c3i(
        blend_out=Path("assets/blender/c3i-sculpture.blend"),
        glb_out=Path("public/models/c3i-sculpture.glb"),
        render_dir=rdir,
    )


if __name__ == "__main__":
    main()
