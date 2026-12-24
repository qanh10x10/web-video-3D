import bpy
import bmesh
import math
import os
from mathutils import Vector, noise

OUT_PATH = r"C:\Users\PC\Desktop\OutSources\Git\web-video-3D\clip-golden-bridge\assets\models\giant-hands-ba-na.glb"

BRIDGE_R = 38.0
BRIDGE_CZ = -34.0
BRIDGE_Y = 14.0


def to_blender(tx, ty, tz):
    """Convert Three.js Y-up coords (x, y, z) to Blender Z-up coords (x, -z, y)."""
    return Vector((tx, -tz, ty))


def bridge_frame(theta):
    """
    Bridge arc centered at (0, 0, -34), radius 38.
    At theta = 0: pos = (0, 14, +4), front(+Z) = (0, 0, +1), tan(+X) = (+1, 0, 0).
    """
    x = BRIDGE_R * math.sin(theta)
    z = BRIDGE_CZ + BRIDGE_R * math.cos(theta)
    front = Vector((math.sin(theta), 0.0, math.cos(theta))).normalized()
    tan = Vector((math.cos(theta), 0.0, -math.sin(theta))).normalized()
    return Vector((x, BRIDGE_Y, z)), front, tan


def add_continuous_limb(bm, points, radii, segs=18, flat_y=0.86):
    rings = []
    for idx, (pt, rad) in enumerate(zip(points, radii)):
        if idx == 0:
            z_dir = (points[1] - points[0]).normalized()
        elif idx == len(points) - 1:
            z_dir = (points[-1] - points[-2]).normalized()
        else:
            z_dir = (points[idx + 1] - points[idx - 1]).normalized()

        up = Vector((0, 0, 1)) if abs(z_dir.z) < 0.92 else Vector((1, 0, 0))
        x_dir = z_dir.cross(up).normalized()
        y_dir = z_dir.cross(x_dir).normalized()

        ring = []
        for i in range(segs):
            ang = (i / segs) * 2.0 * math.pi
            px = math.cos(ang) * rad
            py = math.sin(ang) * rad * flat_y
            ring.append(bm.verts.new(pt + x_dir * px + y_dir * py))
        rings.append(ring)

    for s in range(len(rings) - 1):
        ra = rings[s]
        rb = rings[s + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((ra[i], ra[ni], rb[ni], rb[i]))

    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


def add_rock_mass(bm, center_b, sx, sy, sz, seed_offset=0.0):
    ret = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    for v in ret["verts"]:
        co = v.co.copy()
        n = noise.turbulence_vector(co * 1.3 + Vector((seed_offset, seed_offset * 0.7, 0)), 3, False)
        co.x = co.x * sx + n.x * sx * 0.14
        co.y = co.y * sy + n.y * sy * 0.14
        co.z = co.z * sz + n.z * sz * 0.12
        v.co = co + center_b


def build_single_hand(name, theta, side_sign):
    """
    side_sign: -1 for Left Hand (wrist leans outward left, thumb on inner/center-front side),
               +1 for Right Hand (wrist leans outward right, thumb on inner/center-front side).
    """
    bm = bmesh.new()
    pos3, front3, tan3 = bridge_frame(theta)

    # 1. Tilted massive wrist rising from rocky hillside boulders (y = 2.0 -> 11.2)
    wrist_pts_3 = [
        pos3 + Vector((0, -12.0, 0)) + front3 * 2.4 + tan3 * (2.6 * side_sign),
        pos3 + Vector((0, -7.2, 0)) + front3 * 1.5 + tan3 * (1.4 * side_sign),
        pos3 + Vector((0, -3.2, 0)) + front3 * 0.5 + tan3 * (0.2 * side_sign),
    ]
    add_continuous_limb(bm, [to_blender(*p) for p in wrist_pts_3], [3.6, 3.0, 2.7], segs=18, flat_y=0.72)

    # Rocky collar boulders around base of wrist
    for b_idx, (bx, bz, bs) in enumerate([(-2.2, 1.5, 2.2), (0.0, 2.6, 2.5), (2.2, 1.2, 2.1)]):
        b_pos = wrist_pts_3[0] + tan3 * bx + front3 * bz + Vector((0, 0.8, 0))
        add_rock_mass(bm, to_blender(*b_pos), bs * 1.1, bs * 0.95, bs * 0.75, seed_offset=theta * 10 + b_idx * 3.1)

    # 2. Broad Forward-Facing Sculpted Palm (y = 8.5 .. 14.5)
    # Palm heel & center sit slightly below/in front of bridge so bridge rests in the thumb-finger crook!
    palm_main = pos3 + Vector((0, -2.2, 0)) + front3 * 0.35
    add_rock_mass(bm, to_blender(*palm_main), 3.2, 1.6, 3.1, seed_offset=theta * 20.0 + 1.2)

    # Prominent Thenar Eminence (thumb muscle pad on inner-front side, matching reference photo!)
    thenar_pad = pos3 - tan3 * (1.45 * side_sign) + front3 * 1.55 + Vector((0, -2.4, 0))
    add_rock_mass(bm, to_blender(*thenar_pad), 1.9, 1.4, 2.6, seed_offset=theta * 15.0 + 4.4)

    # Hypothenar heel pad (outer-front side of palm)
    hypo_pad = pos3 + tan3 * (1.85 * side_sign) + front3 * 0.75 + Vector((0, -2.6, 0))
    add_rock_mass(bm, to_blender(*hypo_pad), 1.7, 1.2, 2.5, seed_offset=theta * 12.0 + 7.7)

    # 3. Four Tall Aligned Fingers BEHIND the Bridge (-Z mountain side, radial_offset = -2.65m, clears -2.1m back rail)
    # Ordered from center-ward (Index) to outward (Pinky)
    finger_specs = [
        (-1.85 * side_sign, -2.65, 11.4, 22.8, 0.84, -0.08 * side_sign),  # Index (tall, inner)
        (-0.55 * side_sign, -2.72, 11.2, 24.5, 0.90, 0.00),               # Middle (tallest)
        (0.75 * side_sign, -2.68, 11.3, 23.0, 0.84, 0.08 * side_sign),    # Ring
        (1.95 * side_sign, -2.58, 11.6, 20.4, 0.74, 0.18 * side_sign),    # Pinky
    ]

    for f_idx, (t_off, r_off, by, ty, rad, t_tilt) in enumerate(finger_specs):
        p_base = pos3 + tan3 * t_off + front3 * r_off + Vector((0, by - BRIDGE_Y, 0))
        h = ty - by
        pts_3 = [
            p_base,
            p_base + Vector((0, h * 0.25, 0)) - front3 * 0.15 + tan3 * (t_tilt * 0.3),
            p_base + Vector((0, h * 0.50, 0)) - front3 * 0.10 + tan3 * (t_tilt * 0.6),
            p_base + Vector((0, h * 0.75, 0)) + front3 * 0.08 + tan3 * (t_tilt * 0.85),
            p_base + Vector((0, h * 0.92, 0)) + front3 * 0.22 + tan3 * (t_tilt * 1.00),
            p_base + Vector((0, h * 1.00, 0)) + front3 * 0.28 + tan3 * (t_tilt * 1.05),
        ]
        rads = [rad * 1.15, rad * 1.02, rad * 1.02, rad * 0.94, rad * 0.76, rad * 0.42]
        add_continuous_limb(bm, [to_blender(*p) for p in pts_3], rads, segs=18, flat_y=0.84)

    # 4. Large Sculpted Thumb IN FRONT of the Bridge (+Z valley side, radial_offset = +2.55m, clears +2.1m front golden beam)
    thumb_pts_3 = [
        pos3 + tan3 * (-1.55 * side_sign) + front3 * 2.15 + Vector((0, 10.6 - BRIDGE_Y, 0)),
        pos3 + tan3 * (-1.85 * side_sign) + front3 * 2.55 + Vector((0, 13.0 - BRIDGE_Y, 0)),
        pos3 + tan3 * (-1.75 * side_sign) + front3 * 2.65 + Vector((0, 15.4 - BRIDGE_Y, 0)),
        pos3 + tan3 * (-1.45 * side_sign) + front3 * 2.48 + Vector((0, 17.4 - BRIDGE_Y, 0)),
        pos3 + tan3 * (-1.15 * side_sign) + front3 * 2.25 + Vector((0, 18.8 - BRIDGE_Y, 0)),
    ]
    thumb_rads = [1.22, 1.06, 0.98, 0.82, 0.46]
    add_continuous_limb(bm, [to_blender(*p) for p in thumb_pts_3], thumb_rads, segs=18, flat_y=0.85)

    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj

    # Fuse wrist + palm + thenar pad + fingers + thumb into ONE seamless sculpture
    rem = obj.modifiers.new(name="VoxelFuse", type="REMESH")
    rem.mode = "VOXEL"
    rem.voxel_size = 0.17
    rem.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier="VoxelFuse")

    for v in obj.data.vertices:
        n = noise.turbulence_vector(v.co * 0.40 + Vector((theta * 5.0, 2.1, 3.4)), 3, False)
        v.co += n * 0.05

    dec = obj.modifiers.new(name="SculptDecimate", type="DECIMATE")
    dec.ratio = 0.44
    bpy.ops.object.modifier_apply(modifier="SculptDecimate")

    for p in obj.data.polygons:
        p.use_smooth = True

    print(f"[{name}] tris={len(obj.data.polygons)}, verts={len(obj.data.vertices)}")
    return obj


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_single_hand("GiantHand_Left", -0.33, -1.0)
    build_single_hand("GiantHand_Right", 0.33, 1.0)

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format="GLB",
        export_yup=True,
        export_normals=True,
        export_texcoords=False,
    )
    print("Exported:", OUT_PATH)


if __name__ == "__main__":
    main()
