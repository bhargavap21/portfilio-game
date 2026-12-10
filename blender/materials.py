"""Procedural materials shared by the asset scripts. All are baked to textures before export."""
import bpy

from common import node_mat


def _coord(nt, kind="Object"):
    return nt.nodes.new("ShaderNodeTexCoord").outputs[kind]


def _bump(nt, b, height, strength):
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    nt.links.new(height, bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])


def ramp(nt, fac, c0, c1, pos=(0.0, 1.0)):
    r = nt.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].color = (*c0, 1)
    r.color_ramp.elements[0].position = pos[0]
    r.color_ramp.elements[1].color = (*c1, 1)
    r.color_ramp.elements[1].position = pos[1]
    nt.links.new(fac, r.inputs["Fac"])
    return r.outputs["Color"]


def noise(nt, scale, detail=8, vec=None, w=None):
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    if vec is not None:
        nt.links.new(vec, n.inputs["Vector"])
    return n.outputs["Fac"]


def mapping(nt, vec, scale=(1, 1, 1), rot=(0, 0, 0)):
    m = nt.nodes.new("ShaderNodeMapping")
    m.inputs["Scale"].default_value = scale
    m.inputs["Rotation"].default_value = rot
    nt.links.new(vec, m.inputs["Vector"])
    return m.outputs["Vector"]


def wood_planks(name="wood_floor", c0=(0.32, 0.18, 0.09), c1=(0.52, 0.32, 0.16), plank=0.18):
    m, nt, b = node_mat(name)
    v = _coord(nt)
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Brick Width"].default_value = 1.6
    br.inputs["Row Height"].default_value = plank
    br.inputs["Mortar Size"].default_value = 0.004
    br.inputs["Color1"].default_value = (1, 1, 1, 1)
    br.inputs["Color2"].default_value = (0.75, 0.75, 0.75, 1)
    br.inputs["Mortar"].default_value = (0.1, 0.1, 0.1, 1)
    nt.links.new(v, br.inputs["Vector"])
    grain = noise(nt, 40, 6, mapping(nt, v, (0.6, 18, 1)))
    col = ramp(nt, grain, c0, c1)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    nt.links.new(col, mix.inputs["A"])
    nt.links.new(br.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    _bump(nt, b, br.outputs["Fac"], 0.3)
    b.inputs["Roughness"].default_value = 0.45
    return m


def plaster(name="plaster", c=(0.86, 0.82, 0.74)):
    m, nt, b = node_mat(name)
    f = noise(nt, 14, 10, _coord(nt))
    nt.links.new(ramp(nt, f, [x * 0.93 for x in c], c), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.9
    return m


def siding(name="siding", c=(0.55, 0.66, 0.72)):
    m, nt, b = node_mat(name)
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Z"
    wave.wave_profile = "SAW"
    wave.inputs["Scale"].default_value = 0.55
    wave.inputs["Distortion"].default_value = 0
    nt.links.new(_coord(nt), wave.inputs["Vector"])
    shade = ramp(nt, wave.outputs["Fac"], [x * 0.78 for x in c], c, (0.0, 0.25))
    nt.links.new(shade, b.inputs["Base Color"])
    _bump(nt, b, wave.outputs["Fac"], 0.5)
    b.inputs["Roughness"].default_value = 0.7
    return m


def roof_tiles(name="roof", c0=(0.25, 0.08, 0.06), c1=(0.42, 0.14, 0.09)):
    m, nt, b = node_mat(name)
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Brick Width"].default_value = 0.32
    br.inputs["Row Height"].default_value = 0.22
    br.inputs["Mortar Size"].default_value = 0.01
    br.inputs["Color1"].default_value = (*c0, 1)
    br.inputs["Color2"].default_value = (*c1, 1)
    br.inputs["Mortar"].default_value = (0.08, 0.04, 0.03, 1)
    # Object space, not UV: the atlas bake re-unwraps everything.
    nt.links.new(mapping(nt, _coord(nt), (1, 1.15, 1)), br.inputs["Vector"])
    nt.links.new(br.outputs["Color"], b.inputs["Base Color"])
    _bump(nt, b, br.outputs["Fac"], 0.8)
    b.inputs["Roughness"].default_value = 0.75
    return m


def fabric(name, c, scale=60):
    m, nt, b = node_mat(name)
    f = noise(nt, scale, 4, _coord(nt))
    nt.links.new(ramp(nt, f, [x * 0.8 for x in c], c), b.inputs["Base Color"])
    _bump(nt, b, f, 0.2)
    b.inputs["Roughness"].default_value = 0.95
    return m


def rug(name="rug"):
    m, nt, b = node_mat(name)
    v = _coord(nt)
    chk = nt.nodes.new("ShaderNodeTexChecker")
    chk.inputs["Scale"].default_value = 2.5
    chk.inputs["Color1"].default_value = (0.12, 0.25, 0.35, 1)
    chk.inputs["Color2"].default_value = (0.75, 0.62, 0.42, 1)
    nt.links.new(v, chk.inputs["Vector"])
    nt.links.new(chk.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 1.0
    return m


def flat(name, color, rough=0.6, metal=0.0):
    m, nt, b = node_mat(name)
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


def emissive(name, color, strength=2.0):
    m, nt, b = node_mat(name)
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Emission Color"].default_value = (*color, 1)
    b.inputs["Emission Strength"].default_value = strength
    return m


def glass(name="glass"):
    m, nt, b = node_mat(name)
    b.inputs["Base Color"].default_value = (0.7, 0.85, 0.95, 1)
    b.inputs["Roughness"].default_value = 0.05
    b.inputs["Alpha"].default_value = 0.25
    m.surface_render_method = "BLENDED"
    return m
