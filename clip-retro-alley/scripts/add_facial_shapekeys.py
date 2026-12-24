import bpy
import math
import os

MODELS_DIR = r"C:\Users\PC\Desktop\OutSources\Git\web-video-3D\clip-retro-alley\assets\models"

CONFIGS = [
    {
        "file": "ren-toi-uu-hoat-anh-v2.glb",
        "center": (0.0, -9.5, 158.0),
        "z_min": 153.5,
        "z_max": 159.6,
        "x_half": 4.2,
        "y_max": -5.5,
    },
    {
        "file": "yuki-ps2-retro.glb",
        "center": (-0.41, -7.7, 165.6),
        "z_min": 160.8,
        "z_max": 166.9,
        "x_half": 3.8,
        "y_max": -4.0,
    },
]


def smooth_falloff(dist_norm):
    if dist_norm >= 1.0:
        return 0.0
    return 0.5 * (1.0 + math.cos(math.pi * dist_norm))


def add_visemes_to_glb(cfg):
    path = os.path.join(MODELS_DIR, cfg["file"])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)

    mesh_obj = next((o for o in bpy.data.objects if o.type == "MESH"), None)
    if mesh_obj is None:
        raise RuntimeError(f"No mesh found in {cfg['file']}")

    mesh = mesh_obj.data

    # Ensure Basis shape key exists
    if mesh.shape_keys is None:
        mesh_obj.shape_key_add(name="Basis", from_mix=False)
    else:
        # Remove existing viseme_ keys if re-running idempotently
        for kb in list(mesh.shape_keys.key_blocks):
            if kb.name.startswith("viseme_"):
                mesh_obj.shape_key_remove(kb)

    basis = mesh.shape_keys.key_blocks["Basis"]
    cx, cy, cz = cfg["center"]
    z_min, z_max = cfg["z_min"], cfg["z_max"]
    x_half, y_max = cfg["x_half"], cfg["y_max"]

    # Precompute affected vertex weights
    # Split into lower lip/chin zone (z <= cz + 0.15) and upper lip zone (z > cz + 0.15)
    weights = []
    for i, v in enumerate(basis.data):
        co = v.co
        if not (z_min <= co.z <= z_max and abs(co.x - cx) <= x_half and co.y < y_max):
            continue

        dx = co.x - cx
        dz = co.z - cz
        # Elliptical distance around mouth center
        rx = x_half
        rz = max(abs(z_max - cz) if dz > 0 else abs(cz - z_min), 0.1)
        dist = math.sqrt((dx / rx) ** 2 + (dz / rz) ** 2)
        w = smooth_falloff(dist)
        if w > 1e-4:
            weights.append((i, co.copy(), dx, dz, w))

    print(f"[{cfg['file']}] Affected mouth/chin vertices: {len(weights)}")

    viseme_specs = {
        "viseme_A": {"lower_dz": 0.25, "upper_dz": -0.20, "x_scale": 0.0, "recess_dy": 0.10, "pucker_dy": 0.0},
        "viseme_B": {"lower_dz": -0.70, "upper_dz": 0.10, "x_scale": 0.08, "recess_dy": 0.20, "pucker_dy": 0.0},
        "viseme_C": {"lower_dz": -1.40, "upper_dz": 0.25, "x_scale": 0.03, "recess_dy": 0.35, "pucker_dy": 0.0},
        "viseme_D": {"lower_dz": -2.20, "upper_dz": 0.35, "x_scale": 0.02, "recess_dy": 0.55, "pucker_dy": 0.0},
        "viseme_E": {"lower_dz": -1.30, "upper_dz": 0.15, "x_scale": -0.14, "recess_dy": 0.0, "pucker_dy": -0.35},
        "viseme_F": {"lower_dz": -0.70, "upper_dz": 0.05, "x_scale": -0.22, "recess_dy": 0.0, "pucker_dy": -0.75},
    }

    for vname, spec in viseme_specs.items():
        kb = mesh_obj.shape_key_add(name=vname, from_mix=False)
        for idx, base_co, dx, dz, w in weights:
            new_x = base_co.x
            new_y = base_co.y
            new_z = base_co.z

            if dz <= 0.15:
                # Lower lip & chin
                new_z += spec["lower_dz"] * w
            else:
                # Upper lip (strictly clamped below nose)
                new_z += spec["upper_dz"] * w

            # Horizontal corner widening/narrowing
            new_x += dx * spec["x_scale"] * w

            # Depth (inward recess vs forward pucker), strongest near mouth center
            lip_band = max(0.0, 1.0 - abs(dz) / 2.2)
            new_y += (spec["recess_dy"] + spec["pucker_dy"]) * w * (0.4 + 0.6 * lip_band)

            # Hard safety clamp so nothing ever reaches nose/glasses zone
            if new_z > z_max:
                new_z = z_max

            kb.data[idx].co = (new_x, new_y, new_z)

    # Export GLB back in-place
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_morph=True,
        export_morph_normal=True,
        export_animations=True,
        export_skins=True,
        export_yup=True,
    )
    print(f"[{cfg['file']}] Exported with {len(viseme_specs)} viseme shape keys.")


if __name__ == "__main__":
    for c in CONFIGS:
        add_visemes_to_glb(c)
