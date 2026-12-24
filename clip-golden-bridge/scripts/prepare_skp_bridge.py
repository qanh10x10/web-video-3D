import bpy
import math
import os
from mathutils import Vector

SKP_PATH = r"C:\AI\ps2-lora\6133 Cau Vang Da Nang Sketchup Model Free Download\6133 Cau Vang Da Nang Sketchup Model Free Download.zip\6133 Cau Vang Da Nang Sketchup Model Free Download (1).skp"
OUT_GLB = r"C:\Users\PC\Desktop\OutSources\Git\web-video-3D\clip-golden-bridge\assets\models\cau-vang-skp.glb"


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="sketchup_importer")
    bpy.ops.import_scene.skp(filepath=SKP_PATH)

    # 1. Remove heavy foliage ('leaf1'), default SketchUp scale figures ('Laura', 'Lisanne'), and stray rectangular rock block ('WalBas03')
    to_delete = []
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        mat_names = [m.name.lower() for m in o.data.materials if m]
        if any("leaf1" in n or "laura" in n or "lisanne" in n or "walbas03" in n for n in mat_names):
            to_delete.append(o)

    for o in to_delete:
        bpy.data.objects.remove(o, do_unlink=True)

    # 2. Measure Wood Floor & Hand bounding boxes before transform
    wood_pts = []
    hand_pts = []
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        mat_names = [m.name.lower() for m in o.data.materials if m]
        is_wood = any("wood floor" in n for n in mat_names)
        is_hand = any("hand.dgn" in n for n in mat_names)
        for c in o.bound_box:
            wc = o.matrix_world @ Vector(c)
            if is_wood:
                wood_pts.append(wc)
            if is_hand:
                hand_pts.append(wc)

    w_min_x = min(p.x for p in wood_pts); w_max_x = max(p.x for p in wood_pts)
    w_min_y = min(p.y for p in wood_pts); w_max_y = max(p.y for p in wood_pts)
    w_max_z = max(p.z for p in wood_pts)
    cx = 0.5 * (w_min_x + w_max_x)
    cy = 0.5 * (w_min_y + w_max_y)
    print(f"Wood center=({cx:.2f}, {cy:.2f}), top_z={w_max_z:.2f}")

    # 3. Decimate very dense meshes (> 3000 polys) so WebGL renders fast without losing silhouette
    decimated_polys = 0
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        pcount = len(o.data.polygons)
        if pcount > 3000:
            dec = o.modifiers.new(name="OptDec", type="DECIMATE")
            dec.ratio = 0.25 if pcount > 20000 else 0.45
            bpy.context.view_layer.objects.active = o
            try:
                bpy.ops.object.modifier_apply(modifier="OptDec")
            except Exception:
                o.modifiers.remove(dec)
        decimated_polys += len(o.data.polygons)
    print(f"Remaining polys after cleanup & decimate: {decimated_polys}")

    # 4. Parent all root objects to a normalizer Empty, rotate -90 deg around Z (so Y length -> X left-to-right),
    # keep true 1:1 real-world meters (scale = 1.0, bridge ~142m wide), and place deck top at Z=14.0 (Three.js Y=14.0)
    norm = bpy.data.objects.new("CauVangRoot", None)
    bpy.context.collection.objects.link(norm)
    for o in list(bpy.data.objects):
        if o != norm and o.parent is None:
            o.parent = norm

    # Apply centering + rotation + scale cleanly
    scale = 1.0
    norm.location = (0.0, 0.0, 0.0)
    norm.rotation_euler = (0.0, 0.0, -math.pi / 2.0)
    norm.scale = (scale, scale, scale)
    bpy.context.view_layer.update()

    # Recompute Wood Floor center & top_z in world space after transform
    w_pts2 = []
    for o in bpy.data.objects:
        if o.type != "MESH":
            continue
        mat_names = [m.name.lower() for m in o.data.materials if m]
        if any("wood floor" in n for n in mat_names):
            for c in o.bound_box:
                w_pts2.append(o.matrix_world @ Vector(c))

    cx2 = 0.5 * (min(p.x for p in w_pts2) + max(p.x for p in w_pts2))
    cy2 = 0.5 * (min(p.y for p in w_pts2) + max(p.y for p in w_pts2))
    top_z2 = max(p.z for p in w_pts2)
    norm.location = (-cx2, -cy2, 14.0 - top_z2)
    bpy.context.view_layer.update()

    # Print final Three.js coordinates (X, Z, -Y) of Wood Floor and Hands
    for label, key in [("Wood", "wood floor"), ("Hands", "hand.dgn"), ("Piers", "color m00")]:
        pts = []
        for o in bpy.data.objects:
            if o.type != "MESH":
                continue
            if any(key in (m.name.lower() if m else "") for m in o.data.materials):
                for c in o.bound_box:
                    wc = o.matrix_world @ Vector(c)
                    pts.append(Vector((wc.x, wc.z, -wc.y)))  # Three.js Y-up
        if pts:
            mn = (round(min(p.x for p in pts), 2), round(min(p.y for p in pts), 2), round(min(p.z for p in pts), 2))
            mx = (round(max(p.x for p in pts), 2), round(max(p.y for p in pts), 2), round(max(p.z for p in pts), 2))
            print(f"Three.js {label:6s}: min={mn} max={mx}")

    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        export_yup=True,
        export_normals=True,
        export_texcoords=True,
        export_materials="EXPORT",
        export_apply=True,
    )
    print("Exported:", OUT_GLB)


if __name__ == "__main__":
    main()
