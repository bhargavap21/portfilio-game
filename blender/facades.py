"""Facade trim textures: a 4 x 4 bay wall section (12 m x 14 m) per style, modelled in 3D and baked
to albedo (with baked ambient occlusion), tangent normal, roughness and a lit-window emissive mask.
The game maps them onto building boxes at world scale, so every tower gets real window depth."""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from common import attach_bake_target, box, flat, new_image, node_mat, pixels, reset, save, set_pixels  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "textures", "facade")
RES = int(os.environ.get("RES", "1024"))
W, H = 12.0, 14.0
BAYS, FLOORS = 4, 4
BW, FH = W / BAYS, H / FLOORS


def wall_material(style):
    m, nt, b = node_mat(f"wall_{style}")
    N = nt.nodes
    L = nt.links
    coord = N.new("ShaderNodeTexCoord")
    if style == "brick":
        br = N.new("ShaderNodeTexBrick")
        br.inputs["Color1"].default_value = (0.42, 0.16, 0.10, 1)
        br.inputs["Color2"].default_value = (0.55, 0.24, 0.15, 1)
        br.inputs["Mortar"].default_value = (0.62, 0.58, 0.52, 1)
        br.inputs["Scale"].default_value = 0.9
        br.inputs["Mortar Size"].default_value = 0.012
        br.inputs["Brick Width"].default_value = 0.25
        br.inputs["Row Height"].default_value = 0.075
        L.new(coord.outputs["Object"], br.inputs["Vector"])
        L.new(br.outputs["Color"], b.inputs["Base Color"])
        bump = N.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.6
        inv = N.new("ShaderNodeMath")
        inv.operation = "SUBTRACT"
        inv.inputs[0].default_value = 1.0
        L.new(br.outputs["Fac"], inv.inputs[1])
        L.new(inv.outputs[0], bump.inputs["Height"])
        L.new(bump.outputs["Normal"], b.inputs["Normal"])
        b.inputs["Roughness"].default_value = 0.9
    else:
        base = {"concrete": (0.55, 0.55, 0.53), "stucco": (0.78, 0.66, 0.50), "glass": (0.18, 0.2, 0.23)}[style]
        noise = N.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 3.0 if style != "stucco" else 9.0
        noise.inputs["Detail"].default_value = 10
        L.new(coord.outputs["Object"], noise.inputs["Vector"])
        ramp = N.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (*[c * 0.85 for c in base], 1)
        ramp.color_ramp.elements[1].color = (*[min(1, c * 1.08) for c in base], 1)
        L.new(noise.outputs["Fac"], ramp.inputs["Fac"])
        L.new(ramp.outputs["Color"], b.inputs["Base Color"])
        bump = N.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.25 if style == "stucco" else 0.12
        L.new(noise.outputs["Fac"], bump.inputs["Height"])
        L.new(bump.outputs["Normal"], b.inputs["Normal"])
        b.inputs["Roughness"].default_value = 0.85 if style != "glass" else 0.35
        b.inputs["Metallic"].default_value = 0.6 if style == "glass" else 0
    return m


def build(style, rng):
    wall = wall_material(style)
    frame = flat("frame", (0.08, 0.08, 0.09) if style in ("glass", "concrete") else (0.85, 0.84, 0.8), rough=0.4, metal=0.5)
    sill = flat("sill", (0.7, 0.68, 0.63), rough=0.7)
    dark = flat("glass_dark", (0.05, 0.07, 0.1), rough=0.05, metal=0.2)
    blind = flat("glass_blind", (0.55, 0.52, 0.45), rough=0.6)
    lit = flat("glass_lit", (1.0, 0.8, 0.5), rough=0.3, emit=(1.0, 0.75, 0.45), emit_strength=3.0)
    parts = []
    lit_windows = []
    glass_style = style == "glass"
    ww, wh, sill_h = (BW - 0.25, FH - 0.5, 0.25) if glass_style else (1.6, 2.0, 0.8)
    for f in range(FLOORS):
        y0 = f * FH
        for i in range(BAYS):
            x0 = -W / 2 + i * BW
            cx = x0 + BW / 2
            wy = y0 + sill_h
            # Wall around the opening, as four pieces.
            parts.append(box("w", (BW, sill_h, 0.4), (cx, y0 + sill_h / 2, -0.2), wall))
            top = FH - sill_h - wh
            parts.append(box("w", (BW, top, 0.4), (cx, wy + wh + top / 2, -0.2), wall))
            side = (BW - ww) / 2
            parts.append(box("w", (side, wh, 0.4), (x0 + side / 2, wy + wh / 2, -0.2), wall))
            parts.append(box("w", (side, wh, 0.4), (x0 + BW - side / 2, wy + wh / 2, -0.2), wall))
            # Glass, recessed; some lit, some with blinds drawn.
            roll = rng.random()
            gm = lit if roll < 0.3 else (blind if roll < 0.45 else dark)
            g = box("g", (ww, wh, 0.02), (cx, wy + wh / 2, -0.28), gm)
            parts.append(g)
            if gm is lit:
                lit_windows.append(g)
            # Frame and a mullion.
            t = 0.07
            parts.append(box("f", (ww, t, 0.08), (cx, wy + t / 2, -0.24), frame))
            parts.append(box("f", (ww, t, 0.08), (cx, wy + wh - t / 2, -0.24), frame))
            parts.append(box("f", (t, wh, 0.08), (cx - ww / 2 + t / 2, wy + wh / 2, -0.24), frame))
            parts.append(box("f", (t, wh, 0.08), (cx + ww / 2 - t / 2, wy + wh / 2, -0.24), frame))
            parts.append(box("f", (t * 0.7, wh, 0.06), (cx, wy + wh / 2, -0.25), frame))
            if not glass_style:
                parts.append(box("s", (ww + 0.3, 0.08, 0.28), (cx, wy - 0.04, 0.02), sill))
        # Floor band.
        if style in ("concrete", "stucco"):
            parts.append(box("band", (W, 0.22, 0.12), (0, y0 + 0.11, 0.06), sill))
        if glass_style:
            parts.append(box("slab", (W, 0.18, 0.1), (0, y0 + 0.09, 0.02), frame))
    return parts


