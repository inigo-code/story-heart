"""Two more directions for the badges (2026-12-18, Inigo: "Different design?"), laid into the real streak page.

D  Sudar medallions: Sudar, painted, in a struck frame of the step's metal on the family's enamel, doing the family's
   thing (proud and lit for days, waving for weeks, reading for books, listening for hours, hugging a quote), the
   number on a plaque below. The frame is rendered in two passes (the field under Sudar, the frame and plaque over
   him) and Sudar's painted layers go between them.
E  Gilded books: each badge a small leather-bound book in the family's colour, its symbol and number stamped in
   foil on the cover: copper, then silver, then gold foil, and gilded page edges for the rarest.

    <bpy python> tools/badges/concepts2.py <out folder> <size>
"""
import math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import badges as B  # noqa: E402
import real  # noqa: E402
from badges import A, C, R, S, U, Polygon, fit, number, srgb, st  # noqa: E402

FAMILY = {'days': '#FF6B2C', 'weeks': '#8FE3B5', 'books': '#2F5BEA', 'heard': '#CDB9FF', 'quotes': '#FFB8CB'}
TONE = {'days': 0.9, 'weeks': 0.45, 'books': 0.8, 'heard': 0.45, 'quotes': 0.5}
METAL = {'copper': (0.92, 0.40, 0.22), 'silver': (0.88, 0.89, 0.92), 'gold': (1.0, 0.58, 0.15)}
col = lambda fam, k=1.0: tuple(c * k * TONE[fam] for c in srgb(FAMILY[fam]))  # noqa: E731


def holdout(name='hold'):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear()
    h = n.new('ShaderNodeHoldout'); o = n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(h.outputs[0], o.inputs['Surface'])
    return m


# ---- D

def medallion(fam, n, t, part):
    """part 'field': only the enamel field; 'over': the frame and plaque, the field cut out of the picture."""
    e = bpy.data.objects.new('b', None); bpy.context.collection.objects.link(e)
    m = real.metal('m' + t, METAL[t], 0.16)
    field = C(0, 0.1, 0.72)
    # Sudar is the flame's own orange, so the days field is the night's, for his flame to glow against.
    ground = srgb('#2A2019') if fam == 'days' else col(fam, 0.85)
    st.raised(field, -0.05, 0.05, 0.005, real.enamel('e', ground) if part == 'field' else holdout(), e, sink=0)
    if part == 'over':
        ring = C(0, 0.1, 0.9).difference(C(0, 0.1, 0.72))
        st.raised(ring, -0.08, 0.2, 0.05, m, e, sink=0)
        st.raised(C(0, 0.1, 0.84).difference(C(0, 0.1, 0.81)), 0.12, 0.02, 0.008, m, e)
        plaque = R(0, -0.78, 1.18, 0.42, 0.18)
        st.raised(plaque, 0.0, 0.16, 0.05, m, e, sink=0)
        st.raised(R(0, -0.78, 1.0, 0.28, 0.11), 0.15, 0.025, 0.006, real.enamel('n', srgb('#1C1712')), e)
        st.raised(number(n, 0, -0.78, 0.2, 0.8), 0.175, 0.04, 0.008, m, e)
    return e


# ---- E

def book(fam, n, t):
    e = bpy.data.objects.new('b', None); bpy.context.collection.objects.link(e)
    leather = real.wax('leather', col(fam, 0.75))  # a dimpled, slightly translucent skin, then made leather below
    b = leather.node_tree.nodes['Principled BSDF']; b.inputs['Subsurface Weight'].default_value = 0.0; b.inputs['Coat Weight'].default_value = 0.15
    foil = real.metal('foil' + t, METAL[t], 0.18, patina=0.3)
    gilt = t == 'gold'
    paper = real.metal('gilt', METAL['gold'], 0.3) if gilt else st.plain('paper', srgb('#EFE3CB'), 0.7)
    W, H, D = 1.22, 1.74, 0.34
    st.raised(R(0.02, 0, W, H, 0.05), -D, 0.04, 0.015, leather, e, sink=0)            # back board
    st.raised(R(0.0, 0, W - 0.08, H - 0.08, 0.01), -D + 0.03, D - 0.05, 0.004, paper, e, sink=0)  # the pages
    st.raised(R(0.02, 0, W, H, 0.05), -0.035, 0.045, 0.015, leather, e, sink=0)       # front board
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=D / 2 + 0.01, depth=H, location=(-W / 2 + 0.04, 0, -D / 2), rotation=(math.pi / 2, 0, 0))
    sp = bpy.context.active_object; sp.data.materials.append(leather); sp.parent = e; bpy.ops.object.shade_smooth()
    # Foil on the cover: a ruled frame, the symbol, the number.
    st.raised(R(0.04, 0, W - 0.2, H - 0.2, 0.06).difference(R(0.04, 0, W - 0.26, H - 0.26, 0.04)), 0.01, 0.008, 0.003, foil, e)
    for g, lift in B.symbol(fam, 0.38, 0.34): st.raised(g, 0.01 + 0.004 * lift, 0.01, 0.004, foil, e)
    st.raised(number(n, 0.04, -0.2, 0.5, 0.86), 0.01, 0.012, 0.004, foil, e)
    for y in (-0.62, -0.5, 0.5, 0.62):  # gilt lines across the spine
        st.raised(R(-W / 2 + 0.0, y, 0.12, 0.02, 0.008), 0.0, 0.01, 0.004, foil, e)
    e.rotation_euler = (math.radians(-6), math.radians(28), math.radians(0))
    return e


def scene_light():
    B.lights(); real.room(0.28, 2.4); bpy.context.scene.view_settings.look = 'AgX - Punchy'


if __name__ == '__main__':
    out = sys.argv[1]; size = int(sys.argv[2]); os.makedirs(out, exist_ok=True)
    want = [('days', 3, 'copper'), ('days', 7, 'copper'), ('days', 14, 'silver'), ('days', 30, 'silver'), ('weeks', 4, 'silver'), ('books', 5, 'silver'), ('heard', 1, 'copper'), ('quotes', 1, 'copper'), ('books', 25, 'gold')]
    only = sys.argv[3] if len(sys.argv) > 3 else 'DE'
    for fam, n, t in want:
        for part in ('field', 'over') if 'D' in only else ():
            st.start(size, 128); medallion(fam, n, t, part); scene_light(); st.camera(0, 135, loc=(0, 0, 7.7))
            st.shoot(os.path.join(out, f'D-{fam}-{n}-{part}.png'))
        if 'E' not in only: continue
        st.start(size, 128); book(fam, n, t); scene_light(); st.camera(0, 135, loc=(0, 0, 7.7))
        st.shoot(os.path.join(out, f'E-{fam}-{n}.png')); print(fam, n, flush=True)
