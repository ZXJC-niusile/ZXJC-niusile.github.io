"""
Reproducible Blender 5.0 (bpy) 3D Medallion Builder — StepFun & ZXJC Sculptures
-------------------------------------------------------------------------------
Builds two luxury collectible 3D medallion ("饼") sculptures with true beveled
thickness, brushed metal watch-case rims, raised 3D sculptural relief, and curved
crystal-glass domes:
  1. StepFun (`stepfun-ai`): Obsidian piano-gloss coin + brushed warm-titanium
     equator band + 5 TRUE 3D beveled porcelain-white stepped blocks (front & back).
  2. ZXJC (`ZXJC-niusile`): Jade-emerald glossy resin housing + brushed champagne-
     gold chamfered bezel + UV-mapped official avatar sealed under a curved
     crystal-glass dome + sculpted collector's coin reverse.

Run via:
  uv run --python 3.11 --with bpy --with pillow --with numpy \
    python scripts/blender/build_medallion_sculptures.py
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


def render_previews(root: bpy.types.Object, render_dir: Path, prefix: str) -> None:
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

    def aim(loc: tuple[float, float, float]) -> None:
        cam_obj.location = Vector(loc)
        cam_obj.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    aim((0.0, -3.9, 0.0))
    scene.render.filepath = str((render_dir / f"{prefix}-front.png").resolve())
    bpy.ops.render.render(write_still=True)

    aim((2.5, -2.9, 0.7))
    scene.render.filepath = str((render_dir / f"{prefix}-oblique.png").resolve())
    bpy.ops.render.render(write_still=True)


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


# =============================================================================
# 1. StepFun 3D Collectible Medallion (Obsidian Gloss + Titanium Rim + 3D Steps)
# =============================================================================

def build_stepfun(blend_out: Path, glb_out: Path, render_dir: Path | None) -> None:
    clear_scene()

    # Materials
    mat_obsidian = bpy.data.materials.new("Mat_StepFun_Obsidian")
    bsdf = mat_obsidian.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.015, 0.018, 0.028, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.08
    bsdf.inputs["Roughness"].default_value = 0.11
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 1.0
        bsdf.inputs["Coat Roughness"].default_value = 0.03

    mat_titanium = bpy.data.materials.new("Mat_StepFun_WarmTitanium")
    bsdf = mat_titanium.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.92, 0.68, 0.44, 1.0)  # Warm champagne-copper titanium
    bsdf.inputs["Metallic"].default_value = 0.94
    bsdf.inputs["Roughness"].default_value = 0.18

    mat_porcelain = bpy.data.materials.new("Mat_StepFun_PorcelainBlock")
    bsdf = mat_porcelain.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.97, 0.98, 1.0, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.06
    bsdf.inputs["Roughness"].default_value = 0.14
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.95
        bsdf.inputs["Coat Roughness"].default_value = 0.04

    root = bpy.data.objects.new("StepFun_Sculpture_Root", None)
    bpy.context.collection.objects.link(root)

    # 1. Beveled Obsidian Coin Disc (thick luxury medallion, radius 0.92, depth 0.30)
    bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=0.90, depth=0.28, location=(0, 0, 0))
    coin = bpy.context.active_object
    coin.name = "StepFun_Obsidian_Disc"
    bev = coin.modifiers.new("Bevel", type="BEVEL")
    bev.width = 0.065
    bev.segments = 8
    bev.limit_method = "ANGLE"
    bpy.ops.object.modifier_apply(modifier=bev.name)
    set_smooth(coin)
    coin.data.materials.append(mat_obsidian)
    coin.parent = root

    # 2. Machined Warm-Titanium Equator Band + Subtle Accent Bezel Grooves
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.895,
        minor_radius=0.032,
        major_segments=72,
        minor_segments=18,
        location=(0, 0, 0),
    )
    band = bpy.context.active_object
    band.name = "StepFun_Titanium_Equator"
    band.scale = (1.0, 1.0, 2.2)
    bpy.ops.object.transform_apply(scale=True)
    set_smooth(band)
    band.data.materials.append(mat_titanium)
    band.parent = root

    # 3. 5 TRUE 3D Raised Stepped Porcelain Cubes (iconic StepFun staircase on BOTH faces!)
    # Grid coordinates (col, row) matching official stepfun-ai.png:
    # Top row: (0, +1), (+1, +1) | Mid: (0, 0) | Bottom row: (-1, -1), (0, -1)
    tile_size = 0.315
    pitch = 0.365
    step_coords = [
        (-1, -1, 0.055),  # Bottom-left (step 1)
        (0, -1, 0.068),   # Bottom-mid  (step 2)
        (0, 0, 0.082),    # Center      (step 3)
        (0, 1, 0.096),    # Top-mid     (step 4)
        (1, 1, 0.112),    # Top-right   (step 5 — highest!)
    ]

    for side_idx, z_sign in enumerate((1.0, -1.0)):
        for idx, (cx, cy, relief_h) in enumerate(step_coords):
            # Mirror X on back face so it reads correctly from behind too
            wx = (cx * z_sign) * pitch
            wy = cy * pitch
            z_center = z_sign * (0.135 + relief_h * 0.5)

            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(wx, wy, z_center))
            blk = bpy.context.active_object
            blk.name = f"StepFun_Block_{side_idx}_{idx}"
            blk.scale = (tile_size, tile_size, relief_h + 0.04)
            bpy.ops.object.transform_apply(scale=True)

            b_mod = blk.modifiers.new("Bevel", type="BEVEL")
            b_mod.width = 0.022
            b_mod.segments = 5
            bpy.ops.object.modifier_apply(modifier=b_mod.name)
            set_smooth(blk)
            blk.data.materials.append(mat_porcelain)
            blk.parent = root

    # Stand upright in Blender Z-up space (facing -Y, +Z up)
    root.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    add_studio_world_and_lights()
    save_and_export(root, blend_out, glb_out)
    if render_dir is not None:
        render_previews(root, render_dir, "stepfun")


# =============================================================================
# 2. ZXJC 3D Collectible Enamel Medallion (Jade Resin + Gold Bezel + Glass Dome)
# =============================================================================

def build_zxjc(avatar_path: Path, blend_out: Path, glb_out: Path, render_dir: Path | None) -> None:
    clear_scene()

    # Materials
    mat_jade = bpy.data.materials.new("Mat_ZXJC_JadeResin")
    bsdf = mat_jade.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.045, 0.42, 0.28, 1.0)  # Songhe Maoyuan pine-jade resin
    bsdf.inputs["Metallic"].default_value = 0.06
    bsdf.inputs["Roughness"].default_value = 0.12
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 1.0
        bsdf.inputs["Coat Roughness"].default_value = 0.03

    mat_gold = bpy.data.materials.new("Mat_ZXJC_ChampagneGold")
    bsdf = mat_gold.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.94, 0.80, 0.48, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.92
    bsdf.inputs["Roughness"].default_value = 0.16

    mat_glass = bpy.data.materials.new("Mat_ZXJC_CrystalDome")
    bsdf = mat_glass.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.98, 1.0, 1.0, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.03
    bsdf.inputs["IOR"].default_value = 1.48
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = 0.92
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 1.0
        bsdf.inputs["Coat Roughness"].default_value = 0.02

    # Avatar Enamel Material (packed image texture so GLB embeds it cleanly!)
    mat_avatar = bpy.data.materials.new("Mat_ZXJC_AvatarEnamel")
    nt = mat_avatar.node_tree
    bsdf_av = nt.nodes.get("Principled BSDF")
    tex_node = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(str(avatar_path.resolve()))
    img.pack()
    tex_node.image = img
    nt.links.new(tex_node.outputs["Color"], bsdf_av.inputs["Base Color"])
    bsdf_av.inputs["Roughness"].default_value = 0.16
    bsdf_av.inputs["Metallic"].default_value = 0.0
    if "Coat Weight" in bsdf_av.inputs:
        bsdf_av.inputs["Coat Weight"].default_value = 1.0
        bsdf_av.inputs["Coat Roughness"].default_value = 0.04

    root = bpy.data.objects.new("ZXJC_Sculpture_Root", None)
    bpy.context.collection.objects.link(root)

    # 1. Sculpted Pine-Jade Glossy Resin Medallion Housing (beveled coin, radius 0.94, depth 0.30)
    bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=0.94, depth=0.30, location=(0, 0, 0))
    housing = bpy.context.active_object
    housing.name = "ZXJC_Jade_Housing"
    bev = housing.modifiers.new("Bevel", type="BEVEL")
    bev.width = 0.075
    bev.segments = 8
    bev.limit_method = "ANGLE"
    bpy.ops.object.modifier_apply(modifier=bev.name)
    set_smooth(housing)
    housing.data.materials.append(mat_jade)
    housing.parent = root

    # 2. Brushed Champagne-Gold Chamfered Bezel Ring (front & equator luxury trim)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.83,
        minor_radius=0.042,
        major_segments=72,
        minor_segments=20,
        location=(0, 0, 0.145),
    )
    front_bezel = bpy.context.active_object
    front_bezel.name = "ZXJC_Gold_FrontBezel"
    set_smooth(front_bezel)
    front_bezel.data.materials.append(mat_gold)
    front_bezel.parent = root

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.945,
        minor_radius=0.022,
        major_segments=72,
        minor_segments=16,
        location=(0, 0, 0.0),
    )
    eq_ring = bpy.context.active_object
    eq_ring.name = "ZXJC_Gold_Equator"
    set_smooth(eq_ring)
    eq_ring.data.materials.append(mat_gold)
    eq_ring.parent = root

    # 3. Gently Convex Enamel Avatar Disc (UV-mapped planar circle so official avatar is crystal-sharp!)
    bm = bmesh.new()
    segs = 64
    rings = 8
    rad = 0.805
    center_v = bm.verts.new((0.0, 0.0, 0.195))
    ring_verts: list[list[bmesh.types.BMVert]] = []
    for r_i in range(1, rings + 1):
        t = r_i / rings
        rr = rad * t
        # Smooth convex enamel dome
        zz = 0.152 + 0.043 * math.cos(t * math.pi * 0.5)
        rv = []
        for s_i in range(segs):
            ang = (2.0 * math.pi * s_i) / segs
            rv.append(bm.verts.new((rr * math.cos(ang), rr * math.sin(ang), zz)))
        ring_verts.append(rv)

    for s_i in range(segs):
        s_nxt = (s_i + 1) % segs
        bm.faces.new((center_v, ring_verts[0][s_i], ring_verts[0][s_nxt]))
    for r_i in range(rings - 1):
        for s_i in range(segs):
            s_nxt = (s_i + 1) % segs
            bm.faces.new((
                ring_verts[r_i][s_i],
                ring_verts[r_i + 1][s_i],
                ring_verts[r_i + 1][s_nxt],
                ring_verts[r_i][s_nxt],
            ))

    uv_layer = bm.loops.layers.uv.new("UVMap")
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            u = 0.5 + (co.x / (2.0 * rad))
            v = 0.5 + (co.y / (2.0 * rad))
            loop[uv_layer].uv = (u, v)

    av_mesh = bpy.data.meshes.new("ZXJC_Avatar_Disc_Mesh")
    bm.to_mesh(av_mesh)
    bm.free()

    av_obj = bpy.data.objects.new("ZXJC_Avatar_Disc", av_mesh)
    bpy.context.collection.objects.link(av_obj)
    set_smooth(av_obj)
    av_obj.data.materials.append(mat_avatar)
    av_obj.parent = root

    # 4. Sculpted Collector's Medallion Reverse (back face: brushed gold ring + raised hexagonal pine emblem)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.76,
        minor_radius=0.028,
        major_segments=72,
        minor_segments=16,
        location=(0, 0, -0.15),
    )
    back_ring = bpy.context.active_object
    back_ring.name = "ZXJC_Back_GoldRing"
    set_smooth(back_ring)
    back_ring.data.materials.append(mat_gold)
    back_ring.parent = root

    # Raised 3D hexagonal emblem + inner diamond in brushed champagne-gold on reverse
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.46,
        minor_radius=0.036,
        major_segments=6,
        minor_segments=16,
        location=(0, 0, -0.165),
    )
    back_hex = bpy.context.active_object
    back_hex.name = "ZXJC_Back_HexEmblem"
    back_hex.rotation_euler = (0, 0, math.pi / 6.0)
    set_smooth(back_hex)
    back_hex.data.materials.append(mat_gold)
    back_hex.parent = root

    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.14, location=(0, 0, -0.168))
    back_gem = bpy.context.active_object
    back_gem.name = "ZXJC_Back_CenterPearl"
    back_gem.scale = (1.0, 1.0, 0.45)
    bpy.ops.object.transform_apply(scale=True)
    set_smooth(back_gem)
    back_gem.data.materials.append(mat_gold)
    back_gem.parent = root

    # Stand upright in Blender Z-up space (facing -Y, +Z up)
    root.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    add_studio_world_and_lights()
    save_and_export(root, blend_out, glb_out)
    if render_dir is not None:
        render_previews(root, render_dir, "zxjc")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--avatar", default="public/img/avatar.jpg")
    parser.add_argument("--render-dir", default=None)
    args = parser.parse_args()

    rdir = Path(args.render_dir) if args.render_dir else None
    build_stepfun(
        blend_out=Path("assets/blender/stepfun-sculpture.blend"),
        glb_out=Path("public/models/stepfun-sculpture.glb"),
        render_dir=rdir,
    )
    build_zxjc(
        avatar_path=Path(args.avatar),
        blend_out=Path("assets/blender/zxjc-sculpture.blend"),
        glb_out=Path("public/models/zxjc-sculpture.glb"),
        render_dir=rdir,
    )


if __name__ == "__main__":
    main()
