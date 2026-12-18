"""Materials and light that read as the real thing, not plastic (Inigo, 2026-12-18: "All the options look plastic").

What makes a render read as plastic is one flat colour, soft even highlights and no surface. So each material here
carries what the real one has: struck metal its grain, fine scratches, uneven polish and darkened recesses; vitreous
enamel a glass skin over a deeper colour, with the slight waver of fired glass; grosgrain ribbon its ribs and fibres
and a soft sheen; sealing wax its translucency and dimpled skin. They are lit by a real room (Blender's own
interior light probe) as well as softboxes, so polished faces reflect something.
"""
import math, os
import bpy

N = lambda m: m.node_tree.nodes  # noqa: E731
L = lambda m: m.node_tree.links  # noqa: E731


def _start(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    co = N(m).new('ShaderNodeTexCoord')
    return m, N(m)['Principled BSDF'], co


def _noise(m, co, scale, detail=4, stretch=None, rough=0.55):
    src = co.outputs['Object']
    if stretch:
        mp = N(m).new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L(m).new(src, mp.inputs['Vector']); src = mp.outputs['Vector']
    t = N(m).new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = detail; t.inputs['Roughness'].default_value = rough
    L(m).new(src, t.inputs['Vector'])
    return t.outputs['Fac']


def _range(m, value, lo, hi, a=0.0, b=1.0):
    r = N(m).new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = a; r.inputs['From Max'].default_value = b
    r.inputs['To Min'].default_value = lo; r.inputs['To Max'].default_value = hi; L(m).new(value, r.inputs['Value'])
    return r.outputs['Result']


def _bumps(m, layers, into):
    """Chained bumps: [(height, strength, distance)], the last one feeding `into`."""
    prev = None
    for h, s, d in layers:
        b = N(m).new('ShaderNodeBump'); b.inputs['Strength'].default_value = s; b.inputs['Distance'].default_value = d
        L(m).new(h, b.inputs['Height'])
        if prev: L(m).new(prev, b.inputs['Normal'])
        prev = b.outputs['Normal']
    L(m).new(prev, into)


def _mixcol(m, fac, a, b):
    x = N(m).new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs[6].default_value = (*a, 1); x.inputs[7].default_value = (*b, 1)
    L(m).new(fac, x.inputs['Factor'])
    return x.outputs[2]


def _ao(m, dist=0.08):
    a = N(m).new('ShaderNodeAmbientOcclusion'); a.inputs['Distance'].default_value = dist; a.samples = 8
    return a.outputs['AO']


def metal(name, color, rough=0.16, patina=0.55, brushed=0.25, turned=False):
    """Metal. `turned`: brushed in rings round the object's z axis, as a face turned on a lathe."""
    m, b, co = _start(name)
    b.inputs['Metallic'].default_value = 1; b.inputs['Anisotropic'].default_value = brushed
    if turned:
        t = N(m).new('ShaderNodeTangent'); t.direction_type = 'RADIAL'; t.axis = 'Z'; L(m).new(t.outputs['Tangent'], b.inputs['Tangent'])
    # Darker, duller metal in the recesses, as polishing never reaches them.
    b_col = _mixcol(m, _ao(m), tuple(c * (1 - patina) for c in color), color); L(m).new(b_col, b.inputs['Base Color'])
    # Uneven polish, and fine scratches running one way.
    polish = _range(m, _noise(m, co, 5, 3), rough * 0.7, rough * 1.6)
    scratch = _range(m, _noise(m, co, 90, 2, stretch=(1, 30, 1)), 0, 0.12, 0.55, 0.8)
    s = N(m).new('ShaderNodeMath'); s.operation = 'ADD'; L(m).new(polish, s.inputs[0]); L(m).new(scratch, s.inputs[1]); L(m).new(s.outputs[0], b.inputs['Roughness'])
    _bumps(m, [(_noise(m, co, 420, 3), 0.05, 0.002), (_noise(m, co, 160, 2, stretch=(1, 40, 1)), 0.08, 0.001)], b.inputs['Normal'])
    return m


def enamel(name, color):
    """Vitreous enamel: a fired glass skin over the colour, the colour deeper where it pools."""
    m, b, co = _start(name)
    deep = tuple(c * 0.86 for c in color)
    L(m).new(_mixcol(m, _range(m, _noise(m, co, 2.5, 2), 0, 1, 0.3, 0.7), deep, color), b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.3; b.inputs['Specular IOR Level'].default_value = 0.25
    b.inputs['Coat Weight'].default_value = 1.0; b.inputs['Coat Roughness'].default_value = 0.03; b.inputs['Coat IOR'].default_value = 1.52
    b.inputs['Coat Tint'].default_value = (*[0.9 + 0.1 * c for c in color], 1)
    _bumps(m, [(_noise(m, co, 3.2, 2), 0.06, 0.02)], b.inputs['Coat Normal'])
    _bumps(m, [(_noise(m, co, 60, 3), 0.02, 0.002)], b.inputs['Normal'])
    return m


def grosgrain(name, color, ribs='Y'):
    """Ribbon: its ribs (along `ribs`, or 'RADIAL' round a rosette), fibres, and a soft sheen."""
    m, b, co = _start(name)
    L(m).new(_mixcol(m, _noise(m, co, 14, 3), tuple(c * 0.9 for c in color), color), b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.55; b.inputs['Specular IOR Level'].default_value = 0.3
    b.inputs['Sheen Weight'].default_value = 0.45; b.inputs['Sheen Roughness'].default_value = 0.3; b.inputs['Sheen Tint'].default_value = (*[0.5 + 0.5 * c for c in color], 1)
    if ribs == 'RADIAL':
        g = N(m).new('ShaderNodeTexGradient'); g.gradient_type = 'RADIAL'; L(m).new(co.outputs['Object'], g.inputs['Vector'])
        k = N(m).new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 2 * math.pi * 300; L(m).new(g.outputs['Fac'], k.inputs[0])
        sn = N(m).new('ShaderNodeMath'); sn.operation = 'SINE'; L(m).new(k.outputs[0], sn.inputs[0]); rib = sn.outputs[0]
    else:
        w = N(m).new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = ribs; w.inputs['Scale'].default_value = 90
        L(m).new(co.outputs['Object'], w.inputs['Vector']); rib = w.outputs['Fac']
    _bumps(m, [(rib, 0.35, 0.004), (_noise(m, co, 700, 2), 0.12, 0.001)], b.inputs['Normal'])
    return m


def wax(name, color):
    m, b, co = _start(name)
    L(m).new(_mixcol(m, _noise(m, co, 9, 3), tuple(c * 0.7 for c in color), color), b.inputs['Base Color'])
    b.inputs['Subsurface Weight'].default_value = 0.65; b.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.3); b.inputs['Subsurface Scale'].default_value = 0.06
    L(m).new(_range(m, _noise(m, co, 12, 3), 0.18, 0.5), b.inputs['Roughness'])
    b.inputs['Coat Weight'].default_value = 0.25; b.inputs['Coat Roughness'].default_value = 0.12
    _bumps(m, [(_noise(m, co, 30, 4), 0.08, 0.006), (_noise(m, co, 300, 2), 0.05, 0.001)], b.inputs['Normal'])
    return m


ROOM = os.path.join(bpy.utils.system_resource('DATAFILES'), 'studiolights', 'world', 'interior.exr')


def room(strength=0.9, turn=0.0):
    """A real room round the badge, for its polished faces to reflect."""
    w = bpy.data.worlds.new('room'); bpy.context.scene.world = w; w.use_nodes = True; n = w.node_tree.nodes; l = w.node_tree.links
    env = n.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(ROOM)
    mp = n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, turn); co = n.new('ShaderNodeTexCoord')
    l.new(co.outputs['Generated'], mp.inputs['Vector']); l.new(mp.outputs['Vector'], env.inputs['Vector'])
    l.new(env.outputs['Color'], n['Background'].inputs['Color']); n['Background'].inputs['Strength'].default_value = strength
    # Seen straight on, the room isn't drawn: the picture stays transparent.
    bpy.context.scene.render.film_transparent = True