def bake(style, seed):
    s = reset()
    s.cycles.samples = 24
    rng = random.Random(seed)
    parts = build(style, rng)

    # Low: one plane on the wall face, UV 0..1 over the whole tile.
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, H / 2, 0))
    low = bpy.context.active_object
    low.scale = (W, H, 1)
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    low.data.materials.append(flat("bake_target", (0.5, 0.5, 0.5)))
    # A sky for the AO bake to see.
    s.world = bpy.data.worlds.new("w")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs["Color"].default_value = (1, 1, 1, 1)

    def run(kind, img, **kw):
        attach_bake_target(low, img)
        bpy.ops.object.select_all(action="DESELECT")
        for p in parts:
            p.select_set(True)
        low.select_set(True)
        bpy.context.view_layer.objects.active = low
        bpy.ops.object.bake(
            type=kind,
            use_selected_to_active=True,
            cage_extrusion=0.6,
            max_ray_distance=1.2,
            margin=4,
            **kw,
        )

    size = (RES, int(RES * H / W))
    albedo = new_image("albedo", size)
    run("DIFFUSE", albedo, pass_filter={"COLOR"})
    ao = new_image("ao", size, non_color=True)
    s.world.light_settings.distance = 1.5
    run("AO", ao)
    rough = new_image("rough", size, non_color=True)
    run("ROUGHNESS", rough)
    emit = new_image("emit", size)
    run("EMIT", emit)

    # Depth: the facade's real relief, baked as emission, becomes the normal map below.
    hm, hnt, hb = node_mat("height")
    N, L = hnt.nodes, hnt.links
    geo = N.new("ShaderNodeNewGeometry")
    sep = N.new("ShaderNodeSeparateXYZ")
    mp = N.new("ShaderNodeMapRange")
    mp.inputs["From Min"].default_value = -0.4
    mp.inputs["From Max"].default_value = 0.2
    em = N.new("ShaderNodeEmission")
    out = hnt.nodes["Material Output"]
    L.new(geo.outputs["Position"], sep.inputs[0])
    L.new(sep.outputs["Z"], mp.inputs["Value"])
    L.new(mp.outputs["Result"], em.inputs["Color"])
    L.new(em.outputs[0], out.inputs["Surface"])
    for p in parts:
        p.data.materials.clear()
        p.data.materials.append(hm)
    height = new_image("height", size, non_color=True)
    height.use_generated_float = True
    run("EMIT", height)

    # Ambient occlusion goes into the albedo: deep reveals around windows read as depth in daylight.
    a = pixels(albedo)
    o = pixels(ao)[..., :1]
    a[..., :3] *= 0.35 + 0.65 * o
    set_pixels(albedo, a)
    # Roughness map in three.js reads the green channel.
    r = pixels(rough)
    r[..., :3] = r[..., :1]
    set_pixels(rough, r)
    e = pixels(emit)
    e[..., :3] = np.clip(e[..., :3] / 3.0, 0, 1)
    set_pixels(emit, e)

    h = pixels(height)[..., 0] * 0.6  # metres of relief
    lum = a[..., :3].mean(-1)
    blur = (np.roll(lum, 2, 0) + np.roll(lum, -2, 0) + np.roll(lum, 2, 1) + np.roll(lum, -2, 1)) / 4
    h = h + (lum - blur) * 0.01  # mortar and surface grain
    px = W / size[0]
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px)
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    k = 0.35
    n = np.stack([-dx * k, -dy * k, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    normal = new_image("normal", size, non_color=True)
    nn = np.ones((size[1], size[0], 4), np.float32)
    nn[..., :3] = n * 0.5 + 0.5
    set_pixels(normal, nn)

    os.makedirs(OUT, exist_ok=True)
    save(albedo, f"{OUT}/{style}_albedo.jpg")
    save(normal, f"{OUT}/{style}_normal.jpg", quality=92)
    save(rough, f"{OUT}/{style}_rough.jpg", quality=80)
    save(emit, f"{OUT}/{style}_emit.jpg", quality=80)
    print("baked", style)


if __name__ == "__main__":
    styles = sys.argv[1:] or ["brick", "concrete", "stucco", "glass"]
    for i, st in enumerate(styles):
        bake(st, 11 + i)
