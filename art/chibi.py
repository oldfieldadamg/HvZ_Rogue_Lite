# Chibi models, built in code. blender -b --factory-startup -P art/chibi.py -- <what>
# Front of a character is -Y, up is +Z. Every part is made around its own joint, then moved into place.
import bpy, sys, os, math, random
from math import sin, cos, pi
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out')
rgb = lambda h: tuple(((int(h[i:i+2], 16) / 255) ** 2.2) for i in (1, 3, 5))
mixc = lambda a, b, k: tuple(a[i] + (b[i] - a[i]) * k for i in range(3))
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))

class Part:                                   # verts, faces, one colour per face, face-texture flag
    def __init__(s): s.v = []; s.f = []; s.c = []; s.tex = []; s.uv = {}
    def add(s, v, f, col, tex=False):
        n = len(s.v); s.v += [Vector(p) for p in v]
        for q in f: s.f.append([i + n for i in q]); ctr = sum((Vector(v[i]) for i in q), Vector()) / len(q); s.c.append(col(ctr) if callable(col) else col); s.tex.append(tex)
        return s
    def move(s, m): s.v = [m @ p for p in s.v]; return s

def arcs():                                    # distance round the chest from the middle of the front, by angle
    a, b, e, N = .275, .21, 2.9, 720; L = [0]; P = lambda t: (lambda x, y: (x * a * (abs(x) ** e + abs(y) ** e) ** (-1 / e), y * b * (abs(x) ** e + abs(y) ** e) ** (-1 / e)))(sin(t), cos(t))
    for i in range(N): p, q = P(pi * i / N), P(pi * (i + 1) / N); L.append(L[-1] + math.hypot(p[0] - q[0], p[1] - q[1]))
    return L
ARC = arcs(); HALF = ARC[-1]                   # HALF = from the middle of the front to the middle of the back
def arc(t): k = min(abs(t), pi * 1.3) / pi * 720; w = ARC[int(k)] if k < 720 else HALF + (k - 720) / 720 * HALF; return w if t >= 0 else -w
def wear(part, n0, sleeve=False, top=9, tile=0):       # faces from n0 on use the cloth texture (right two thirds of the sheet)
    for i in range(n0, len(part.f)):
        q = [part.v[k] for k in part.f[i]]; c = sum(q, Vector()) / len(q)
        if c.z > top: continue
        pc = math.atan2(c.x, -c.y); uv = []
        for p in q:
            d = math.atan2(p.x, -p.y) - pc; d = (d + pi) % (2 * pi) - pi; ph = pc + d
            uv.append((.5 + ph * .12 / 2, max(0, min(1, (p.z + .23) / .285)) * .25) if sleeve else (.5 + arc(ph) / 2, .25 + max(0, min(1, (p.z - .54) / .56)) * .75))
        part.uv[i] = [((1 + 2 * tile + 2 * max(.002, min(.998, u))) / 5, v) for u, v in uv]
def blob(a, b, c, e=2.4, n=6, bend=None):     # rounded box: a cube grid pushed onto a superellipsoid
    vs, fs, idx = [], [], {}
    def vert(p):
        k = tuple(round(x, 5) for x in p)
        if k not in idx:
            d = Vector([math.tan(x * pi / 4) for x in p]).normalized(); r = (abs(d.x) ** e + abs(d.y) ** e + abs(d.z) ** e) ** (-1 / e); q = Vector((d.x * r * a, d.y * r * b, d.z * r * c))
            if bend: q = Vector(bend(q))
            idx[k] = len(vs); vs.append(q)
        return idx[k]
    for ax in range(3):
        for sg in (-1, 1):
            def P(i, j):
                p = [0, 0, 0]; p[ax] = sg; p[(ax + 1) % 3] = -1 + 2 * i / n; p[(ax + 2) % 3] = -1 + 2 * j / n; return vert(p)
            for i in range(n):
                for j in range(n):
                    q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; fs.append(q if sg > 0 else q[::-1])
    return vs, fs

def tube(rings, seg=10, e=2.4, caps=True):    # rings: (x, y, z, rx, ry) from the top down
    vs, fs = [], []
    for (x, y, z, rx, ry) in rings:
        for i in range(seg):
            t = 2 * pi * (i + 0.5) / seg; cx, sy = cos(t), sin(t); r = (abs(cx) ** e + abs(sy) ** e) ** (-1 / e); vs.append((x + cx * r * rx, y + sy * r * ry, z))
    for k in range(len(rings) - 1):
        for i in range(seg): j = (i + 1) % seg; fs.append([k * seg + i, (k + 1) * seg + i, (k + 1) * seg + j, k * seg + j])
    if caps: fs.append(list(range(seg))); n = (len(rings) - 1) * seg; fs.append([n + i for i in range(seg)][::-1])
    return vs, fs

def strand(pts, w, flat=0.6, seg=8, steps=10, tip=0.25):   # a soft lock of hair through some points; w = half width
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; n = len(P) - 3; path = []
    for k in range(steps + 1):
        u = min(k / steps * n, n - 1e-6); i = int(u); t = u - i; a, b, c, d = P[i:i + 4]; path.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    vs, fs = [], []
    for k, q in enumerate(path):
        t = k / steps; d = (path[min(k + 1, steps)] - path[max(k - 1, 0)]).normalized(); side = d.cross(Vector((q.x, q.y, q.z * 0.6 + 1e-3))).normalized(); up = side.cross(d); g = w * (0.7 + 0.45 * sin(pi * min(1, t * 1.15))) * (1 - (1 - tip) * t ** 3)
        for i in range(seg): a = 2 * pi * i / seg; vs.append(q + side * cos(a) * g + up * sin(a) * g * flat)
    for k in range(steps):
        for i in range(seg): j = (i + 1) % seg; fs.append([k * seg + i, (k + 1) * seg + i, (k + 1) * seg + j, k * seg + j])
    m = steps * seg; fs.append(list(range(seg))); fs.append([m + i for i in range(seg)][::-1]); return vs, fs

# ---------------------------------------------------------------- the human base
H = dict(head=(0.60, 0.54, 0.53), headZ=1.56, shoulderZ=1.03, hipZ=0.50, hipX=0.135, armX=0.285)
def headShape(q):
    a, b, c = H['head']; k = q.z / c
    w = 1 - 0.13 * smooth(-0.35, -1.0, k) - 0.05 * smooth(0.2, 1, k) + 0.035 * math.exp(-((k + 0.3) / 0.28) ** 2)      # cheeks, then a small chin
    y = q.y * (1 - 0.16 * smooth(-0.35, -1, k)); y = y * 0.93 if y < 0 else y * 1.03                                 # flat face, round back
    return (q.x * w, y - 0.03 * smooth(-0.3, -0.9, k), q.z)
HEADM = Matrix.Translation((0, 0, 1.505)) @ Matrix.Scale(0.9, 4)          # everything on the head uses this
def human(L):
    skin, shirt, pants, shoe = rgb(L['skin']), rgb(L['shirt']), rgb(L['pants']), rgb(L['shoe']); trim = rgb(L.get('trim', '#f2efe6')); parts = {}
    hd = Part(); v, f = blob(*H['head'], e=2.7, n=6, bend=headShape); hd.add(v, f, rgb(L['mask']) if L.get('mask') else skin, True)
    parts['head'] = hd.move(HEADM)
    t = Part(); neck = [(0, 0.02, 1.12, 0.12, 0.11), (0, 0.02, 1.05, 0.125, 0.115)]; v, f = tube(neck, 8, 2, False); t.add(v, f, mixc(skin, (0, 0, 0), 0.12))
    rings = [(0, 0.02, 1.09, 0.15, 0.14), (0, 0.02, 1.055, 0.215, 0.165), (0, 0.015, 0.98, 0.268, 0.19), (0, 0, 0.82, 0.272, 0.205), (0, 0, 0.66, 0.285, 0.215), (0, 0, 0.575, 0.292, 0.222), (0, 0, 0.545, 0.25, 0.19)]
    v, f = tube(rings, 16 if L.get('stripes') else 8, 2.9); t.add(v, f, lambda c: trim if c.z > 1.066 else rgb(('#f4f4f4', '#1c1c22')[round(math.atan2(c.y, c.x) / pi * 8) % 2]) if L.get('stripes') else mixc(shirt, (0, 0, 0), 0.18) if c.z < 0.61 and not L.get('cloth') else rgb(L['vest']) if L.get('vest') and not (c.y < -.1 and abs(c.x) < .1) else shirt)
    if L.get('cloth'): wear(t, len(t.f) - len(f), top=1.066)
    v, f = tube([(0, 0, 0.60, 0.262, 0.198), (0, 0, 0.50, 0.268, 0.20), (0, 0, 0.43, 0.20, 0.15)], 8, 2.9); t.add(v, f, pants); parts['torso'] = t
    for s, n in ((-1, 'L'), (1, 'R')):
        a = Part(); v, f = tube([(0, 0, 0.055, 0.075, 0.08), (0, 0, 0.02, 0.112, 0.115), (0, 0, -0.10, 0.118, 0.12), (0, 0, -0.20, 0.128, 0.13), (0, 0, -0.225, 0.095, 0.097)], 6, 2.2); a.add(v, f, skin if L.get('bare') else rgb(L['sleeve']) if L.get('sleeve') else shirt)
        if L.get('cloth') and not L.get('sleeve') and not L.get('bare'): wear(a, len(a.f) - len(f), True)
        if L.get('jacket') and L.get('sleeve') == L['jacket'][0] and not L.get('team'): wear(a, len(a.f) - len(f), True, tile=1)
        w = 1.62 if L.get('jacket') else 1; v, f = tube([(0, 0, -0.18, 0.078 * w, 0.08 * w), (0, 0, -0.37, 0.072 * w, 0.072 * w)], 6, 2, False); a.add(v, f, rgb(L['long']) if L.get('long') else skin)
        if L.get('wrist'): v, f = tube([(0, 0, -.30, .07, .07), (0, 0, -.31, .092, .092), (0, 0, -.38, .092, .092), (0, 0, -.39, .07, .07)], 6, 2, False); a.add(v, f, rgb(L['wrist']))
        k = L.get('grip' + n, 1); v, f = blob(0.098 * k, 0.112 * k, 0.115 * k, 2.5, 2); a.add([p + Vector((0, 0, -0.455)) for p in v], f, rgb(L['glove']) if L.get('glove') else skin)
        if not L.get('zombie') and s < 0: bandana(a, [(0, 0, -0.03, 0.128, 0.131), (0, 0, -0.05, 0.158, 0.160), (0, 0, -0.25, 0.170, 0.172), (0, 0, -0.27, 0.140, 0.143)], (-0.17, 0.03, -0.16), 0.7, side=True)
        parts['arm' + n] = a.move(Matrix.Translation((s * H['armX'], 0.01, H['shoulderZ'])) @ (Euler((-L.get('reach' + n, L.get('reach', 0)), 0, 0)).to_matrix() @ Euler((0, -s * L.get('arm' + n, L.get('arm', 0.30)), 0)).to_matrix()).to_4x4())
        g = Part(); v, f = tube([(0, 0, 0.03, 0.128, 0.15), (0, 0, -0.15, 0.13, 0.145), (0, 0, -0.30, 0.138, 0.15), (0, 0, -0.345, 0.146, 0.158), (0, 0, -0.36, 0.10, 0.11)], 6, 2.5); g.add(v, f, lambda c: skin if L.get('shorts') and c.z < -.16 else mixc(pants, (1, 1, 1), 0.10) if -0.35 < c.z < -0.30 else pants)
        def sole(q): return (q.x * (1 + 0.10 * smooth(0, -0.2, q.y)), q.y, max(q.z, -0.085) * (1 + 0.12 * smooth(0.0, 0.18, q.y)))
        v, f = blob(0.142, 0.225, 0.125, 2.7, 3, sole); g.add([p + Vector((0, -0.055, -0.415)) for p in v], f, lambda c: trim if c.z < -0.45 else shoe)
        parts['leg' + n] = g.move(Matrix.Translation((s * H['hipX'], 0, H['hipZ'])) @ Euler((-L.get('leg' + n, 0), 0, 0)).to_matrix().to_4x4())
    return parts

# ---------------------------------------------------------------- special zombies, on the same head and hands
TANKHEAD = Matrix.Translation((0, -0.20, 1.40)) @ Matrix.Scale(0.82, 4) @ Matrix.Translation((0, 0, -1.505))      # small, low and pushed forward
def tank(L):                                   # huge shoulders, fists that nearly drag, no neck
    skin, vest, pants, shoe = rgb(L['skin']), rgb(L['shirt']), rgb(L['pants']), rgb(L['shoe']); dark = mixc(skin, (0, 0, 0), .16); P = {}
    hd = Part(); v, f = blob(*H['head'], e=2.7, n=6, bend=headShape); hd.add(v, f, skin, True)
    if not L.get('beard'): v, f = blob(.40, .20, .13, 2.6, 3); hd.add([p + Vector((0, -.395, -.40)) for p in v], f, dark)                  # the jaw
    for x in () if L.get('beard') else ((-.25,) if L.get('gut') else (-.27, .27)): v, f = tube([(x * 1.06, -.50, -.215, .012, .012), (x, -.51, -.26, .044, .04), (x, -.53, -.33, .05, .045)], 6, 2); hd.add(v, f, rgb('#f3ecd2'))
    P['head'] = hd.move(HEADM)
    t = Part()
    if L.get('gut'):                           # the BFZ: a belly his shirt does not cover
        v, f = tube([(0, .05, 1.24, .26, .20), (0, .04, 1.17, .45, .30), (0, -.02, 1.00, .565, .42), (0, -.08, .80, .605, .52), (0, -.09, .69, .60, .52), (0, -.06, .56, .52, .43), (0, 0, .48, .40, .31)], 14, 2.4); t.add(v, f, lambda c: skin if c.z < .74 else mixc(vest, (0, 0, 0), .2) if c.z < .80 else vest); v, f = blob(.03, .02, .03, 2, 1); t.add([p + Vector((0, -.605, .69)) for p in v], f, dark)
    else: v, f = tube([(0, .05, 1.24, .26, .20), (0, .04, 1.17, .46, .30), (0, .01, 1.00, .56, .38), (0, -.01, .80, .525, .39), (0, -.005, .69, .49, .37), (0, 0, .58, .455, .355), (0, 0, .50, .39, .30)], 12, 2.6)
    if not L.get('gut'): t.add(v, f, lambda c: vest if c.y < -.1 and abs(c.x) < .06 else rgb('#e9edd8') if .69 < c.z < .80 else ORANGE)      # orange safety vest, open at the front, one pale stripe
    v, f = tube([(0, 0, .56, .42, .325), (0, 0, .42, .41, .32), (0, 0, .33, .30, .22)], 10, 2.6); t.add(v, f, pants); P['torso'] = t
    for s, n in ((-1, 'L'), (1, 'R')):
        a = Part(); v, f = blob(.235, .235, .22, 2.3, 3); a.add([p + Vector((0, 0, .02)) for p in v], f, skin); v, f = tube([(0, 0, -.06, .19, .19), (0, 0, -.26, .165, .165), (0, 0, -.42, .195, .20), (0, 0, -.60, .165, .17)], 8, 2.2, False); a.add(v, f, skin)
        v, f = tube([(0, 0, -.555, .175, .18), (0, 0, -.57, .195, .20), (0, 0, -.625, .195, .20), (0, 0, -.64, .16, .165)], 8, 2.2, False); a.add(v, f, rgb(L['cuff']) if L.get('cuff') else vest); v, f = blob(.215, .225, .20, 2.8, 3); a.add([p + Vector((0, 0, -.79)) for p in v], f, dark)      # wraps and fists
        P['arm' + n] = a.move(Matrix.Translation((s * .60, .02, 1.08)) @ (Euler((-L.get('reach' + n, L.get('reach', 0)), 0, 0)).to_matrix() @ Euler((0, -s * L.get('arm', .20), 0)).to_matrix()).to_4x4())
        g = Part(); v, f = tube([(0, 0, .04, .19, .20), (0, 0, -.16, .19, .20), (0, 0, -.27, .20, .21)], 8, 2.5); g.add(v, f, pants); v, f = blob(.20, .28, .15, 2.7, 3, lambda q: (q.x, q.y, max(q.z, -.09))); g.add([p + Vector((0, -.06, -.33)) for p in v], f, shoe); P['leg' + n] = g.move(Matrix.Translation((s * .22, 0, .42)))
    return P
def staff(spin):                               # as long as the Boomer's reach in the game, a skull on top. Upright to march, level to spin
    q = Part(); bone, hole = rgb('#f1ead3'), rgb('#2a2320')
    v, f = tube([(0, 0, 2.32, .045, .045), (0, 0, 0, .045, .045)], 6, 2); q.add(v, f, rgb('#7a4b1a')); v, f = blob(.09, .09, .09, 2, 2); q.add(v, f, hole)
    v, f = tube([(0, 0, 2.30, .07, .07), (0, 0, 2.20, .09, .09), (0, 0, 2.12, .055, .055)], 6, 2); q.add(v, f, hole)
    def dome(p): k = 1 - .22 * smooth(-.02, -.22, p.z); return (p.x * k, p.y * (.94 if p.y < 0 else 1.05), p.z)
    v, f = blob(.27, .27, .25, 2.3, 4, dome); q.add([p + Vector((0, 0, 2.60)) for p in v], f, bone); v, f = blob(.155, .13, .10, 2.8, 2); q.add([p + Vector((0, -.115, 2.38)) for p in v], f, bone)
    for x in (-.105, .105): v, f = blob(.072, .05, .08, 2.2, 2); q.add([p + Vector((x, -.235, 2.58)) for p in v], f, hole)
    v, f = blob(.028, .03, .04, 2, 1); q.add([p + Vector((0, -.255, 2.475)) for p in v], f, hole)
    for x in (-.075, 0, .075): v, f = blob(.012, .02, .05, 3, 1); q.add([p + Vector((x, -.235, 2.365)) for p in v], f, hole)
    if spin: q.move(Euler((0, pi / 2, 0)).to_matrix().to_4x4()); return q.move(Matrix.Translation((-.72, -.47, .90)))
    return q.move(Matrix.Translation((.28, -.47, .30)) @ Euler((.06, 0, 0)).to_matrix().to_4x4())

def pipe(pts, rad, seg=8, steps=14):           # an even round tube through some points that lie roughly front to back
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; n = len(P) - 3; path = []; vs, fs = [], []
    for k in range(steps + 1):
        u = min(k / steps * n, n - 1e-6); i = int(u); t = u - i; a, b, c, d = P[i:i + 4]; path.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    for k, q in enumerate(path):
        d = (path[min(k + 1, steps)] - path[max(k - 1, 0)]).normalized(); up = d.cross(Vector((1, 0, 0))).normalized(); side = up.cross(d)
        for i in range(seg): a = 2 * pi * i / seg; vs.append(q + side * cos(a) * rad + up * sin(a) * rad)
    for k in range(steps):
        for i in range(seg): j = (i + 1) % seg; fs.append([k * seg + i, k * seg + j, (k + 1) * seg + j, (k + 1) * seg + i])
    m = steps * seg; fs.append(list(range(seg))[::-1]); fs.append([m + i for i in range(seg)]); return vs, fs, path
def noodle():                                  # a pool noodle, bent by its own weight, as long as its reach in the game
    q = Part(); v, f, path = pipe([(.31, -.22, .72), (.31, -.45, .90), (.33, -.86, 1.24), (.33, -1.34, 1.38), (.30, -1.76, 1.16), (.27, -1.94, .80)], .10); q.add(v, f, rgb('#ff4fa3'))
    e = path[-1]; d = (path[-1] - path[-2]).normalized(); v, f, _ = pipe([e - d * .02, e + d * .006], .045, 6, 1); q.add(v, f, rgb('#8a1f55')); return q      # the hole in the end
def dodgeball(at, rad=.26):
    q = Part(); v, f = blob(rad, rad, rad, 2, 5); q.add([p + Vector(at) for p in v], f, rgb('#e23b3b')); return q
def shield():                                  # a curved home-made shield: eyes just over the top, taped where it broke
    q = Part(); R = .84; at = lambda a, z, o=0: Vector((sin(a) * (R + o), .26 - cos(a) * (R + o), z)); steel, rim, tape = rgb('#9fb0c4'), rgb('#4d5a6b'), rgb('#e9e6da'); A, Z0, Z1 = .80, .14, 1.17
    def plate(a0, a1, z0, z1, o0, o1, col, n=8):
        vs = []; fs = []
        for i in range(n + 1): a = a0 + (a1 - a0) * i / n; vs += [at(a, z0, o0), at(a, z0, o1), at(a, z1, o1), at(a, z1, o0)]
        for i in range(n):
            for k in range(4): j = (k + 1) % 4; fs.append([i * 4 + k, i * 4 + 4 + k, i * 4 + 4 + j, i * 4 + j])
        q.add(vs, fs + [[0, 1, 2, 3], [n * 4 + k for k in (3, 2, 1, 0)]], col)
    for o, back in ((.05, 0), (0, 1)):         # front and back skin, kept clear of the rim so the baked shade stays clean
        vs = [at(-.70 + 1.4 * i / 8, z, o) for i in range(9) for z in (Z0 + .10, .66, Z1 - .10)]; fs = [[i * 3 + k, i * 3 + 3 + k, i * 3 + 4 + k, i * 3 + 1 + k] for i in range(8) for k in (0, 1)]; q.add(vs, [f[::-1] for f in fs] if back else fs, steel)
    plate(-A - .03, A + .03, Z1 - .11, Z1 + .04, -.02, .075, rim); plate(-A - .03, A + .03, Z0 - .04, Z0 + .11, -.02, .075, rim); plate(-A - .04, -A + .11, Z0, Z1, -.02, .075, rim, 1); plate(A - .11, A + .04, Z0, Z1, -.02, .075, rim, 1)
    for sg in (-1, 1):                         # two strips of tape in a cross
        vs = []; fs = []
        for i in range(7): t = -1 + i / 3; a = t * .36; z = .66 + sg * t * .27; o = .058 + .008 * (sg > 0); vs += [at(a - sg * .045, z + .05, o), at(a + sg * .045, z - .05, o)]
        for i in range(6): e = [i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]; fs.append(e)
        q.add(vs, fs, tape)
    v, f = tube([(-.36, -.47, .95, .035, .035), (-.36, -.47, .78, .035, .035)], 6, 2); q.add(v, f, rim); v, f = tube([(.36, -.47, .95, .035, .035), (.36, -.47, .78, .035, .035)], 6, 2); q.add(v, f, rim); return q
def hardhat():                                 # the bandana is tied round the hat, above the brim, so it shows from above
    h = Part(); yel = rgb('#f2c230'); C = .68; n0 = len(h.v); out = lambda z: (1 - (z / C) ** 2.5) ** .4
    v, f = blob(.655, .60, C, 2.5, 6, lambda p: (p.x, p.y, max(p.z, .22))); h.add(v, f, yel)
    v, f = tube([(0, 0, .285, .64, .59), (0, 0, .27, .70, .655), (0, 0, .24, .70, .655), (0, 0, .225, .60, .55)], 16, 2.4); h.add([(p[0], p[1] * (1.13 if p[1] < 0 else 1), p[2]) for p in v], f, mixc(yel, (0, 0, 0), .10))
    for x, w in ((0, .075), (-.25, .04), (.25, .04)): v, f = blob(w, .40 if x else .47, .30, 2.4, 3); h.add([p + Vector((x, 0, .405 if x else .425)) for p in v], f, mixc(yel, (1, 1, 1), .18))
    v, f = tube([(0, 0, z, .655 * out(z) * k, .60 * out(z) * k) for z, k in ((.485, 1.0), (.465, 1.10), (.325, 1.08), (.305, 1.0))], 18, 2.5, False); h.add(v, f, ORANGE); tails(h, (0, .64, .39), 1.15, False)
    h.v = [Vector((p.x, p.y, p.z - .16 * p.y)) for p in h.v]; return h.move(HEADM)
def sapkit():                                  # tool belt and a crowbar
    q = Part(); lea = rgb('#6a4426'); v, f = tube([(0, 0, .655, .30, .23), (0, 0, .64, .315, .245), (0, 0, .57, .315, .245), (0, 0, .555, .28, .21)], 10, 2.9); q.add(v, f, lea)
    for x, y in ((-.20, -.235), (.20, -.235), (.30, .06), (-.30, .06)): v, f = blob(.075, .06, .085, 3, 2); q.add([p + Vector((x, y, .56)) for p in v], f, mixc(lea, (0, 0, 0), .25))
    v, f = blob(.05, .03, .045, 3, 1); q.add([p + Vector((0, -.25, .605)) for p in v], f, rgb('#d9dde2'))
    v, f, _ = pipe([(.34, -.34, .30), (.34, -.45, .80), (.34, -.54, 1.08), (.34, -.62, 1.22), (.34, -.80, 1.24), (.34, -.90, 1.10)], .042, 6, 16); q.add(v, f, rgb('#4f6fa8')); return q

def bib():                                     # a race number on the Fast zombie's chest and back
    q = Part(); v, f = blob(.135, .02, .10, 5, 2); q.add([p + Vector((0, -.215, .83)) for p in v], f, rgb('#f4f1e6')); q.add([p + Vector((0, .215, .83)) for p in v], f, rgb('#f4f1e6'))
    for x in (-.045, .045):
        for y in (-.238, .238): v, f = blob(.016, .008, .055, 4, 1); q.add([p + Vector((x, y, .83)) for p in v], f, rgb('#2c3a1e'))
    return q
def horns():
    q = Part()
    for s in (-1, 1): a = onHead(F0 + s * .95, .74, -.05); v, f = strand([a, a + Vector((s * .15, -.03, .20)), a + Vector((s * .20, -.05, .40)), a + Vector((s * .10, -.09, .58))], .13, 1, 6, 7, .12); q.add(v, f, lambda c: mixc(rgb('#efdcb4'), rgb('#5a2a2a'), smooth(.74, .50, c.z)))
    return q.move(HEADM)
def devilTail():
    q = Part(); red = rgb('#a83a3a'); v, f, path = pipe([(0, .17, .52), (.05, .42, .40), (.10, .70, .48), (.10, .82, .78), (.10, .74, 1.02)], .038, 6, 12); q.add(v, f, red)
    e = path[-1]; v, f = tube([(0, 0, .22, .012, .012), (0, 0, .02, .115, .045), (0, 0, -.03, .02, .02)], 6, 2); q.add([Vector(p) + e for p in v], f, mixc(red, (0, 0, 0), .25)); return q
def beard(col, k=1, chin=True):
    q = Part(); c = mixc(rgb(col), (1, 1, 1), .045)
    for d, th, l, w in ((-64, 1.84, .10, .12), (-40, 2.06, .17, .15), (-14, 2.20, .27, .16), (14, 2.20, .23, .16), (40, 2.06, .17, .15), (64, 1.84, .10, .12)) if chin else ():
        a = onHead(F0 + math.radians(d), th, .0); b = onHead(F0 + math.radians(d * .9), th + .28, .10); v, f = strand([a, b, b + Vector((-b.x * .22, -.03, -l * k))], w, .7, 6, 6, .2); q.add(v, f, c)
    for s in (-1, 1): a = onHead(F0 + s * .04, 1.94, .03); v, f = strand([a, onHead(F0 + s * .30, 2.0, .06), onHead(F0 + s * .56, 1.90, .10)], .055, .7, 6, 5, .15); q.add(v, f, mixc(c, (1, 1, 1), .05))      # moustache
    return q.move(HEADM)
def pirate():                                  # sash and buckle
    q = Part(); v, f = tube([(0, 0, .67, .295, .225), (0, 0, .65, .315, .245), (0, 0, .55, .315, .245), (0, 0, .53, .28, .21)], 10, 2.9); q.add(v, f, rgb('#a3243b')); v, f = strand([(-.26, -.16, .60), (-.34, -.20, .42), (-.33, -.20, .22)], .06, .4, 6, 4, .8); q.add(v, f, rgb('#8a1c30'))
    v, f = blob(.075, .03, .065, 4, 2); q.add([p + Vector((0, -.25, .60)) for p in v], f, rgb('#e9c24a'))
    return q

def bigNoodles():                              # two full-length noodles, held high
    q = Part()
    for s, c in ((-1, '#ff5fb8'), (1, '#3bd1ff')): v, f, _ = pipe([(s * .76, -.46, .36), (s * .77, -.66, .68), (s * .84, -.80, 1.18), (s * 1.00, -.94, 1.68), (s * 1.26, -1.08, 2.02), (s * 1.58, -1.22, 2.10), (s * 1.88, -1.34, 1.90)], .092, 8, 18); q.add(v, f, rgb(c))
    return q
def cap(col, front=False, band=True, peak=None):                                  # ball cap, worn backwards so the face shows from above, the bandana tied round it
    h = Part(); c = rgb(col); a, b, C = .64, .585, .64; out = lambda z: (1 - (z / C) ** 2.5) ** .4
    v, f = blob(a, b, C, 2.5, 6, lambda p: (p.x, p.y, max(p.z, .20))); h.add(v, f, c); v, f = blob(.44, .34, .05, 2.6, 4, lambda p: (p.x, p.y, p.z - .5 * p.x * p.x)); h.add([p + Vector((0, -.56 if front else .66, .25)) for p in v], f, rgb(peak) if peak else mixc(c, (0, 0, 0), .25)); v, f = blob(.06, .06, .04, 2, 2); h.add([p + Vector((0, 0, C)) for p in v], f, mixc(c, (0, 0, 0), .25))
    if band: v, f = tube([(0, 0, z, a * out(z) * k, b * out(z) * k) for z, k in ((.475, 1.0), (.455, 1.09), (.325, 1.07), (.305, 1.0))], 18, 2.5, False); h.add(v, f, ORANGE); tails(h, (-.66, .06, .38), 1.15, True)
    h.v = [Vector((p.x, p.y, p.z - .12 * p.y)) for p in h.v]; return h.move(HEADM)
def whistle():
    q = Part(); y = rgb('#ffd166'); v, f = blob(.075, .085, .07, 2.2, 2); q.add([p + Vector((0, -.60, -.33)) for p in v], f, y); v, f = blob(.04, .07, .035, 4, 1); q.add([p + Vector((0, -.52, -.30)) for p in v], f, mixc(y, (0, 0, 0), .15)); return q.move(HEADM)
def rum(at=(0, 0, 0), k=1):                    # Jack's bottle: a squat dark bottle, a cork and a cross on the label
    q = Part(); glass, lab = rgb('#5a2f16'), rgb('#efe2bf'); R = [(0, .20), (.03, .27), (.12, .285), (.16, .29), (.40, .29), (.44, .285), (.54, .25), (.62, .13), (.68, .085), (.80, .08), (.81, .105), (.86, .105), (.87, .075)]
    v, f = tube([(0, 0, z, x, x) for z, x in R[::-1]], 12, 2); q.add(v, f, lambda c: lab if .17 < c.z < .39 else mixc(glass, (1, 1, 1), .06) if c.z > .6 else glass); v, f = tube([(0, 0, .97, .062, .062), (0, 0, .86, .055, .055)], 8, 2); q.add(v, f, rgb('#c99b62'))
    for g in (-1, 1): q.add([(-.10, -.297, .28 - g * .085), (-.06, -.299, .28 - g * .085), (.10, -.297, .28 + g * .085), (.06, -.299, .28 + g * .085)], [[0, 1, 2, 3] if g > 0 else [3, 2, 1, 0]], rgb('#a3243b'))
    return q.move(Matrix.Translation(at) @ Matrix.Scale(k, 4))

def santaHat(band=True):                                # fur at the brow, the bandana just above it, the tip flopped to one side
    h = Part(); red, fur = rgb('#c8102e'), rgb('#f6f3ec')
    v, f = tube([(.60, .22, .60, .07, .07), (.52, .20, .78, .13, .13), (.36, .16, .90, .21, .20), (.18, .10, .84, .33, .31), (.06, .04, .68, .47, .44), (0, 0, .50, .575, .53), (0, 0, .30, .63, .58)], 14, 2.3); h.add(v, f, red)
    v, f = tube([(0, 0, .345, .60, .55), (0, 0, .33, .695, .645), (0, 0, .20, .705, .655), (0, 0, .18, .60, .55)], 16, 2.4); h.add(v, f, fur); v, f = blob(.12, .12, .12, 2, 3); h.add([p + Vector((.62, .23, .50)) for p in v], f, fur)
    if band: v, f = tube([(0, 0, .50, .56, .52), (0, 0, .485, .625, .58), (0, 0, .365, .665, .615), (0, 0, .35, .60, .55)], 18, 2.4, False); h.add(v, f, ORANGE); tails(h, (0, .63, .42), 1.15, False)
    h.v = [Vector((p.x, p.y, p.z - .14 * p.y)) for p in h.v]; return h.move(HEADM)
def santaSuit(big=False):                      # belt, buckle, fur edge; Zanta also gets a round belly
    q = Part(); fur, blk, gold = rgb('#f6f3ec'), rgb('#1c1a1f'), rgb('#e9c24a')
    if big: v, f = tube([(0, -.03, .60, .50, .42), (0, -.03, .585, .55, .465), (0, -.02, .49, .52, .435), (0, 0, .475, .40, .33)], 14, 2.4); q.add(v, f, blk); v, f = blob(.10, .04, .075, 4, 2); q.add([p + Vector((0, -.49, .535)) for p in v], f, gold); return q
    v, f = blob(.355, .30, .30, 2.3, 5); q.add([p + Vector((0, -.05, .76)) for p in v], f, rgb('#c8102e')); v, f = tube([(0, -.04, .735, .33, .28), (0, -.04, .72, .378, .325), (0, -.04, .635, .372, .318), (0, -.03, .62, .30, .26)], 14, 2.3); q.add(v, f, blk); v, f = blob(.075, .03, .065, 4, 2); q.add([p + Vector((0, -.37, .68)) for p in v], f, gold)
    v, f = tube([(0, -.01, .54, .30, .25), (0, -.01, .525, .345, .285), (0, -.01, .44, .35, .29), (0, 0, .425, .28, .22)], 14, 2.4); q.add(v, f, fur); v, f = blob(.05, .045, .15, 3, 2); q.add([p + Vector((0, -.315, .88)) for p in v], f, fur); return q
def bell():
    q = Part(); g = rgb('#f0c23c'); v, f = tube([(0, 0, .02, .05, .05), (0, 0, -.04, .10, .10), (0, 0, -.18, .15, .15), (0, 0, -.27, .22, .22), (0, 0, -.31, .22, .22)], 10, 2); q.add(v, f, g); v, f = tube([(0, 0, .30, .045, .045), (0, 0, 0, .04, .04)], 6, 2); q.add(v, f, rgb('#5a3420')); v, f = blob(.06, .06, .06, 2, 2); q.add([p + Vector((0, 0, -.33)) for p in v], f, rgb('#8a6a20')); return q
def deanKit():                                 # gown, gold stole, a paper with a red F
    q = Part(); gown, gold = rgb('#2a2348'), rgb('#ffd166'); R = [(1.06, .20, .155), (.98, .275, .20), (.80, .295, .225), (.55, .335, .265), (.30, .385, .315), (.13, .42, .35), (.11, .36, .29)]
    v, f = tube([(0, 0, z, a, b) for z, a, b in R], 14, 2.5); q.add(v, f, lambda c: mixc(gown, (0, 0, 0), .25) if c.z < .14 else gown)
    for s in (-1, 1):
        vs = []; fs = []
        for i, (z, a, b) in enumerate(R[1:5]):
            for x in (.075, .165): e = (1 - (x / a) ** 2.5) ** .4; vs.append((s * (x + (1 - z) * .03), -b * e - .018, z))
        for i in range(3): e = [i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1]; fs.append(e if s > 0 else e[::-1])
        q.add(vs, fs, gold)
    P = Part(); v, f = blob(.17, .012, .21, 8, 2); P.add(v, f, rgb('#f7f4ea'))
    for x, z, w, h in ((-.045, 0, .018, .11), (.01, .092, .07, .018), (0, .01, .055, .018)): v, f = blob(w, .006, h, 6, 1); P.add([p + Vector((x, -.016, z)) for p in v], f, rgb('#d02236'))
    P.move(Matrix.Translation((-.36, -.50, 1.0)) @ Euler((-.25, 0, -.12)).to_matrix().to_4x4()); q.v, n = q.v + P.v, len(q.v); q.f += [[i + n for i in t] for t in P.f]; q.c += P.c; q.tex += P.tex; return q
def gradCap():                                 # tipped back, so the headband shows under it
    h = Part(); c = rgb('#1b1b26'); v, f = blob(.655, .60, .62, 2.5, 6, lambda p: (p.x, p.y, max(p.z, .31 - .16 * p.y))); h.add(v, f, c); v, f = blob(.62, .62, .035, 14, 3); h.add([p + Vector((0, 0, .635)) for p in v], f, mixc(c, (1, 1, 1), .05)); v, f = blob(.05, .05, .03, 2, 2); h.add([p + Vector((0, 0, .68)) for p in v], f, rgb('#ffd166'))
    v, f = strand([(0, 0, .69), (.35, -.12, .70), (.62, -.22, .66), (.66, -.23, .36)], .028, 1, 5, 7, .9); h.add(v, f, rgb('#ffd166')); v, f = tube([(.66, -.23, .38, .03, .03), (.66, -.23, .20, .055, .055)], 6, 2); h.add(v, f, rgb('#ffd166'))
    return h.move(HEADM @ Euler((-.09, 0, 0)).to_matrix().to_4x4())
def icing():                                   # buttons and a wavy line of sugar on the cookie
    q = Part()
    for z, c in ((.95, '#ff3b3b'), (.81, '#ffffff'), (.67, '#3ddc84')): v, f = blob(.05, .035, .05, 2, 2); q.add([p + Vector((0, -.225, z)) for p in v], f, rgb(c))
    H2 = Part(); pts = [onHead(F0 + math.radians(d), .52 + .13 * (k % 2), .02) for k, d in enumerate(range(-80, 81, 20))]
    for a, b in zip(pts, pts[1:]): v, f = strand([a, (a + b) / 2 * 1.02, b], .035, .8, 5, 3, .8); H2.add(v, f, rgb('#ffffff'))
    return q, H2.move(HEADM)
def krampKit():                                # ram horns and tongue on the head; chains and a sack on the body
    a = Part(); b = Part()
    for s in (-1, 1): v, f = strand([(s * .36, -.04, .40), (s * .60, .10, .66), (s * .74, .38, .60), (s * .78, .50, .28), (s * .80, .30, .06), (s * .86, .08, .16)], .15, 1, 7, 12, .12); a.add(v, f, rgb('#d9c79a'))
    v, f = strand([(0, -.47, -.33), (.02, -.60, -.42), (.05, -.62, -.62), (.03, -.56, -.80)], .075, .4, 6, 6, .35); a.add(v, f, rgb('#e2405c'))
    sk = rgb('#8a6540'); v, f = blob(.37, .33, .40, 2.2, 5, lambda p: (p.x * (1 - .35 * smooth(.1, .4, p.z)), p.y * (1 - .35 * smooth(.1, .4, p.z)), p.z)); b.add([p + Vector((0, .50, .74)) for p in v], f, sk); v, f = tube([(0, .40, 1.26, .16, .15), (0, .42, 1.15, .07, .07), (0, .46, 1.06, .16, .15)], 8, 2); b.add(v, f, lambda c: rgb('#3a2414') if 1.10 < c.z < 1.18 else sk)
    v, f = blob(.10, .01, .10, 4, 1); b.add([p + Vector((.06, .825, .72)) for p in v], f, rgb('#5a7a4a'))
    for k in range(9): t = -1.35 + k * .3375; v, f = blob(.045, .03, .036, 3, 1); b.add([p + Vector((sin(t) * .27, -.20 * cos(t) - .04, .98 - .14 * cos(t))) for p in v], f, rgb('#9aa3ad'))
    return a.move(HEADM), b
def golfcart():                                # no roof, so driver, bandana and passenger show from above; lights on a hoop
    q = Part(); u = .0463
    def box(x, y, z, sx, sy, sz, c, e=9, n=3): v, f = blob(sz * u / 2, sx * u / 2, sy * u / 2, e, n); q.add([p + Vector((z * u, -x * u, y * u)) for p in v], f, rgb(c))
    box(0, 11, 0, 80, 6, 40, '#3a3d46'); box(-27, 17, 0, 30, 6, 38, '#8f8b7e'); box(-41.5, 22, 0, 2.5, 13, 40, '#d9d5c8')
    for s in (-1, 1): box(-27, 22, s * 19, 30, 13, 2.5, '#d9d5c8'); box(1, 14, s * 20, 52, 6, 2.4, '#1d5fae'); box(1, 9.5, s * 20.2, 52, 2, 2.4, '#ffd166'); box(40, 24, s * 13, 2.5, 6, 7, '#fff0c0', 3)
    box(31, 21, 0, 20, 20, 39, '#f2f3f0', 5, 4); box(31, 31.6, 0, 15, 2, 35, '#1d5fae', 6); box(41.6, 15, 0, 1.6, 4, 24, '#2a2d34'); box(-3, 20, 0, 16, 9, 34, '#5a4a3c', 5); box(-11, 30, 0, 5, 20, 34, '#5a4a3c', 5)
    for s in (-1, 1): v, f = tube([(s * .80, .98, 3.36, .045, .045), (s * .80, .80, .9, .05, .05)], 6, 2); q.add(v, f, rgb('#4a525e'))
    v, f = blob(.86, .06, .06, 8, 3); q.add([p + Vector((0, .98, 3.36)) for p in v], f, rgb('#4a525e')); v, f = blob(.22, .12, .12, 4, 2); q.add([p + Vector((-.27, .98, 3.52)) for p in v], f, rgb('#ff3030')); q.add([p + Vector((.27, .98, 3.52)) for p in v], f, rgb('#3080ff'))
    w = Part(); v, f = tube([(0, 0, .03, .22, .22), (0, 0, .02, .27, .27), (0, 0, -.02, .27, .27), (0, 0, -.03, .22, .22)], 12, 2); w.add(v, f, rgb('#22242a')); v, f = tube([(0, 0, 0, .04, .04), (0, 0, -.75, .05, .05)], 6, 2); w.add(v, f, rgb('#22242a')); w.move(Matrix.Translation((0, -.52, 1.74)) @ Euler((.75, 0, 0)).to_matrix().to_4x4()); n = len(q.v); q.v += w.v; q.f += [[i + n for i in t] for t in w.f]; q.c += w.c; q.tex += w.tex
    for x in (-25, 27):
        for s in (-1, 1): v, f = blob(.17, .41, .41, 2.6, 4); q.add([p + Vector((s * .90, -x * u, .41)) for p in v], f, rgb('#1c1c22')); v, f = blob(.05, .20, .20, 2.4, 2); q.add([p + Vector((s * 1.05, -x * u, .41)) for p in v], f, rgb('#c9d0d8'))
    return q
def badge():
    q = Part(); v, f = blob(.05, .02, .06, 2.4, 2); q.add([p + Vector((.13, -.215, .93)) for p in v], f, rgb('#ffd166')); v, f = blob(.035, .02, .15, 3, 2); q.add([p + Vector((0, -.215, .88)) for p in v], f, rgb('#1b2436')); return q

# ---------------------------------------------------------------- the seven players. Orange never goes on a human head: that means zombie
def under(col):                                # short hair for below a hat
    h = Part(); c = rgb(col); v, f = blob(.625, .57, .55, 2.6, 6); h.add([(p.x, p.y + .05, min(.24 - .16 * p.y, max(p.z, -.26 + .50 * smooth(.0, -.30, p.y)))) for p in v], f, mixc(c, (0, 0, 0), .06)); return h.move(HEADM)
def backpack(col):
    q = Part(); c = rgb(col); d = mixc(c, (0, 0, 0), .3); v, f = blob(.23, .13, .26, 3, 4); q.add([p + Vector((0, .30, .82)) for p in v], f, c); v, f = blob(.16, .05, .11, 3.5, 2); q.add([p + Vector((0, .42, .73)) for p in v], f, d); v, f = blob(.24, .14, .06, 3, 3); q.add([p + Vector((0, .30, 1.02)) for p in v], f, d)
    for s in (-1, 1): v, f = strand([(s * .16, .20, 1.03), (s * .165, -.02, 1.09), (s * .165, -.20, .97), (s * .19, -.20, .78), (s * .24, -.05, .66)], .035, .5, 6, 10, .9); q.add(v, f, d)
    return q
def sock(m):                                   # white sports sock with two red stripes
    q = Part(); v, f, _ = pipe([(0, 0, .36), (0, 0, .12), (0, -.02, -.08), (0, -.12, -.20), (0, -.28, -.22)], .082, 8, 14); q.add(v, f, lambda c: rgb('#d02236') if .20 < c.z < .25 or .28 < c.z < .33 else rgb('#f7f4ea')); return q.move(m)
def ninjaKit():
    q = Part(); red = rgb('#c8102e'); v, f = tube([(0, 0, .665, .285, .215), (0, 0, .65, .31, .24), (0, 0, .56, .315, .245), (0, 0, .545, .27, .20)], 10, 2.9); q.add(v, f, red); v, f = strand([(.10, -.23, .60), (.13, -.27, .46), (.12, -.27, .28)], .05, .4, 6, 4, .8); q.add(v, f, red)
    for x, y in ((-.25, -.20), (-.33, .02)): k = sock(Matrix.Translation((x, y, .50)) @ Matrix.Scale(.62, 4)); n = len(q.v); q.v += k.v; q.f += [[i + n for i in t] for t in k.f]; q.c += k.c; q.tex += k.tex
    return q
def boonie(col='#5d7a45', ribbon='#35482a', leaves=True, wide=.79):                                  # soft bush hat, brim up at the front so the face shows
    h = Part(); c = rgb(col); v, f = blob(.635, .585, .57, 2.8, 6, lambda p: (p.x, p.y, max(min(p.z, .56), .20))); h.add(v, f, c); v, f = tube([(0, 0, .37, .62, .57), (0, 0, .36, .655, .605), (0, 0, .28, .66, .61), (0, 0, .27, .62, .57)], 16, 2.6); h.add(v, f, rgb(ribbon))
    v, f = tube([(0, 0, .265, .64, .59), (0, 0, .235, wide, wide - .05), (0, 0, .205, wide, wide - .05), (0, 0, .215, .60, .55)], 18, 2.2); h.add([(p[0], p[1], p[2] + (.20 * smooth(-.3, -.85, p[1]) - .10 * smooth(.45, .9, abs(p[0])) - .06 * smooth(.3, .8, p[1]))) for p in v], f, mixc(c, (0, 0, 0), .12))
    for a, z in ((.5, .33), (.62, .36), (.74, .33)) if leaves else (): v, f = strand([(cos(a) * .64, -sin(a) * .60, z - .06), (cos(a) * .72, -sin(a) * .68, z + .08), (cos(a) * .72, -sin(a) * .70, z + .22)], .05, .4, 5, 4, .2); h.add(v, f, rgb('#8fae5c'))
    return h.move(HEADM)
def scopeKit():                                # neck scarf and binoculars
    q = Part(); v, f = tube([(0, 0, 1.13, .17, .16), (0, -.01, 1.10, .27, .25), (0, -.02, 1.02, .30, .27), (0, -.01, .98, .24, .19)], 10, 2.3); q.add(v, f, rgb('#8a9a5a')); blk = rgb('#23262c')
    for s in (-1, 1): v, f = tube([(0, 0, .10, .05, .05), (0, 0, 0, .055, .055), (0, 0, -.10, .075, .075)], 8, 2); q.add([Matrix.Translation((s * .075, -.29, .80)) @ Euler((.25, 0, 0)).to_matrix().to_4x4() @ Vector(p) for p in v], f, blk)
    v, f = blob(.05, .03, .04, 3, 1); q.add([p + Vector((0, -.28, .82)) for p in v], f, blk); return q
def engHat():
    h = Part(); yel = rgb('#f2c230'); C = .66
    v, f = blob(.645, .59, C, 2.5, 6, lambda p: (p.x, p.y, max(p.z, .22))); h.add(v, f, yel); v, f = tube([(0, 0, .285, .62, .57), (0, 0, .27, .70, .655), (0, 0, .24, .70, .655), (0, 0, .225, .60, .55)], 16, 2.4); h.add([(p[0], p[1] * (1.12 if p[1] < 0 else 1), p[2]) for p in v], f, mixc(yel, (0, 0, 0), .10)); v, f = blob(.075, .47, .30, 2.4, 3); h.add([p + Vector((0, 0, .41)) for p in v], f, mixc(yel, (1, 1, 1), .18))
    v, f = tube([(0, 0, .43, .575, .53), (0, 0, .42, .62, .57), (0, 0, .35, .645, .595), (0, 0, .34, .60, .55)], 18, 2.5, False); h.add(v, f, rgb('#3a3f4a'))
    for s in (-1, 1): v, f = blob(.15, .07, .12, 3, 3); h.add([p + Vector((s * .165, -.575, .42)) for p in v], f, rgb('#3a3f4a')); v, f = blob(.11, .05, .085, 3, 2); h.add([p + Vector((s * .165, -.625, .42)) for p in v], f, rgb('#8fd8ff'))      # goggles pushed up
    h.v = [Vector((p.x, p.y, p.z - .16 * p.y)) for p in h.v]; return h.move(HEADM)
def engKit():
    q = sapkit(); keep = [i for i, c in enumerate(q.c) if c != rgb('#4f6fa8')]; q.f = [q.f[i] for i in keep]; q.c = [q.c[i] for i in keep]; q.tex = [q.tex[i] for i in keep]; used = sorted({i for t in q.f for i in t}); m = {i: k for k, i in enumerate(used)}; q.v = [q.v[i] for i in used]; q.f = [[m[i] for i in t] for t in q.f]
    st = rgb('#c3cbd6'); v, f = blob(.045, .03, .30, 5, 2); W = Part(); W.add(v, f, st); v, f = blob(.11, .035, .07, 3, 2); W.add([p + Vector((0, 0, .31)) for p in v], f, st)
    for s in (-1, 1): v, f = blob(.038, .034, .08, 3, 1); W.add([p + Vector((s * .085, 0, .40)) for p in v], f, st)
    W.move(Matrix.Translation((.34, -.49, .80))); n = len(q.v); q.v += W.v; q.f += [[i + n for i in t] for t in W.f]; q.c += W.c; q.tex += W.tex
    for s in (-1, 1): v, f = strand([(s * .15, -.21, .66), (s * .15, -.225, .90), (s * .15, -.05, 1.09), (s * .14, .20, .98), (s * .12, .225, .66)], .038, .5, 6, 10, .9); q.add(v, f, rgb('#6a4426'))
    return q
def invHelm():                                 # steel helmet, light blue crest and trim
    h = Part(); st, bl = rgb('#cfd6df'), rgb('#6fbdf0'); v, f = blob(.655, .60, .62, 2.6, 6, lambda p: (p.x, p.y + .01, max(p.z, .20 if p.y < -.2 else .20 - .55 * smooth(-.2, .1, p.y)))); h.add(v, f, st)
    v, f = tube([(0, 0, .285, .64, .59), (0, 0, .275, .69, .645), (0, 0, .205, .69, .645), (0, 0, .195, .62, .57)], 16, 2.6); h.add([(p[0], p[1], p[2] - .10 * p[1]) for p in v], f, bl)
    v, f = blob(.08, .80, .56, 2.2, 6, lambda p: (p.x, p.y, max(p.z, -.10))); h.add([p + Vector((0, .05, .30)) for p in v], f, bl)
    for s in (-1, 1): v, f = blob(.05, .13, .20, 2.6, 3); h.add([p + Vector((s * .60, -.22, -.12)) for p in v], f, st)      # cheek guards
    return h.move(HEADM)
def armour(plate, edge, mark=None):            # chest and back plate over the shirt
    q = Part(); a, b = rgb(plate), rgb(edge); v, f = tube([(0, .01, 1.05, .19, .16), (0, .01, 1.02, .255, .205), (0, 0, .90, .30, .235), (0, 0, .72, .305, .24), (0, 0, .66, .30, .235), (0, 0, .65, .26, .20)], 12, 2.8); q.add(v, f, lambda c: b if c.z < .69 or c.z > 1.0 else a)
    if mark:
        for s in (-1, 1): v, f = blob(.03, .015, .12, 5, 1); q.add([Matrix.Translation((s * .055, -.245, .84)) @ Euler((0, s * .42, 0)).to_matrix().to_4x4() @ p for p in v], f, rgb(mark))
    return q
def butter():
    q = Part(); v, f = blob(.10, .10, .25, 7, 2); q.add([p + Vector((.33, -.48, 1.02)) for p in v], f, rgb('#ffe27a')); v, f = blob(.112, .112, .15, 7, 2); q.add([p + Vector((.33, -.48, .90)) for p in v], f, rgb('#e9eef4')); return q
def ddwKit():
    q = armour('#5a2f8a', '#ff8a1c'); w = rgb('#9a6a3c'); v, f = tube([(0, 0, .12, .10, .10), (0, 0, -.12, .115, .115)], 8, 2); q.add([p2 + Vector((.36, .02, .50)) for p2 in map(Vector, v)], f, w); v, f = blob(.10, .10, .05, 2, 2); q.add([p + Vector((.36, .02, .63)) for p in v], f, rgb('#fbf6e6'))
    for z in (.42, .58): v, f = tube([(.36, .02, z + .015, .12, .12), (.36, .02, z - .015, .12, .12)], 8, 2, False); q.add(v, f, rgb('#4a4f58'))
    return q
def beanie(col, cuff):
    h = Part(); c = rgb(col); v, f = blob(.65, .60, .62, 2.4, 6, lambda p: (p.x, p.y, max(p.z, .16))); h.add(v, f, c); v, f = tube([(0, 0, .37, .62, .57), (0, 0, .35, .69, .64), (0, 0, .19, .695, .645), (0, 0, .17, .62, .57)], 16, 2.5); h.add(v, f, rgb(cuff)); v, f = blob(.13, .13, .12, 2, 3); h.add([p + Vector((0, 0, .68)) for p in v], f, rgb(cuff)); h.v = [Vector((p.x, p.y, p.z - .12 * p.y)) for p in h.v]; return h.move(HEADM)
def ofdKit():                                  # orange stripes down the jacket, two small blasters at the hips, headset
    q = Part(); o = ORANGE
    for s in (-1, 1): v, f = strand([(s * .13, -.205, 1.0), (s * .14, -.222, .82), (s * .15, -.232, .62)], .028, .5, 5, 4, .95); q.add(v, f, o)
    v, f = tube([(0, 0, .60, .30, .23), (0, 0, .59, .31, .24), (0, 0, .54, .31, .24), (0, 0, .53, .28, .21)], 10, 2.9); q.add(v, f, rgb('#22304a'))
    for s in (-1, 1): v, f = blob(.045, .12, .055, 4, 2); q.add([p + Vector((s * .345, -.02, .50)) for p in v], f, rgb('#e9eef4')); v, f = blob(.04, .05, .10, 4, 2); q.add([p + Vector((s * .345, .06, .43)) for p in v], f, rgb('#2f6fae')); v, f = blob(.03, .03, .03, 3, 1); q.add([p + Vector((s * .345, -.15, .505)) for p in v], f, o)
    return q
def headset():
    h = Part(); w = rgb('#f2f5f8'); b = rgb('#2f6fae'); v, f = strand([(-.63, .06, .02), (-.70, .02, .46), (-.36, -.02, .82), (0, -.03, .90), (.36, -.02, .82), (.70, .02, .46), (.63, .06, .02)], .06, .5, 6, 14, 1); h.add(v, f, w)
    for s in (-1, 1): v, f = blob(.075, .14, .15, 2.4, 3); h.add([p + Vector((s * .635, .04, -.05)) for p in v], f, b)
    return h.move(HEADM)

# ---------------------------------------------------------------- the wardrobe: glasses, hats, jackets and vests anyone can wear
def beret(col):
    h = Part(); c = rgb(col); v, f = tube([(0, 0, .37, .60, .55), (0, 0, .35, .655, .605), (0, 0, .24, .66, .61), (0, 0, .22, .60, .55)], 16, 2.5); h.add(v, f, mixc(c, (0, 0, 0), .28))
    v, f = blob(.635, .585, .50, 2.6, 5, lambda p: (p.x, p.y, max(p.z, .26))); h.add(v, f, c)
    v, f = blob(.74, .69, .17, 2.3, 6, lambda p: (p.x, p.y, p.z + .10 * smooth(-.3, .5, -p.x) - .16 * smooth(.25, .75, p.x))); h.add([p + Vector((.09, .03, .46)) for p in v], f, c); v, f = blob(.03, .03, .06, 2.4, 1); h.add([p + Vector((.05, .03, .66)) for p in v], f, c); h.v = [Vector((p.x, p.y, p.z - .16 * p.y)) for p in h.v]; return h.move(HEADM)
def cowboy(col, ribbon):
    h = Part(); c = rgb(col); v, f = blob(.62, .575, .74, 2.9, 7, lambda p: (p.x * (1 - .20 * smooth(.3, .74, p.z)), p.y * (1 - .06 * smooth(.3, .74, p.z)), max(p.z, .20) - .17 * smooth(.45, .72, p.z) * math.exp(-(p.x / .15) ** 2) * (1 if p.y > -.3 else .6))); h.add(v, f, c)
    v, f = tube([(0, 0, .37, .60, .555), (0, 0, .36, .645, .60), (0, 0, .28, .655, .61), (0, 0, .27, .62, .57)], 16, 2.7); h.add(v, f, rgb(ribbon))
    v, f = tube([(0, 0, .265, .62, .58), (0, 0, .25, .80, .78), (0, 0, .235, .98, .90), (0, 0, .20, .98, .90), (0, 0, .21, .80, .78), (0, 0, .215, .60, .55)], 20, 2.1); h.add([(p[0] * (1 - .10 * smooth(.6, 1, abs(p[0]))), p[1], p[2] + .30 * smooth(.55, .98, abs(p[0])) + .02 * smooth(-.5, -.9, p[1])) for p in v], f, mixc(c, (0, 0, 0), .10)); h.v = [Vector((p.x, p.y, p.z - .14 * p.y)) for p in h.v]; return h.move(HEADM)
def specs(dark, frame='#1b1718', lens='#20242c', shape=2.8):      # sunglasses (dark) or eyeglasses, with arms to the ears
    q = Part(); fr = rgb(frame)
    for s in (-1, 1):
        if dark: v, f = blob(.165, .045, .125, shape, 4); q.add([p + Vector((s * .205, -.535 + .02 * (abs(p.x + s * .205) > .25), -.105)) for p in v], f, lambda c, s=s: mixc(rgb(lens), (1, 1, 1), .22 * smooth(-.14, -.02, c.z)))
        N = 16; vs, fs = [], []
        for i in range(N):
            t = 2 * pi * i / N; cx, cz = cos(t), sin(t); g = (abs(cx) ** shape + abs(cz) ** shape) ** (-1 / shape); vs += [(s * .205 + cx * g * (.155 + w), -.535 + y, -.105 + cz * g * (.120 + w)) for w, y in ((0, -.018), (.030, -.018), (.030, .03), (0, .03))]
        for i in range(N):
            for k in range(4): j = (i + 1) % N; fs.append([i * 4 + k, i * 4 + (k + 1) % 4, j * 4 + (k + 1) % 4, j * 4 + k])
        q.add(vs, fs, fr); v, f = tube([(0, 0, .30, .022, .024), (0, 0, -.30, .022, .024)], 5, 2); q.add([(s * (.615 - .23 * smooth(-.24, -.30, -z)), -.25 - z + .02, -.075) for x, y, z in v] if False else [(s * (.385 + .225 * smooth(-.54, -.36, y2) + x), y2, -.075 + y) for x, y, z in v for y2 in ((-.53 if z > 0 else .02),)], f, fr)
    v, f = blob(.06, .02, .02, 3, 1); q.add([p + Vector((0, -.55, -.07)) for p in v], f, fr); return q.move(HEADM)
def shell(L, kind):                            # an open jacket or vest over the shirt; its cloth is plain colour with trims
    q = Part(); a, b, zip_ = rgb(L[0]), rgb(L[1]), rgb(L[2]); low = .50 if kind == 'jacket' else .55; M = 18
    R = [(1.085, .175, .155), (1.05, .235, .185), (.98, .292, .215), (.82, .300, .230), (.66, .312, .240), (low + .06, .320, .246), (low + .05, .322, .248), (low, .305, .235)]; v, f = tube([(0, .01 if z > 1 else 0, z, x, y) for z, x, y in R], M, 2.8, False); vs = [Vector(p) for p in v]; gap = .085 if kind == 'jacket' else .10
    keep = [t for t in f if not (sum((vs[i] for i in t), Vector()) / 4).y < -.1 or abs(sum(vs[i].x for i in t) / 4) > gap * .8]; q.add(vs, keep, lambda c: b if c.z < low + .055 else a); wear(q, 0, tile=1)
    edge = [z for z in R]; 
    for s in (-1, 1):                          # front edges with a zip, then a collar or shoulder seam
        v, f = strand([(s * .10, -y - .006, z) for z, x, y in (R[2], R[3], R[4], R[6])], .022, .6, 5, 6, 1); q.add(v, f, zip_)
        if kind == 'jacket': v, f = strand([(s * .02, .20, 1.10), (s * .20, .10, 1.12), (s * .215, -.08, 1.08), (s * .105, -.215, .97)], .058, .45, 6, 7, .5); q.add(v, f, b); v, f = blob(.055, .014, .012, 4, 1); q.add([p + Vector((s * .20, -.236, .70)) for p in v], f, zip_)
        else:
            for z in (.86, .68): v, f = blob(.066, .028, .062 if z < .8 else .048, 4, 2); q.add([p + Vector((s * .195, -.225, z)) for p in v], f, mixc(a, (0, 0, 0), .14)); v, f = blob(.068, .032, .014, 4, 1); q.add([p + Vector((s * .195, -.228, z + .045)) for p in v], f, b)
    return q
def jerseyTrim(col):                           # piping at the armholes and neck of a tank jersey
    q = Part(); c = rgb(col)
    for s in (-1, 1): v, f = strand([(s * .205, -.165, 1.045), (s * .262, -.10, 1.05), (s * .275, .01, 1.075), (s * .262, .12, 1.05), (s * .205, .175, 1.045)], .026, .8, 5, 8, 1); q.add(v, f, c)
    return q
TEAMS = dict(red=('#e0393b', '#8e1c1e'), blue=('#3b7bff', '#1d3f8e'))
def teamVest():                                # a pull-over scrimmage vest, worn over whatever the player has on
    q = Part(); v, f = tube([(0, .01, 1.075, .20, .175), (0, .01, 1.05, .262, .212), (0, 0, .98, .318, .242), (0, 0, .82, .330, .256), (0, 0, .64, .338, .262), (0, 0, .60, .338, .262), (0, 0, .59, .30, .235)], 14, 2.8, False); q.add(v, f, rgb('#ffffff')); wear(q, 0, tile=1)
    return q
GUNS = {}
def blaster(name, L, n):                       # the game's own model (art/guns.json from export-guns.js), grip in the hand
    if not GUNS: import json; GUNS.update(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'guns.json'))))
    s = -1 if n == 'L' else 1; q = Part(); k = 1 / 27; hand = Matrix.Translation((s * H['armX'], .01, H['shoulderZ'])) @ (Euler((-L.get('reach' + n, 0), 0, 0)).to_matrix() @ Euler((0, -s * L.get('arm' + n, .3), 0)).to_matrix()).to_4x4() @ Vector((0, 0, -.455))
    for piece in GUNS[name]:
        p = piece['p']; m = len(q.v); q.v += [Vector((-p[i + 2] * k, -p[i] * k, p[i + 1] * k + .02)) + hand for i in range(0, len(p), 3)]; c = len(p) // 9; q.f += [[m + 3 * i, m + 3 * i + 1, m + 3 * i + 2] for i in range(c)]; h = piece['c']; q.c += [rgb(h if len(h) == 7 else '#' + ''.join(x * 2 for x in h[1:]))] * c; q.tex += [False] * c
    return q
def armed(L, *guns):                           # aim: one blaster in both hands, or one in each
    two = len(guns) > 1; return dict(L, guns=guns, reachR=1.38, armR=.02 if not two else .12, reachL=1.38 if two else 1.30, armL=.12 if two else -.44)
def team(L, t, num): c, d = TEAMS[t]; return dict(L, team=t, outer=dict(base=c, hem=d, hz=.62, side=d, art=num, back=num, h=.21, ac='#ffffff', ae=d, tex='mesh', az=.83), jacketOff=1)
HATS = dict(ball=lambda c, d: cap(c, True, False, d), back=lambda c, d: cap(c, False, False, d), santa=lambda c, d: santaHat(False), beret=lambda c, d: beret(c), wide=lambda c, d: boonie(c, d, False, .90), cowboy=cowboy)
def T(base, **k): return dict(cloth=dict(base=base, **k), shirt=base)                                   # t shirt
def outer(S, X, hz): return dict(dict(base=S[0], hem=S[1], hz=hz), **(X or {}))
def J(S, inner, X=None, **k): return dict(cloth=dict(base=inner, **k), outer=outer(S, X, .56), shirt=inner, jacket=S[:3], sleeve=S[3] if len(S) > 3 else S[0], long=S[3] if len(S) > 3 else S[0], wrist=S[1])
def Vs(S, inner, X=None, **k): return dict(cloth=dict(base=inner, **k), outer=outer(S, X, .60), shirt=inner, waist=S)
def TJ(base, num, trim, **k): return dict(cloth=dict(dict(base=base, art=num, back=num, h=.19, tex='mesh', side=trim, hem=trim), **k), shirt=base, trim=trim, bare=1, piping=trim)      # tank graphic jersey

# ---------------------------------------------------------------- hair: overlapping soft locks, melted into one shape
def onHead(ph, th, up=0):                      # a spot on the head: ph around (front = -pi/2), th down from the top
    d = Vector((cos(ph) * sin(th), sin(ph) * sin(th), cos(th))); r = (abs(d.x) ** 2.7 + abs(d.y) ** 2.7 + abs(d.z) ** 2.7) ** (-1 / 2.7); a, b, c = H['head']; return Vector(headShape(Vector((d.x * r * a, d.y * r * b, d.z * r * c)))) * (1 + up)
F0 = -pi / 2
def comb(deg, th0, th1, sweep, w, puff=0.10, flick=0.0, tip=0.25, flat=0.6):   # a lock combed along the head; deg from the forehead
    ph = F0 + math.radians(deg); pts = [onHead(ph + sweep * t ** 1.4, th0 + (th1 - th0) * t, 0.03 + puff * sin(pi * min(1, t * 1.1)) + flick * t ** 3) for t in (0, .25, .5, .75, 1)]; return strand(pts, w, flat, tip=tip)
def curtain(a0, a1, hem, cuts, puff=.13, flare=0, deep=.035, scallop=.07, wave=0, th0=.55, curl=0):   # the back hair as ONE mass: a few wide clumps, shallow valleys between them, a soft hem
    N, M, vs, fs = 40, 12, [], []; W = [0]
    for w in cuts: W.append(W[-1] + w)
    def lobe(u):
        u = min(max(u, 0), .9999) * W[-1]; i = max(k for k in range(len(cuts)) if W[k] <= u); q = (u - W[i]) / cuts[i] * 2 - 1; return math.sqrt(max(0, 1 - abs(q) ** 2.6))
    for side in (1, 0):
        for j in range(M + 1):
            for i in range(N + 1):
                u = i / N; t = j / M; e = min(1, min(u, 1 - u) / .09) ** .5; ph = math.radians(a0 + (a1 - a0) * (u + wave * sin(t * 4.2) * smooth(.3, 1, t))); g = lobe(u); up = (puff + deep * g * smooth(.1, .5, t)) * e if side else -.05
                top = onHead(F0 + ph, th0 + (1.5 - th0) * min(1, t / .45), up); s = max(0, (t - .45) / .55); h = (hem(u) if callable(hem) else hem) - scallop * g + scallop * .5
                vs.append(Vector((top.x * (1 + flare * s * s), top.y * (1 + flare * s * s) + (curl * s ** 3 if side else 0), top.z + (h - top.z) * s)))
    k = (N + 1) * (M + 1); ix = lambda o, j, i: o * k + j * (N + 1) + i
    for j in range(M):
        for i in range(N): fs += [[ix(0, j, i), ix(0, j + 1, i), ix(0, j + 1, i + 1), ix(0, j, i + 1)], [ix(1, j, i), ix(1, j, i + 1), ix(1, j + 1, i + 1), ix(1, j + 1, i)]]
    for i in range(N): fs += [[ix(0, M, i), ix(1, M, i), ix(1, M, i + 1), ix(0, M, i + 1)], [ix(0, 0, i), ix(0, 0, i + 1), ix(1, 0, i + 1), ix(1, 0, i)]]
    for j in range(M): fs += [[ix(0, j, 0), ix(1, j, 0), ix(1, j + 1, 0), ix(0, j + 1, 0)], [ix(0, j, N), ix(0, j + 1, N), ix(1, j + 1, N), ix(1, j, N)]]
    return vs, fs
def hairParts(style):
    R = random.Random(7); L = []; j = lambda a: R.uniform(-a, a)
    if style == 'swept':                       # messy, parted on one side, every lock its own length
        for d, e, sw, w, pf in [(-70, 1.42, -.25, .125, .16), (-46, 1.26, -.45, .15, .24), (-22, 1.10, -.60, .16, .30), (4, 1.00, -.70, .15, .26), (26, .98, -.70, .14, .20), (40, 1.16, .30, .14, .24), (62, 1.36, .35, .14, .18)]: L.append(comb(d + 12, 0.15, e, sw, w, pf, .06, .15, .75))
        L.append(curtain(84, 276, lambda u: -.25 - .13 * sin(pi * u), (1.0, 1.4, 1.1), .08, -.06, .15, .13, .035, .5, .05))      # the back: one mass in three wide clumps
        for d, e, sw in [(104, 1.15, .45), (166, 1.25, .5), (232, 1.12, .5)]: L.append(comb(d, .05, e, sw, .24, .17, .02, .55, .5))     # broad locks lying over the crown
        L += [comb(-30, -.30, .62, -.9, .13, .30, .16, .08, .8)]
    elif style == 'spiky':                     # soft spikes, up and forward
        for d, th, fl in [(-58, .92, .42), (-22, .74, .58), (16, .80, .54), (50, .94, .42), (92, 1.12, .38), (-96, 1.12, .38), (136, 1.12, .44), (178, 1.0, .52), (-138, 1.12, .44)]: L.append(comb(d + j(5), .1, th, .25 + j(.15), .165, .02, fl, .08, .85))
        for d, fl in [(-10, .74), (120, .68), (-120, .70)]: L.append(comb(d, 0.0, .42, .3, .165, .02, fl, .08, .9))
        L.append(curtain(92, 268, lambda u: -.20 - .10 * sin(pi * u), (1, 1.3, 1), .06, -.06, .12, .10, .02, .7))
    elif style == 'pony':                      # combed back into one fat tail with a swing in it
        for d, sw in [(-84, -.5), (-62, -.65), (-40, -.75), (-18, -.7), (4, .5), (26, .7), (48, .75), (70, .6)]: L.append(comb(d, 1.06 + .22 * smooth(35, 80, abs(d)), .12, sw, .115, .10, 0, .7, .55))
        for d in range(100, 261, 23): L.append(comb(d, 1.66, .85, (180 - d) / 90 * .7, .12, .07, .03, .7, .55))
        L += [comb(-66, .9, 1.62, -.12, .065, .09, .08, .15, .8), comb(66, .9, 1.52, .12, .06, .09, .08, .15, .8)]
        L += [strand([(0, .40, .40), (.03, .72, .56), (.10, .98, .26), (.03, 1.0, -.18), (.18, .92, -.62)], .19, .85, tip=.10), strand([(0, .42, .36), (-.08, .76, .46), (-.10, .96, .10), (-.16, .94, -.36)], .14, .85, tip=.10), strand([(.05, .42, .36), (.12, .74, .44), (.22, .92, .10), (.18, .92, -.30)], .12, .85, tip=.10)]
    elif style == 'long':                      # past the shoulders, with a wave
        for d, sw, w in [(-46, -.55, .20), (-16, -.75, .21), (14, .60, .20), (44, .50, .19)]: L.append(comb(d + 4, .15, 1.24 if abs(d) > 30 else 1.02, sw, w * .8, .20, .05, .15, .75))
        L.append(curtain(74, 286, lambda u: -.46 - .34 * sin(pi * u), (1, 1.3, 1.5, 1.1), .09, -.24, .17, .15, .05, .35, .04))      # one heavy sheet of hair, four clumps, narrower at the bottom so the arm bandana shows
    elif style == 'curly':                     # a cloud of curls
        for k in range(46):
            th = math.acos(1 - 1.30 * (k + .5) / 46); ph = k * 2.39996
            if sin(ph) < -.35 and th > 1.02: continue
            c = onHead(ph, th, .13); q = .150 + R.random() * .045; v, f = blob(q, q, q, 2, 3); L.append(([p + c for p in v], f))
    return L
def melt(L, voxel, soft, tris):                # one skin over all the locks, smoothed, then made light
    V, F = [], []
    for v, f in L: n = len(V); V += v; F += [[i + n for i in q] for q in f]
    me = bpy.data.meshes.new('h'); me.from_pydata(V, [], F); ob = bpy.data.objects.new('h', me); bpy.context.collection.objects.link(ob); m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m = ob.modifiers.new('s', 'SMOOTH'); m.iterations = soft; m.factor = 0.5
    get = lambda: ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e = get(); a, b, c = H['head']; inside = lambda p: (abs(p.x) / a) ** 2.7 + (abs(p.y) / b) ** 2.7 + (abs(p.z) / c) ** 2.7 < 0.52
    vs = [v.co.copy() for v in e.vertices]
    for p in vs:                               # a clean hairline: near the skin, hair is either clearly on it or gone
        q = ((abs(p.x) / a) ** 2.7 + (abs(p.y / (.93 if p.y < 0 else 1.03)) / b) ** 2.7 + (abs(p.z) / c) ** 2.7) ** (1 / 2.7); f = -p.y / max(1e-6, math.hypot(p.x, p.y)); line = -.27 + .47 * smooth(-.05, .62, f)
        if q < 1.10: p *= (1.075 if p.z > line and q > .9 else .74) / max(q, .2)
    keep = [list(q.vertices) for q in e.polygons if not all(inside(vs[i]) for i in q.vertices)]; ob.modifiers.clear(); m2 = bpy.data.meshes.new('h2'); m2.from_pydata(vs, [], keep); ob.data = m2; n = sum(len(q) - 2 for q in keep)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / n); e = get(); out = ([v.co.copy() for v in e.vertices], [list(q.vertices) for q in e.polygons]); bpy.data.objects.remove(ob); return out
CACHE = {}
def hair(style, col, band=False, hat=False):
    if style not in CACHE:
        v, f = blob(.615, .56, .55, 2.6, 6); cap = ([Vector((p.x, p.y + .085, max(p.z + .045, (-.06 if style == 'swept' else -.30) + (.26 if style == 'swept' else .50) * smooth(.0, -.30, p.y)))) for p in v], f); CACHE[style] = melt([cap] + hairParts(style), .028, 1 if style in ('spiky', 'long', 'swept') else 2, 900 if style in ('long', 'swept') else 760 if style == 'pony' else 680)
    vs, fs = CACHE[style]; vs = [p.copy() for p in vs]
    if hat:                                    # flat under the hat, free below it
        a, b, c = H['head']
        for p in vs:
            q = ((abs(p.x) / a) ** 2.7 + (abs(p.y) / b) ** 2.7 + (abs(p.z) / c) ** 2.7) ** (1 / 2.7); zt = p.z + .12 * p.y; k = smooth(.08, .22, zt); lim = 1.07 - .11 * smooth(.17, .25, zt)
            if q > lim: p *= 1 + (lim / q - 1) * k
    if band:                                   # the bandana squeezes the hair under it
        for p in vs:
            ph = math.atan2(p.y, p.x); z = bandZ(ph); k = 1 - smooth(.09, .17, abs(p.z - z)); t = ringAt(ph, p.z, 1.02); l = math.hypot(p.x, p.y)
            if k > 0 and l > t: g = 1 + (t / l - 1) * k; p.x *= g; p.y *= g
    c = rgb(col); h = Part(); h.add(vs, fs, lambda q: mixc(mixc(c, (0, 0, 0), .45), mixc(c, (1, 1, 1), .07), smooth(.58, .76, Vector((q.x, q.y * 1.10, q.z * 1.08)).length))); return h.move(HEADM)

# ---------------------------------------------------------------- the orange bandana (head and arm)
ORANGE = rgb('#ff7a12')
bandZ = lambda ph: 0.15 - 0.09 * sin(ph) * 1.0 - 0.02
def ringAt(ph, z, k):                          # how far out the head is at height z, in direction ph
    a, b, c = H['head']; m = max(0, 1 - (abs(z) / c) ** 2.7) ** (1 / 2.7); r = m / ((abs(cos(ph)) / a) ** 2.7 + (abs(sin(ph)) / b) ** 2.7) ** (1 / 2.7); return r * k
def tails(part, at, size, side):
    x, y, z = at; v, f = blob(.075 * size, .07 * size, .075 * size, 2.3, 2); part.add([p + Vector(at) for p in v], f, mixc(ORANGE, (0, 0, 0), .10)); o = Vector((-1, .15, 0)) if side else Vector((0, 1, 0)); w = Vector((0, 1, 0)) if side else Vector((1, 0, 0))
    for s, l in ((-1, .36), (1, .28)):         # two flat tails, a little apart
        a = Vector(at); b = a + (o * .16 + w * s * .11 + Vector((0, 0, -.10))) * size; c = a + (o * .20 + w * s * .20 + Vector((0, 0, -l))) * size; h = Vector((0, 0, .075 * size)) + w * s * .02; t = o * .018; q = []
        for p, k in ((a, .5), (b, 1.0), (c, 1.15)): q += [p + h * k + t, p - h * k + t, p - h * k - t, p + h * k - t]
        part.add(q, [[i + 4 * k, (i + 1) % 4 + 4 * k, (i + 1) % 4 + 4 * k + 4, i + 4 * k + 4] for k in (0, 1) for i in range(4)] + [[8, 9, 10, 11]], ORANGE)
def bandana(part, rings, knot, size, side=False): v, f = tube(rings, 8, 2.2); part.add(v, f, ORANGE); tails(part, knot, size, side)
def headband(k0=1.14):
    p = Part(); M = 18; vs, fs = [], []
    for i in range(M):
        ph = 2 * pi * i / M; z = bandZ(ph)
        for dz, k in ((.085, 1.03), (.065, k0), (-.065, k0), (-.085, 1.03)): r = ringAt(ph, z + dz * .8, k); vs.append((cos(ph) * r, sin(ph) * r * (.95 if sin(ph) < 0 else 1.03), z + dz))
    for i in range(M):
        for k in range(3): j = (i + 1) % M; fs.append([i * 4 + k, i * 4 + k + 1, j * 4 + k + 1, j * 4 + k])
    p.add(vs, fs, ORANGE); tails(p, (0, .64, bandZ(pi / 2)), 1.15, False); return p.move(HEADM)

# ---------------------------------------------------------------- face texture, baked shading, materials
FONT = dict(zip('0123456789ZHvCLUB', ['01110100011001110101110011000101110', '00100011000010000100001000010001110', '01110100010000100010001000100011111', '11110000010000101110000010000111110', '00010001100101010010111110001000010', '11111100001111000001000011000101110', '01110100001000011110100011000101110', '11111000010001000100010000100001000', '01110100011000101110100011000101110', '01110100011000101111000010000101110', '11111000010001000100010001000011111', '10001100011000111111100011000110001', '00000000001000110001100010101000100', '01110100011000010000100001000101110', '10000100001000010000100001000011111', '10001100011000110001100011000101110', '11110100011000111110100011000111110']))
def cloth(K):                                  # K: base colour, a pattern with more colours, a print on the chest (art) and back
    import numpy as np
    W, S, Q = 512, 256, 2; out = np.ones((S, W, 4))
    if not K: return out
    ys, xs = np.mgrid[0:S * Q, 0:W * Q]; X = (xs + .5) / (W * Q) * 2 - 1; V = (ys + .5) / (S * Q); body = V > .25; Z = np.where(body, .54 + (V - .25) / .75 * .56, -.23 + V / .25 * .285); img = np.zeros(X.shape + (3,)); img[:] = rgb(K['base']); R = np.random.RandomState(K.get('seed', 5))
    def paint(m, c, a=1.0): m = (np.clip(m, 0, 1) * a)[..., None]; img[:] = img * (1 - m) + np.array(rgb(c) if isinstance(c, str) else c) * m
    def noise(f):                              # soft random blobs, f = size
        gx, gz = (X + 1.2) / f, (Z + .5) / f; n = 64; G = R.rand(n, n); ix, iz = gx.astype(int) % n, gz.astype(int) % n; u, v = gx % 1, gz % 1; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); return (G[iz, ix] * (1 - u) + G[iz, (ix + 1) % n] * u) * (1 - v) + (G[(iz + 1) % n, ix] * (1 - u) + G[(iz + 1) % n, (ix + 1) % n] * u) * v
    pt, c2, c3 = K.get('pat'), K.get('c2', '#ffffff'), K.get('c3', '#222222'); band = lambda a, f, w: ((a / f) % 1 < w) * 1.0
    if pt == 'stripe': paint(band(Z, .09, .42), c2)
    if pt == 'pin': paint(band(X, .075, .16), c2)
    if pt == 'plaid': paint(band(X + .03, .15, .45), c2, .5); paint(band(Z, .15, .45), c2, .5); paint(band(X + .092, .15, .09), c3, .8); paint(band(Z + .062, .15, .09), c3, .8)
    if pt == 'camo': paint(noise(.10) > .56, c2); paint(noise(.085) > .62, c3); paint(noise(.07) > .70, K.get('c4', '#20261a'))
    if pt == 'dots': paint((((X / .09) % 1 - .5) ** 2 + ((Z / .09 + .5 * ((X / .09).astype(int) % 2)) % 1 - .5) ** 2) < .055, c2)
    if pt == 'tiedye': a = np.arctan2(Z - .82, np.abs(X)) * 3 + np.hypot(X, Z - .82) * 26 + noise(.12) * 2; k = (np.sin(a) + 1) / 2; paint(k, c2); paint((np.sin(a * .5 + 1) > .45) * 1.0, c3, .75)
    if pt == 'argyle': d = np.abs((X / .16) % 1 - .5) + np.abs((Z / .22) % 1 - .5); paint(d < .30, c2); paint(np.abs(((X / .16) % 1 - .5) - ((Z / .22) % 1 - .5)) < .03, c3); paint(np.abs(((X / .16) % 1 - .5) + ((Z / .22) % 1 - .5)) < .03, c3)
    if pt == 'blocks': paint((Z > .86) | ~body, c2); paint(np.abs(Z - .86) < .012, c3)
    tx = K.get('tex')
    if tx == 'denim': paint(((X + Z) / .012 % 1 < .4) * 1.0, (1, 1, 1), .10); paint(noise(.12), (1, 1, 1), .16)
    if tx == 'leather': paint(noise(.035), (0, 0, 0), .22); paint(np.clip(1 - np.abs(Z - .93) / .05, 0, 1), (1, 1, 1), .10)
    if tx == 'knit': paint(band(X, .030, .45), (0, 0, 0), .20)
    if tx == 'quilt': d = (Z / .105) % 1; paint(np.clip(1 - np.minimum(d, 1 - d) / .13, 0, 1), (0, 0, 0), .38); paint(np.clip(1 - np.abs(d - .6) / .2, 0, 1), (1, 1, 1), .10)
    if tx == 'mesh': paint((((X / .018) % 1 - .5) ** 2 + ((Z / .018) % 1 - .5) ** 2) < .06, (0, 0, 0), .16)
    def text(t, cx, cz, h, c, edge=None):
        if h < .18: edge = None
        w = h * 5 / 7; gap = h / 7; full = len(t) * w + (len(t) - 1) * gap
        for col, g in (((edge, h * .075), (c, 0)) if edge else ((c, 0),)):
            for i, ch in enumerate(t):
                x0 = cx - full / 2 + i * (w + gap)
                for k, b in enumerate(FONT[ch]):
                    if b == '1': x, z = x0 + (k % 5) * w / 5, cz + h / 2 - (k // 5 + 1) * h / 7; paint(body & (X > x - g) & (X < x + w / 5 + g) & (Z > z - g) & (Z < z + h / 7 + g), col)
    def art(kind, cx, cz, c, e):
        x, z = X - cx, Z - cz
        if kind == 'dart':                     # a foam dart flying up to the right
            a, b = (x + z) * .7071, (z - x) * .7071; paint(body & (np.abs(b) < .036) & (a > -.13) & (a < .07), c); paint(body & (np.abs(b) < .042) & (a >= .07) & (a < .10) | body & (np.hypot(a - .10, b) < .042), e); [paint(body & (np.abs(b - o) < .008) & (a > -.21 + abs(o)) & (a < -.15), c) for o in (-.03, 0, .03)]
        elif kind == 'sun': [paint(body & (np.hypot(x, z + .02) < .125) & (z > -.10 + i * .045) & (z < -.10 + i * .045 + .034), mixc(rgb(c), rgb(e), i / 4)) for i in range(5)]
        elif kind == 'bolt': paint(body & (((np.abs(x - .02 - z * .35) < .035) & (z > -.01) & (z < .13)) | ((np.abs(x + .02 - z * .35) < .030 * np.clip((z + .14) / .12, 0, 1)) & (z < .025) & (z > -.14))), c)
        elif kind == 'hand':                   # a zombie hand reaching up
            paint(body & (np.abs(x) < .055) & (z > -.13) & (z < .02), c); [paint(body & (np.abs(x - o - (z - .02) * o * 2) < .012) & (z > .0) & (z < h), c) for o, h in ((-.045, .085), (-.016, .115), (.014, .11), (.043, .08))]; paint(body & (np.abs(x + .075 - (z + .04) * -.6) < .013) & (z > -.07) & (z < .02), c)
        elif kind == 'target': [paint(body & (np.hypot(x, z) < q), k) for q, k in ((.12, c), (.09, e), (.06, c), (.03, e))]
        elif kind == 'v': paint(body & (np.abs(np.abs(x) - (z + .09) * .5) < .024) & (np.abs(z) < .10), c)
        elif kind: text(kind, cx, cz, K.get('h', .15), c, e)
    ac, ae = K.get('ac', '#ffffff'), K.get('ae', '#1b1b22')
    if K.get('art'): art(K['art'], 0, K.get('az', .845), ac, ae)
    if K.get('back'): art(K['back'], HALF, .83, ac, ae); art(K['back'], -HALF, .83, ac, ae)
    if K.get('side'): paint(body & (np.abs(np.abs(X) - HALF / 2) < .045), K['side'])
    if K.get('hem', 1): paint((body & (Z < K.get('hz', .575))) | (~body & (Z < -.19)), K['hem'] if isinstance(K.get('hem'), str) else (0, 0, 0), 1 if isinstance(K.get('hem'), str) else .22)
    out[..., :3] = img.reshape(S, Q, W, Q, 3).mean((1, 3)); return out
def faceTexture(name, L):
    import numpy as np
    S, Q = 256, 4; n = S * Q; ys, xs = np.mgrid[0:n, 0:n]; X = (xs + 0.5) / n * 1.2 - 0.6; Z = (ys + 0.5) / n * 1.06 - 0.53; img = np.zeros((n, n, 4)); img[..., :3] = rgb(L['skin'])
    def paint(mask, col, a=1.0): m = (np.clip(mask, 0, 1) * a)[..., None]; img[..., :3] = img[..., :3] * (1 - m) + np.array(col) * m; img[..., 3:] = np.maximum(img[..., 3:], m)
    ell = lambda cx, cz, rx, rz, e=2.0, soft=0.02: np.clip((1 - ((np.abs(X - cx) / rx) ** e + (np.abs(Z - cz) / rz) ** e)) / soft, 0, 1)
    zed = L.get('zombie')
    ink = rgb(L.get('ink', '#2c3a1e'))
    if L.get('mask'): paint(np.ones_like(X), rgb(L['mask'])); paint(np.clip((.135 - np.abs(Z + .10 - .10 * X * X)) / .006, 0, 1) * np.clip((.44 - np.abs(X)) / .01, 0, 1), rgb(L['skin']))
    if L.get('paint'):                         # two strokes of face paint on each cheek
        for s in (-1, 1):
            for z in (-.245, -.300): paint(np.clip((.017 - np.abs(Z - z - (X * s - .30) * .18)) / .004, 0, 1) * (np.abs(X * s - .30) < .085), rgb(L['paint']))
    if L.get('glasses'):
        for s in (-1, 1): paint(ell(s * .205, -.115, .150, .145, 2.6), rgb('#1b1718')); paint(ell(s * .205, -.115, .126, .121, 2.6), mixc(rgb(L['skin']), (1, 1, 1), .25))
        paint((np.abs(X) < .065) * (np.abs(Z + .10) < .014), rgb('#1b1718')); paint((np.abs(X) > .34) * (np.abs(Z + .09) < .014), rgb('#1b1718'))
    for s in (-1, 1):
        cx, cz = s * 0.205, -0.115
        if L.get('patch') and s > 0: paint(ell(cx, cz, .115, .115, 2.6), rgb('#1b1718')); paint(np.clip((.020 - np.abs(Z - (cz + .06 + np.abs(X - cx) * .42))) / .004, 0, 1), rgb('#1b1718'))      # eye patch and strap
        elif L.get('cookie'): w = (1, 1, 1); paint(ell(cx, cz, .092, .100), w); paint(ell(cx, cz - .012, .046, .052), rgb('#2a1a12')); u = (X - cx) * s; paint(np.clip((.026 - np.abs(Z - (.045 + u * .55))) / .004, 0, 1) * (np.abs(u) < .11), w)
        elif L.get('dazed'):                     # knocked silly: two crosses
            for k in (-1, 1): paint(np.clip((0.026 - np.abs((Z - cz) - k * (X - cx))) / 0.004, 0, 1) * (np.abs(X - cx) < 0.075), ink)
        elif zed: paint(ell(cx, cz, 0.088, 0.098, 2.3), ink); paint(ell(cx, cz, 0.066, 0.076, 2.3), rgb('#ffe23a')); u = (X - cx) * s; paint(np.clip((0.030 - np.abs(Z - (0.035 + u * 0.55))) / 0.004, 0, 1) * (np.abs(u) < 0.115), ink if L.get('ink') else rgb('#33491f'))
        else: paint(ell(cx, cz, 0.052, 0.098, 3.0), rgb('#1d1512')); paint(ell(cx - 0.016, cz + 0.048, 0.016, 0.022), (1, 1, 1), 0.9); u = (X - cx) * s; paint(np.clip((0.017 - np.abs(Z - (0.060 - u * 0.10 - u * u * 3))) / 0.004, 0, 1) * (np.abs(u) < 0.085), rgb(L['hair']))
    if L.get('visor'):                         # wrap-around glasses
        paint(np.clip((.118 - np.abs(Z + .100) - .05 * np.abs(X)) / .005, 0, 1) * (np.abs(X) < .47), rgb('#1b2436')); paint(np.clip((.088 - np.abs(Z + .100) - .05 * np.abs(X)) / .005, 0, 1) * (np.abs(X) < .43), rgb('#2f6f9f')); paint(np.clip((.020 - np.abs((X - .20) - (Z + .10) * .7)) / .005, 0, 1) * (np.abs(Z + .10) < .062), rgb('#bfe6ff')); paint(np.clip((.012 - np.abs((X - .13) - (Z + .10) * .7)) / .005, 0, 1) * (np.abs(Z + .10) < .062), rgb('#bfe6ff'))
    if L.get('mask'): pass
    elif L.get('cookie'): paint(np.clip((.024 - np.abs(Z - (-.315 + .022 * np.sin(X * 42)))) / .004, 0, 1) * (np.abs(X) < .19), (1, 1, 1))
    elif L.get('fangs'):                         # a wide grin with two fangs
        g = -.300 + X * X * 1.9; paint(np.clip((.034 - np.abs(Z - g)) / .004, 0, 1) * (np.abs(X) < .17), ink)
        for s in (-1, 1): paint(np.clip((.026 - np.abs(X - s * .10) - np.maximum(0, (g + .02) - Z) * .45) / .004, 0, 1) * (Z < g + .030) * (Z > g - .055), (1, 1, 1))
    elif L.get('beard') and L.get('kind') != 'mallsanta': pass
    elif zed: paint(np.clip((0.020 - np.abs(Z + 0.315 - 0.012 * np.sign(np.sin(X * 60)))) / 0.004, 0, 1) * (np.abs(X) < 0.13), rgb('#2c3a1e'))
    else: paint(np.clip((0.009 - np.abs(Z - (-0.315 + X * X * 4))) / 0.004, 0, 1) * (np.abs(X) < 0.05), rgb('#6a2a1e'))
    img = img.reshape(S, Q, S, Q, 4).mean((1, 3)); img = np.concatenate([img, cloth(L.get('cloth')), cloth(L.get('outer'))], 1); im = bpy.data.images.new(name, S * 5, S, alpha=True); lin = img.copy(); lin[..., :3] = np.clip(lin[..., :3], 0, 1) ** (1 / 2.2); im.pixels = lin.astype('f').ravel(); im.pack(); return im

def material(face=None, ghost=False):
    m = bpy.data.materials.new('chibi'); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; N.clear(); new = N.new
    at = new('ShaderNodeVertexColor'); at.layer_name = 'Col'; ao = new('ShaderNodeVertexColor'); ao.layer_name = 'AO'; base = at.outputs[0]
    if face:
        tx = new('ShaderNodeTexImage'); tx.image = face; tx.extension = 'EXTEND'; fl = new('ShaderNodeVertexColor'); fl.layer_name = 'Face'; mk = new('ShaderNodeMath'); mk.operation = 'MULTIPLY'; K.new(fl.outputs[0], mk.inputs[0]); K.new(tx.outputs[1], mk.inputs[1]); mx = new('ShaderNodeMixRGB'); K.new(mk.outputs[0], mx.inputs[0]); K.new(base, mx.inputs[1]); K.new(tx.outputs[0], mx.inputs[2]); base = mx.outputs[0]
    d = new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (1, 1, 1, 1); sr = new('ShaderNodeShaderToRGB'); K.new(d.outputs[0], sr.inputs[0]); rp = new('ShaderNodeValToRGB'); K.new(sr.outputs[0], rp.inputs[0]); cr = rp.color_ramp; cr.interpolation = 'EASE'; cr.elements[0].position = 0.16; cr.elements[0].color = (0.50, 0.50, 0.66, 1); cr.elements[1].position = 0.30; cr.elements[1].color = (0.86, 0.85, 0.88, 1); q = cr.elements.new(0.62); q.color = (0.90, 0.89, 0.90, 1); q = cr.elements.new(0.72); q.color = (1.12, 1.08, 1.0, 1)
    def mul(a, b): x = new('ShaderNodeMixRGB'); x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; K.new(a, x.inputs[1]); K.new(b, x.inputs[2]); return x.outputs[0]
    c = mul(mul(base, rp.outputs[0]), ao.outputs[0]); lw = new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.28; pw = new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 3; K.new(lw.outputs[1], pw.inputs[0]); sc = new('ShaderNodeMath'); sc.operation = 'MULTIPLY'; sc.inputs[1].default_value = 0.16; K.new(pw.outputs[0], sc.inputs[0]); ad = new('ShaderNodeMixRGB'); ad.blend_type = 'ADD'; K.new(sc.outputs[0], ad.inputs[0]); K.new(c, ad.inputs[1]); ad.inputs[2].default_value = (1, 0.93, 0.8, 1); em = new('ShaderNodeEmission'); K.new(ad.outputs[0], em.inputs[0]); o = new('ShaderNodeOutputMaterial'); K.new(em.outputs[0], o.inputs[0])
    if ghost:                                  # hidden: only a pale shimmer round the edge
        tr = new('ShaderNodeBsdfTransparent'); mx = new('ShaderNodeMixShader'); e2 = new('ShaderNodeEmission'); e2.inputs[0].default_value = (*rgb('#cfe3ff'), 1); mr = new('ShaderNodeMapRange'); mr.inputs[1].default_value = .25; mr.inputs[2].default_value = 1; mr.inputs[3].default_value = .06; mr.inputs[4].default_value = .75; K.new(lw.outputs[1], mr.inputs[0]); K.new(mr.outputs[0], mx.inputs[0]); K.new(tr.outputs[0], mx.inputs[1]); K.new(e2.outputs[0], mx.inputs[2]); K.new(mx.outputs[0], o.inputs[0]); m.surface_render_method = 'DITHERED'; m.use_backface_culling = True; m.use_backface_culling_shadow = True
    return m

def build(name, parts, face, fix=Matrix(), ghost=False):                  # one mesh for the picture; the game will get the parts
    V, F, C, X, T = [], [], [], [], {}; inv = fix.inverted()
    flat = set()                               # flat things (the shield) get no baked shade: thin layers would smudge it
    for key, p in parts.items():
        n = len(V); T.update({len(F) + i: q for i, q in p.uv.items()}); V += p.v; flat |= set(range(n, len(V))) if key in ('shield', 'beard') else set(); F += [[i + n for i in q] for q in p.f]; C += p.c; X += p.tex
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.update(); tree = BVHTree.FromPolygons(V, F); nor = [v.normal.copy() for v in me.vertices]
    dirs = [Vector((cos(i * 2.39996) * math.sqrt(1 - z * z), sin(i * 2.39996) * math.sqrt(1 - z * z), z)) for i in range(72) for z in [1 - 2 * (i + 0.5) / 72]]; ao = []
    for i, (p, q) in enumerate(zip(V, nor)):
        if i in flat: ao.append(.92); continue
        hit = tot = 0
        for d in dirs:
            w = d.dot(q)
            if w <= 0.05: continue
            tot += w; loc = tree.ray_cast(p + q * 0.012, d, 0.55)
            if loc[0] is not None: hit += w * (1 - loc[3] / 0.55)
            elif d.z < 0 and p.z < 0.5: hit += w * 0.35 * (1 - p.z / 0.5)
        ao.append(1 - 0.85 * hit / max(tot, 1e-6))
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); aoc = me.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER'); fc = me.color_attributes.new('Face', 'FLOAT_COLOR', 'CORNER'); uv = me.uv_layers.new(name='UVMap')
    for po in me.polygons:
        po.use_smooth = True
        for kk, li in enumerate(po.loop_indices):
            vi = me.loops[li].vertex_index; a = ao[vi]; p = inv @ V[vi]; col.data[li].color = (*C[po.index], 1); aoc.data[li].color = (a, a * a ** 0.25, a * a ** 0.1, 1); f = 1.0 if X[po.index] and po.normal.y < -0.15 else 0.0; fc.data[li].color = (f, f, f, 1); f = 1.0 if po.index in T else f; fc.data[li].color = (f, f, f, 1); uv.data[li].uv = T[po.index][kk] if po.index in T else (max(.001, min(.999, p.x / 0.9 / 1.2 + 0.5)) / 5, (p.z - 1.505) / 0.9 / 1.06 + 0.5)
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); me.materials.append(material(face, ghost)); tris = sum(len(q) - 2 for q in F); return ob, tris

def stage(w, h, bg='#8d97a3'):
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] or bpy.app.version[0] >= 5 else 'BLENDER_EEVEE_NEXT'
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.view_settings.view_transform = 'Standard'; sc.eevee.taa_render_samples = 32; sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; b = sc.world.node_tree.nodes.get('Background')
    b.inputs[0].default_value = (*rgb(bg), 1); b.inputs[1].default_value = 0.35
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 2.6; s.angle = 0.12; o = bpy.data.objects.new('sun', s); o.rotation_euler = (0.75, 0.25, -0.55); bpy.context.collection.objects.link(o)
    g = bpy.data.meshes.new('floor'); g.from_pydata([(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [], [[0, 1, 2, 3]]); go = bpy.data.objects.new('floor', g); bpy.context.collection.objects.link(go); m = bpy.data.materials.new('floor'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*rgb(bg), 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; g.materials.append(m); return sc
def shoot(sc, path, pos, look, ortho=None, fov=28):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = pos; o.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    else: c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov)
    c.clip_end = 500; sc.camera = o; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
def wipe():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)

LOOKS = [dict(skin='#f0b48c', shirt='#3a7bd5', pants='#39414f', shoe='#d64545', hair='#4a2c1a', eye='#6b3d1e'), dict(skin='#8a5534', shirt='#e8a13a', pants='#2f3a5a', shoe='#f2efe6', hair='#1d1716', eye='#4a2a16', trim='#c9443a'), dict(skin='#f6cba6', shirt='#4c9a62', pants='#5a4636', shoe='#2b2f38', hair='#c9782e', eye='#3b7a5a'), dict(skin='#c98a5c', shirt='#c23b4e', pants='#2b2f38', shoe='#4aa3c9', hair='#2a1d1a', eye='#3a2418'), dict(skin='#f0b48c', shirt='#7a55b5', pants='#46505f', shoe='#e8a13a', hair='#e6bd5a', eye='#3f6fa8')]
ZED = [dict(skin='#7fae55', shirt='#6d6a78', pants='#3c4252', shoe='#4a3a30', hair='#3a3026', eye='#ffe23a', zombie=1, reach=1.25, arm=.08), dict(skin='#92b866', shirt='#8c4a42', pants='#4a4438', shoe='#2b2f38', hair='#5a4630', eye='#ffe23a', zombie=1, reach=1.35, arm=.08), dict(skin='#6f9c5a', shirt='#4d6a80', pants='#54483a', shoe='#39323a', hair='#26201e', eye='#ffe23a', zombie=1, reach=1.15, arm=.08)]
TANK = dict(kind='tank', zombie=1, skin='#4f8a45', shirt='#39443a', pants='#5a4a3a', shoe='#2b2622', hair='#26201e', eye='#ffe23a', reach=.30); STUN = dict(TANK, out=1, dazed=1, reach=.02)
BOOM = dict(kind='boomer', zombie=1, skin='#8bb54e', shirt='#d9a21b', pants='#4a3a2a', shoe='#2b2622', hair='#5a2a1a', eye='#ffe23a', reachR=1.25, reachL=-.55, arm=.06, legL=.95, legR=-.18); BOOMSPIN = dict(BOOM, spin=1, reachL=1.25, arm=.02, legL=0, legR=0)
NOOD = dict(kind='noodle', zombie=1, skin='#76c25a', shirt='#8a4f9e', pants='#3f5a7a', shoe='#e8e2d4', hair='#4a3326', eye='#ffe23a', reachR=1.25, reachL=1.0, arm=.06, gripR=1.35)
SPIT = dict(kind='spitter', zombie=1, skin='#6fae78', shirt='#3f7f4a', pants='#3a3a44', shoe='#b8443a', hair='#2c2422', eye='#ffe23a', reach=1.25, arm=.06, ball=(0, -.52, .90)); SPITTHROW = dict(SPIT, reachR=2.4, armR=1.25, reachL=1.3, ball=(.80, -.17, 1.47), legL=.5, legR=-.35)
SHLD = dict(kind='shield', zombie=1, skin='#5fae52', shirt='#5f6f86', pants='#3d3a4a', shoe='#2b2622', hair='#5a4a3a', eye='#ffe23a', reach=1.25, arm=.16)
SAPP = dict(kind='sapper', zombie=1, skin='#8fae52', shirt='#8a7a3a', pants='#5e5228', shoe='#3a2a12', hair='#3a3026', eye='#ffe23a', reachR=1.25, reachL=.35, arm=.10, gripR=1.15)
FAST = dict(kind='fast', zombie=1, skin='#a9cf4c', shirt='#e8d23a', pants='#2f4a7a', shorts=1, shoe='#ff5a4a', hair='#3a2a1c', eye='#ffe23a', reach=-1.05, arm=.20, legL=1.05, legR=-.95, lean=.80, headback=.62, size=.92)
DEMON = dict(kind='demon', zombie=1, skin='#c84a42', shirt='#2a1c26', pants='#1f1820', shoe='#120d12', trim='#8a2a4a', hair='#1c1416', eye='#ffe23a', ink='#3a0d12', fangs=1, reachR=1.35, reachL=1.0, arm=.22, gripL=1.15, gripR=1.15, size=1.06)
JACK = dict(kind='jack', zombie=1, skin='#7fa86a', shirt='#f2ead8', vest='#5a3324', pants='#2e3148', shoe='#3a2a1a', trim='#f2ead8', hair='#2a1a14', eye='#ffe23a', patch=1, beard=1, reachR=.9, reachL=-.3, armR=.5, armL=1.15, legL=.60, legR=-.20, tilt=.26, lean=.10, size=1.42)
JACK2 = dict(JACK, reachR=-.2, reachL=1.0, armR=1.2, armL=.45, legL=-.35, legR=.50, tilt=-.28, lean=.16)      # the other half of the stumble
JACKSTUN = dict(JACK, out=1, dazed=1, reachR=0, reachL=0, armR=.30, armL=.30, legL=0, legR=0, tilt=0, lean=0)
BFZ = dict(kind='bfz', gut=1, zombie=1, skin='#4f8a3a', shirt='#7a4a30', pants='#2d3350', shoe='#1f1a18', hair='#2a1f18', eye='#ffdd33', reach=1.0, arm=.20, size=2.5)
OZHUMAN = dict(skin='#f0b48c', shirt='#3b7be0', pants='#33405c', shoe='#e6e1d6', hair='#6a3f22', eye='#6b3d1e')
OZ = dict(OZHUMAN, kind='oz', zombie=1, skin='#7fd45a', fangs=1, reachR=1.55, reachL=1.25, arm=.30, legL=.75, legR=-.65, lean=.30, headback=.24)
MOD = dict(kind='mod', zombie=1, stripes=1, skin='#8fcf6a', shirt='#1c1c22', trim='#f4f4f4', pants='#1c1c22', shoe='#2a2a30', hair='#3a2a1e', eye='#ffe23a', reachR=.15, armR=2.40, reachL=.15, armL=.55, gripR=1.12, size=1.5)
ZENA = dict(kind='zena', zombie=1, skin='#8fcf6a', shirt='#8a3cff', pants='#4f7fbf', shorts=1, wrist='#f4f4f4', shoe='#f4f4f4', hair='#3a2a1e', eye='#ffe23a', reachR=.20, armR=2.35, reachL=.9, armL=.45, gripR=1.15, gripL=1.15, size=1.5)
ZENACHARGE = dict(ZENA, reachR=1.1, armR=.35, reachL=-.7, armL=.35, legL=.95, legR=-.80, lean=.55, headback=.42); ZENAGHOST = dict(ZENACHARGE, ghost=1)
DEAN = dict(kind='dean', zombie=1, skin='#8fcf6a', shirt='#2a2348', trim='#f4f4f4', pants='#1a1530', shoe='#15121c', hair='#b9bcc6', eye='#ffe23a', glasses=1, reachR=1.45, armR=.12, reachL=1.25, armL=.10, size=1.9)
ZANTA = dict(kind='zanta', zombie=1, skin='#8fcf6a', shirt='#c8102e', trim='#f6f3ec', pants='#a30f27', shoe='#1c1a1f', hair='#f4f1ea', eye='#ffe23a', wrist='#f6f3ec', beard=1, reachR=1.35, reachL=1.05, arm=.22, legL=.3, legR=-.2, size=1.9)
MALL = dict(kind='mallsanta', gut=1, zombie=1, skin='#7dbb5a', shirt='#c8102e', cuff='#f6f3ec', pants='#a30f27', shoe='#1c1a1f', hair='#f4f1ea', eye='#ffe23a', beard=1, reachR=1.45, reachL=.35, arm=.22, size=2.4)
COOKIE = dict(kind='cookie', zombie=1, cookie=1, skin='#c07f35', shirt='#c07f35', trim='#ffffff', pants='#b57530', shoe='#b57530', hair='#ffffff', eye='#ffffff', wrist='#ffffff', reachR=.9, reachL=-.9, arm=.5, legL=.75, legR=-.65, lean=.16, headback=.12, size=1.5)
KRAMP = dict(kind='krampus', zombie=1, skin='#7a4440', shirt='#3a2826', trim='#2a1c1c', pants='#3a2826', shoe='#17120f', hair='#2a1c1c', eye='#ffe23a', ink='#1c0d0d', fangs=1, reachR=1.4, reachL=1.0, arm=.28, legL=.4, legR=-.3, size=1.7)
CART = dict(kind='cart', zombie=1, skin='#8fcf6a', shirt='#7d95b5', trim='#1b2436', pants='#1b2436', shoe='#15151b', hair='#4a3426', eye='#ffe23a', reach=1.15, arm=.02, legL=1.35, legR=1.35)
CAUGHT = dict(LOOKS[2], armL=2.35, armR=2.35, reach=0, legL=0, size=1.1)
PLAYERS = [
    (dict(LOOKS[0], kind='survivor', reachR=.35, reachL=-.25), 'swept'),
    (dict(kind='ninja', skin='#e0a87c', mask='#2a2e3d', shirt='#33384a', trim='#15151f', pants='#20222e', shoe='#15151f', long='#33384a', hair='#1c1716', armR=2.3, reachL=.7, armL=.5), None),
    (dict(kind='sniper', skin='#c98a5c', shirt='#6f8a50', trim='#4a5a34', pants='#4a5636', shoe='#3a2f22', long='#6f8a50', hair='#3a2418', paint='#35482a', reachR=1.0, reachL=.2), None),
    (dict(kind='engineer', skin='#8a5534', shirt='#5c80b8', trim='#e9edf2', pants='#3b4a63', shoe='#8a5a30', glove='#d9b06a', hair='#1d1716', reachR=1.25, reachL=.1, armR=.10), None),
    (dict(kind='invictus', skin='#f0b48c', shirt='#ff7a1a', sleeve='#8fd3ff', trim='#8fd3ff', pants='#2a3a52', shoe='#1f2430', wrist='#8fd3ff', hair='#6a3f22', reachR=.9, armR=.35, reachL=.1, armL=.5), None),
    (dict(kind='ddw', skin='#f0c49a', shirt='#7a3bb8', trim='#55257f', pants='#3a2a52', shoe='#4a2f1c', wrist='#ff8a1c', hair='#8f4c26', reachR=1.25, armR=.12, reachL=.1, armL=.42), None),
    (dict(kind='ofd', skin='#f6cba6', shirt='#8fd3ff', trim='#ffffff', pants='#2a3a52', shoe='#ff7a1a', long='#8fd3ff', hair='#e6bd5a', visor=1, reachR=1.0, reachL=-.9, armR=.25, armL=.35, legL=.7, legR=-.6, lean=.14, headback=.12), 'spiky')]
B0 = [dict(skin=a, hair=b, pants=c, shoe=d) for a, b, c, d in (('#f0b48c', '#4a2c1a', '#39414f', '#f2efe6'), ('#8a5534', '#1d1716', '#5a6f94', '#2b2f38'), ('#f6cba6', '#c79a4a', '#33405c', '#4aa3c9'), ('#c98a5c', '#2a1d1a', '#6b5a44', '#f2efe6'), ('#e0a87c', '#5a3422', '#2b2f38', '#8a5a30'), ('#5f3a24', '#17120f', '#46505f', '#d64545'), ('#f0c49a', '#7a4326', '#4f6790', '#3a2f22'), ('#d9a071', '#3a2418', '#3a4a3a', '#e6e1d6'))]
HEADS = [(dict(B0[0], **T('#4f6f9f'), shades=()), 'swept'), (dict(B0[1], **T('#d9d2c2'), specs=('#3a2a22', '#fff', 2.3)), 'curly'), (dict(B0[2], **T('#a8b4c4'), hat=('ball', '#2f6f5a', '#e9e4d6')), 'swept'), (dict(B0[3], **T('#7f4a5a'), hat=('beret', '#a3243b', None)), 'long'), (dict(B0[4], **T('#8a9a6a'), hat=('wide', '#cdb98a', '#6a4a30')), 'long'), (dict(B0[5], **T('#4a5a78'), hat=('cowboy', '#8a5a34', '#2f2018')), 'curly')]
CLOTHES = [(dict(B0[0], **T('#2f5fa8', art='dart', ac='#5aa8f0', ae='#ffffff', back='Z13', h=.17)), 'swept'), (dict(B0[1], **T('#7a4fc0', pat='tiedye', c2='#f0d24a', c3='#3fb8c8')), 'curly'),
    (dict(B0[2], **J(('#5b7fb0', '#3f5f8c', '#d8c8a0'), '#f2efe6', dict(tex='denim'), art='sun', ac='#e05a4a', ae='#f0c84a', az=.86)), 'pony'), (dict(B0[3], **J(('#2f4f8f', '#f2efe6', '#f2efe6', '#e9e2d0'), '#b8323f', dict(tex='knit', back='Z13', h=.17, ac='#f2efe6'), pat='stripe', c2='#f2efe6')), 'spiky'),
    (dict(B0[4], **Vs(('#3f7b5a', '#2a4a38', '#e0d8c0'), '#b8453f', dict(tex='quilt'), pat='plaid', c2='#2a2a34', c3='#f0e0b0')), 'long'), (dict(B0[5], **Vs(('#6f6a58', '#4a463a', '#1f1e1a'), '#3a3f38', dict(tex='denim'), pat='camo', c2='#5f6b4a', c3='#8a8468')), 'curly'),
    (dict(B0[6], **TJ('#b8242f', '13', '#f4f1e6', ac='#f4f1e6', ae='#1f1a22')), 'spiky'), (dict(B0[7], **TJ('#1f6f7a', '07', '#f0c84a', pat='pin', c2='#2f8490', ac='#f0c84a', ae='#0f3038')), 'pony')]
PCAMO = dict(pat='camo', c2='#5a2f96', c3='#c3a2ee', c4='#2a1846')     # purple camo turns up now and then
CLOTHES += [(dict(B0[1], **J(('#8a55cf', '#3a2166', '#1f1430'), '#e9e4d6', PCAMO)), 'long'), (dict(B0[7], **T('#8a55cf', **PCAMO)), 'swept')]
SEVEN = [(dict(LOOKS[0], **T('#3a7bd5', art='dart', ac='#bfe0ff', ae='#ffffff', back='HvZ', h=.14), pack='#5d7a4a'), 'swept'),
    (dict(B0[4], **J(('#2b2e38', '#15161c', '#c8102e'), '#c8102e', dict(tex='leather')), pants='#20222e', shoe='#15151f', hat=('ball', '#22252e', '#c8102e'), shades=(), sock=1, armR=2.3), 'swept'),
    (dict(B0[3], **J(('#5f7048', '#3f4a32', '#23281c'), '#c9c2a4', dict(pat='camo', c2='#7f8a5c', c3='#3f4a32', c4='#8a7a52')), pants='#4a5636', hat=('wide', '#6f8050', '#35482a')), 'long'),
    (dict(B0[1], **Vs(('#b0905a', '#7a5f38', '#3a2f22'), '#3f6fa8', dict(tex='denim'), pat='plaid', c2='#24406a', c3='#e9e4d6'), shoe='#8a5a30', hat=('ball', '#f2c230', '#c4981f'), specs=('#1b1718', '#fff', 3.2)), 'curly'),
    (dict(B0[0], **T('#ff7a1a', art='v', ac='#ffffff', back='1', h=.2), sleeve='#8fd3ff', trim='#8fd3ff', pants='#2a3a52', wrist='#8fd3ff', shades=('#e9eef4', '#2f6f9f', 3)), 'spiky'),
    (dict(B0[6], **J(('#6a33a3', '#4e2180', '#ff8a1c'), '#e9dcf6', dict(tex='leather', back='bolt', ac='#ff8a1c')), pants='#3a2a52', hat=('cowboy', '#4e2a6a', '#e9dcf6'), whiskers=1), 'swept'),
    (dict(B0[2], **TJ('#7cc4f0', '01', '#ff7a1a', ac='#ffffff', ae='#22406a'), pants='#2a3a52', shoe='#ff7a1a', hat=('back', '#f2f5f8', '#5aa8d8'), shades=('#22304a', '#22304a', 3.4)), 'swept')]
STYLES = ['swept', 'spiky', 'pony', 'long', 'curly']
def place(L, x, y, turn, style, tag):          # humans: arm bandana. Zombies: headband, off while they are out
    kind = L.get('kind'); big = kind in ('tank', 'bfz', 'mallsanta'); ps = {'b': rum()} if kind == 'rum' else tank(L) if big else human(L); fix = TANKHEAD if big else Matrix(); z = L.get('zombie') and not L.get('out')
    if style: ps['hair'] = hair(style, L['hair'], z, L.get('hat'))
    if z and kind not in ('sapper', 'zena', 'zanta', 'mallsanta', 'cart'): ps['band'] = headband(1.14 if style else 1.06)
    if kind == 'boomer': ps['staff'] = staff(L.get('spin'))
    if kind == 'noodle': ps['noodle'] = noodle()
    if kind == 'spitter' and L.get('ball'): ps['ball'] = dodgeball(L['ball'])
    if kind == 'shield': ps['shield'] = shield()
    if kind == 'sapper': ps['hat'] = hardhat(); ps['kit'] = sapkit()
    if L.get('hat'): ps['under'] = under(L['hair']); ps['cap'] = HATS[L['hat'][0]](*L['hat'][1:])
    if 'shades' in L: ps['specs'] = specs(True, *L['shades'])
    if 'specs' in L: ps['specs'] = specs(False, *L['specs'])
    if L.get('team'): ps['shell'] = teamVest()
    elif L.get('jacket'): ps['shell'] = shell(L['jacket'], 'jacket')
    if L.get('waist') and not L.get('team'): ps['shell'] = shell(L['waist'], 'vest')
    if L.get('piping'): ps['pipe'] = jerseyTrim(L['piping'])
    for i, g in enumerate(L.get('guns', ())): ps['gun%d' % i] = blaster(g, L, 'RL'[i])
    if L.get('whiskers'): ps['beard'] = beard(L['hair'], 1.0)
    if L.get('pack'): ps['pack'] = backpack(L['pack'])
    if L.get('sock'): ps['sock'] = sock(Matrix.Translation((.64, .02, 1.42)))
    if kind == 'survivor': ps['kit'] = backpack('#5d7a4a')
    if kind == 'ninja': ps['kit'] = ninjaKit(); ps['sock'] = sock(Matrix.Translation((.64, .02, 1.42)))
    if kind == 'sniper': ps['hair'] = under(L['hair']); ps['hat'] = boonie(); ps['kit'] = scopeKit()
    if kind == 'engineer': ps['hair'] = under(L['hair']); ps['hat'] = engHat(); ps['kit'] = engKit()
    if kind == 'invictus': ps['hat'] = invHelm(); ps['kit'] = armour('#ff7a1a', '#cfd6df', '#f4f9ff')
    if kind == 'ddw':
        ps['kit'] = ddwKit(); ps['butter'] = butter()
        for k in ps:
            if k != 'head': ps[k].move(Matrix.Diagonal((1.20, 1.16, 1, 1)))      # heavy: broader, not taller
        ps['hair'] = under(L['hair']); ps['hat'] = beanie('#7a3bb8', '#e9dcf6'); ps['beard'] = beard(L['hair'], 1.2)
    if kind == 'ofd': ps['kit'] = ofdKit(); ps['hat'] = headset()
    if kind == 'dean': ps['kit'] = deanKit(); ps['hat'] = gradCap(); ps['beard'] = beard(L['hair'], 1, False)
    if kind == 'zanta': ps['kit'] = santaSuit(); ps['hat'] = santaHat(); ps['beard'] = beard(L['hair'], 1.35)
    if kind == 'mallsanta': ps['kit'] = santaSuit(True); ps['hat'] = santaHat(); ps['beard'] = beard(L['hair'], 1.1).move(HEADM @ Matrix.Translation((.05, -.05, -.16)) @ Euler((0, .20, 0)).to_matrix().to_4x4() @ HEADM.inverted()); ps['bell'] = bell().move(Matrix.Translation((.77, -.80, .68)))      # a fake beard, slipped
    if kind == 'cookie':
        ps['kit'], ps['beard'] = icing()
        for k in ps: ps[k].move(Matrix.Diagonal((1.06, .74, 1, 1)))
    if kind == 'krampus': ps['horns'], ps['kit'] = krampKit()
    if kind == 'cart':
        ps['hat'] = cap('#1f3a6a', True); ps['kit'] = badge(); ps['beard'] = beard(L['hair'], 1, False); fix = Matrix.Translation((0, .10, .56)) @ Matrix.Scale(1.25, 4)
        for k in ps: ps[k].move(fix)
        ps['cart'] = golfcart()
    if kind == 'bfz': ps['noodles'] = bigNoodles()
    if kind == 'zena': ps['hat'] = cap('#2a7de1')
    if kind == 'mod': ps['whistle'] = whistle()
    if L.get('rum'): ps['rum'] = rum(*L['rum'])
    if kind == 'fast': ps['bib'] = bib()
    if kind == 'demon': ps['horns'] = horns(); ps['tail'] = devilTail()
    if kind == 'jack': ps['beard'] = beard(L['hair']); ps['kit'] = pirate()
    if L.get('lean') or L.get('tilt'):         # lean from the hips, legs stay; the head can look up again
        hip = Matrix.Translation((0, 0, .5)); nk = Matrix.Translation((0, 0, 1.08)); body = hip @ Euler((L.get('lean', 0), L.get('tilt', 0), 0)).to_matrix().to_4x4() @ hip.inverted(); fix = body @ nk @ Euler((-L.get('headback', 0), -.6 * L.get('tilt', 0), 0)).to_matrix().to_4x4() @ nk.inverted()
        for k in ps: ps[k].move(fix if k in ('head', 'hair', 'band', 'horns', 'beard', 'hat', 'whistle', 'cap', 'specs', 'under') else Matrix() if k.startswith('leg') else body)
    if big: [ps[k].move(fix) for k in ('head', 'hair', 'band', 'hat', 'beard') if k in ps]
    ob, n = build(tag, ps, faceTexture('face' + tag, L), fix, L.get('ghost')); ob.scale = [1.62 if kind == 'tank' else L.get('size', 1)] * 3; ob.location = (x, y, 0); ob.rotation_euler = (0, 0, turn); return n
if __name__ == '__main__':
    what = sys.argv[sys.argv.index('--') + 1]; T = [0, -0.65, -pi / 2, pi]; wipe(); out = os.path.join(OUT, 'v14_%s.png' % what)
    if what == 'hair':                         # five styles, seen from the front and from behind
        sc = stage(2000, 1180); n = [place(LOOKS[i], i * 1.75, 0, -0.45, st, 'a%d' % i) for i, st in enumerate(STYLES)]; [place(LOOKS[i], i * 1.75, 5.6, pi - 0.55, st, 'b%d' % i) for i, st in enumerate(STYLES)]; shoot(sc, out, (3.5, -20, 12.5), (3.5, 2.8, 1.0), 9.0); print('TRIS', n)
    elif what in ('human', 'zombie'):
        sc = stage(2000, 860); n = [place((ZED if what == 'zombie' else LOOKS)[0] if not (what == 'zombie' and i > 1) else dict(ZED[0], out=1, reach=0, arm=.3), i * 1.75, 0, r, 'swept', 'a%d' % i) for i, r in enumerate([0, pi, 0, pi] if what == 'zombie' else T)][0]; shoot(sc, out, (2.625, -20, 5.2), (2.625, 0, 1.08), 7.0); print('TRIS', what, n)
    elif what == 'tank':                       # a normal zombie for size, then front, half turn, back, stunned
        sc = stage(2000, 860); n = [place(L, x, 0, t, st, 'a%d' % i) for i, (L, x, t, st) in enumerate([(ZED[0], 0, 0, 'swept'), (TANK, 2.35, 0, None), (TANK, 5.05, -.65, None), (TANK, 7.75, pi, None), (STUN, 10.45, 0, None)])]; shoot(sc, out, (5.4, -28, 7), (5.4, 0, 1.75), 14.2); print('TRIS', what, n)
    elif what == 'boomer':
        sc = stage(2000, 860); n = [place(L, x, 0, t, 'spiky', 'a%d' % i) for i, (L, x, t) in enumerate([(BOOM, 0, 0), (BOOM, 1.9, -.7), (BOOM, 3.9, -pi / 2), (BOOM, 5.8, pi), (BOOMSPIN, 7.9, 0)])]; shoot(sc, out, (4.6, -28, 7), (4.6, 0, 1.45), 11.4); print('TRIS', what, n)
    elif what == 'four':                       # Noodle, Spitter (carrying, throwing), Shield, Sapper: front row, then from behind
        sc = stage(2000, 1180); C = [(NOOD, 'curly', -.75), (SPIT, 'pony', -.4), (SPITTHROW, 'pony', -.25), (SHLD, 'spiky', -.4), (SAPP, None, -.4)]; n = [place(L, i * 2.05, 0, t, st, 'a%d' % i) for i, (L, st, t) in enumerate(C)]; [place(L, i * 2.05, 5.8, pi - .55, st, 'b%d' % i) for i, (L, st, t) in enumerate(C)]; shoot(sc, out, (3.85, -20, 12.5), (3.85, 2.9, 1.0), 11.0); print('TRIS', what, n)
    elif what == 'fourgame':
        sc = stage(1400, 800, '#6f7f52'); C = [(LOOKS[0], -4.4, -.4, 1.4, 'swept'), (NOOD, -2.2, -.7, -1.2, 'curly'), (SPIT, -1.5, 1.5, -.9, 'pony'), (SPITTHROW, .4, .6, -.6, 'pony'), (SHLD, .6, -1.6, -1.0, 'spiky'), (SHLD, 2.6, 1.7, .3, 'swept'), (SAPP, 2.9, -.7, -.5, None), (ZED[0], 4.6, .8, -.9, 'long')]
        for i, (L, x, y, t, st) in enumerate(C): place(L, x, y, t, st, 'c%d' % i)
        D = 17; shoot(sc, out, (0.1, -cos(0.94) * D, 0.8 + sin(0.94) * D), (0.1, 0, 0.8))
    elif what == 'three':                      # Fast from two sides, Jack stumbling left and right, Jack stunned
        sc = stage(2000, 1180); C = [(FAST, 'swept', -1.15, 0), (FAST, 'spiky', -.35, 2.5), (JACK, 'long', -.30, 5.1), (JACK2, 'long', -.30, 8.1), (JACKSTUN, 'long', -.30, 11.0)]; n = [place(L, x, 0, t, st, 'a%d' % i) for i, (L, st, t, x) in enumerate(C)]; [place(L, x, 6.6, pi - .55, st, 'b%d' % i) for i, (L, st, t, x) in enumerate(C)]; shoot(sc, out, (5.4, -20, 12.5), (5.4, 3.2, 1.25), 14.2); print('TRIS', what, n)
    elif what == 'threegame':                  # one Jack at four moments of a wandering path (yellow dots), and two Fast zombies running straight
        sc = stage(1400, 800, '#6f7f52'); w = lambda x: 1.25 * sin(x * 1.25) + .45 * sin(x * 2.9 + 1) + .9; dot = Part()
        for k in range(46): x = -5.2 + k * .235; v, f = blob(.05, .05, .02, 2, 1); dot.add([p + Vector((x, w(x), .02)) for p in v], f, rgb('#ffd166'))
        me = bpy.data.meshes.new('dots'); me.from_pydata(dot.v, [], dot.f); m = bpy.data.materials.new('dots'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*rgb('#ffd166'), 1); me.materials.append(m); bpy.context.collection.objects.link(bpy.data.objects.new('dots', me))
        for i, x in enumerate((-4.4, -1.6, 1.3, 4.3)): d = (w(x + .05) - w(x - .05)) / .1; place(JACK2 if i % 2 else JACK, x, w(x), math.atan2(d, 1) + pi / 2, 'long', 'j%d' % i)
        for i, (x, y, st) in enumerate([(-3.0, -2.5, 'swept'), (.3, -2.7, 'spiky')]): place(FAST, x, y, pi / 2, st, 'f%d' % i)
        D = 20; shoot(sc, out, (0.0, -.3 - cos(0.94) * D, 0.8 + sin(0.94) * D), (0.0, -.3, 0.8))
    elif what == 'bfz':                        # a normal zombie for size, then front, half turn, back
        sc = stage(2000, 1000); n = [place(L, x, 0, t, st, 'a%d' % i) for i, (L, x, t, st) in enumerate([(ZED[0], -1.6, 0, 'swept'), (BFZ, 4.0, 0, 'spiky'), (BFZ, 12.4, -.65, 'spiky'), (BFZ, 21.0, pi, 'spiky')])]; shoot(sc, out, (11.6, -40, 14), (11.6, 0, 2.9), 29); print('TRIS', what, n)
    elif what == 'bossa':                      # OZ before and after, The Mod, John Zena posing, charging, hidden
        sc = stage(2000, 1080); C = [(OZHUMAN, 'swept', -.35, 0), (OZ, 'swept', -.6, 2.2), (MOD, 'spiky', -.3, 5.0), (ZENA, None, -.3, 8.3), (ZENACHARGE, None, -.7, 11.5), (ZENAGHOST, None, -.7, 14.6)]; n = [place(L, x, 0, t, st, 'a%d' % i) for i, (L, st, t, x) in enumerate(C)]; [place(L, x, 7.0, pi - .5, st, 'b%d' % i) for i, (L, st, t, x) in enumerate(C)]; shoot(sc, out, (7.2, -20, 12.5), (7.2, 3.3, 1.3), 18); print('TRIS', what, n)
    elif what == 'rum':                        # the bottle up close, then a human bringing it to Jack
        sc = stage(1600, 800); n = [place(dict(LOOKS[0], kind='rum', size=2.2), 0, 0, 0, None, 'r'), place(dict(LOOKS[0], reach=1.25, arm=.02, rum=((0, -.50, .62), .85)), 3.2, -.2, .9, 'swept', 'h'), place(dict(JACK, reachR=1.5, reachL=1.5, armR=.45, armL=.45, legL=.2, legR=-.1, tilt=.08), 6.4, .3, -.7, 'long', 'j')]; shoot(sc, out, (3.4, -20, 7), (3.4, 0, 1.35), 9.8); print('TRIS', what, n)
    elif what == 'bossgame':
        sc = stage(1400, 800, '#6f7f52'); C = [(LOOKS[3], -6.2, -2.2, 1.6, 'pony'), (dict(LOOKS[0], kind='rum', size=1), -4.6, -2.8, 0, None), (OZ, -4.4, .6, -1.0, 'swept'), (MOD, -2.0, -1.8, -.4, 'spiky'), (ZENA, 1.0, -2.2, -.3, None), (BFZ, 1.6, 2.6, -.5, 'spiky'), (ZENAGHOST, 4.3, -2.0, -.9, None), (ZED[0], 5.8, .8, -.9, 'curly')]
        for i, (L, x, y, t, st) in enumerate(C): place(L, x, y, t, st, 'c%d' % i)
        D = 24; shoot(sc, out, (0.0, .4 - cos(0.94) * D, 1.0 + sin(0.94) * D), (0.0, .4, 1.0))
    elif what == 'lasta':                      # The Dean, Zanta, Mall Santa; a normal zombie for size
        sc = stage(2000, 1180); C = [(ZED[0], 'swept', -.35, -.6), (DEAN, None, -.35, 2.4), (ZANTA, None, -.35, 6.4), (MALL, None, -.4, 11.4)]; n = [place(L, x, 0, t, st, 'a%d' % i) for i, (L, st, t, x) in enumerate(C)]; [place(L, x, 10.5, pi - .5, st, 'b%d' % i) for i, (L, st, t, x) in enumerate(C)]; shoot(sc, out, (6.2, -24, 15), (6.2, 5.2, 2.0), 18.5); print('TRIS', what, n)
    elif what == 'lastb':                      # Gingerbread Man in his three sizes, Krampus
        sc = stage(2000, 1080); C = [(COOKIE, None, -.35, 0), (dict(COOKIE, size=1, reachR=-.9, reachL=.9, legL=-.65, legR=.75), None, -.5, 2.6), (dict(COOKIE, size=.75), None, -.3, 4.4), (KRAMP, 'long', -.4, 7.6), (dict(KRAMP, reachR=.6, reachL=1.3), 'long', .7, 11.4)]; n = [place(L, x, 0, t, st, 'a%d' % i) for i, (L, st, t, x) in enumerate(C)]; [place(L, x, 7.6, pi - .5, st, 'b%d' % i) for i, (L, st, t, x) in enumerate(C)]; shoot(sc, out, (5.4, -20, 12.5), (5.4, 3.6, 1.5), 16.5); print('TRIS', what, n)
    elif what == 'cart':
        sc = stage(2000, 900); n = []
        for i, (x, t) in enumerate([(0, -.75), (6.0, pi / 2 + .25), (11.8, pi - .6)]):
            n.append(place(CART, x, 0, t, None, 'c%d' % i))
            if i: place(CAUGHT, x + -sin(t) * 1.34, cos(t) * 1.34, t + pi + (.3 if i == 1 else -.2), 'pony', 'v%d' % i); bpy.data.objects['v%d' % i].location.z = .9
        shoot(sc, out, (5.9, -28, 14), (5.9, 0, 1.7), 18); print('TRIS', what, n)
    elif what == 'lastgame':
        sc = stage(1400, 800, '#6f7f52'); C = [(LOOKS[3], -8.2, -2.6, 1.6, 'pony'), (DEAN, -6.0, .8, .3, None), (ZANTA, -2.6, 2.6, -.3, None), (MALL, 1.8, 3.4, -.3, None), (COOKIE, -4.4, -3.0, -.9, None), (dict(COOKIE, size=1), -2.6, -3.6, -1.1, None), (dict(COOKIE, size=.75), -1.3, -2.8, -1.0, None), (KRAMP, 1.6, -2.4, -.5, 'long'), (CART, 6.4, -.6, -.9, None)]
        for i, (L, x, y, t, st) in enumerate(C): place(L, x, y, t, st, 'c%d' % i)
        place(CAUGHT, 6.4 + sin(.9) * 1.34, -.6 + cos(.9) * 1.34, -.9 + pi, 'long', 'vv'); bpy.data.objects['vv'].location.z = .9
        D = 30; shoot(sc, out, (0.0, .4 - cos(0.94) * D, 1.0 + sin(0.94) * D), (0.0, .4, 1.0))
    elif what == 'players':
        sc = stage(2100, 1080); n = [place(L, i * 1.95, 0, -.32, st, 'a%d' % i) for i, (L, st) in enumerate(PLAYERS)]; [place(L, i * 1.95, 5.8, pi - .55, st, 'b%d' % i) for i, (L, st) in enumerate(PLAYERS)]; shoot(sc, out, (5.85, -20, 12.5), (5.85, 2.9, 1.0), 13.6); print('TRIS', what, n)
    elif what == 'playersgame':
        sc = stage(1400, 800, '#6f7f52'); P = [(-4.4, .9, .5), (-3.2, -1.5, -.3), (-1.7, .9, -.5), (-.4, -1.5, .3), (1.2, .9, -.2), (2.4, -1.5, -.5), (3.9, .7, .7)]
        for i, ((L, st), (x, y, t)) in enumerate(zip(PLAYERS, P)): place(L, x, y, t, st, 'c%d' % i)
        place(ZED[0], 5.3, -1.3, -1.0, 'curly', 'z'); D = 17; shoot(sc, out, (0.3, -cos(0.94) * D, 0.8 + sin(0.94) * D), (0.3, 0, 0.8))
    elif what in ('heads', 'clothes', 'seven', 'guns', 'teams', 'xmas'):
        ids = ['jolt', 'outlaw', 'stryfe', 'fdl3', 'proton', 'moab', 'meowser', 'seagull']; bare = lambda L: {k: v for k, v in L.items() if k not in ('hat',)}
        G = dict(heads=HEADS, clothes=CLOTHES, seven=SEVEN, guns=[(armed(CLOTHES[i][0], g), CLOTHES[i][1]) for i, g in enumerate(ids)] + [(armed(SEVEN[6][0], 'meowser', 'meowser'), 'swept')],
            teams=[(armed(team(L, 'red' if i < 4 else 'blue', n), 'meowser' if i % 2 else 'seagull'), st) for i, ((L, st), n) in enumerate(zip([HEADS[2], CLOTHES[3], CLOTHES[7], SEVEN[5], SEVEN[6], CLOTHES[8], HEADS[3], CLOTHES[1]], ['1', '4', '7', '13', '2', '5', '8', '10']))],
            xmas=[(dict(L, hat=('santa', None, None)), st) for L, st in SEVEN])[what]; k = len(G); W = 2.6 if what == 'guns' else 1.95; w = (k - 1) * W; sc = stage(300 * k, 1080 if what != 'guns' else 840); n = [place(L, i * W, 0, -.32, st, 'a%d' % i) for i, (L, st) in enumerate(G)]; [place(L, i * W, 5.8, 1.25 if what == 'guns' else pi - .45, st, 'b%d' % i) for i, (L, st) in enumerate(G)]; shoot(sc, out, (w / 2, -20, 12.5), (w / 2 + (.5 if what == 'guns' else 0), 2.9, 1.0), W * k); print('TRIS', what, n)
    elif what == 'squad':                      # one crowd from the game camera, zombies among them
        sc = stage(1500, 800, '#6f7f52'); R = random.Random(3); G = SEVEN[1:] + HEADS[2:] + CLOTHES[1:]; G = [CLOTHES[-2]] + G[:14] + [CLOTHES[-1]]; AR = ['jolt', 'outlaw', 'stryfe', 'fdl3', 'meowser', 'seagull', 'proton']; G = [(L if L.get('sock') else armed(L, AR[i % 7]), st) for i, (L, st) in enumerate(G)] if '+' in sys.argv else G
        for i, (L, st) in enumerate(G): place(L, -6.2 + (i % 8) * 1.75 + R.uniform(-.2, .2), 1.9 - (i // 8) * 2.6 + R.uniform(-.3, .3), R.uniform(-.9, .9), st, 'c%d' % i)
        for i in range(3): place(ZED[i], -3.6 + i * 3.6, -3.1, pi + R.uniform(-.5, .5) if i == 1 else R.uniform(-.6, .6), ['swept', 'curly', 'long'][i], 'z%d' % i)
        D = 20; shoot(sc, out, (0, -.5 - cos(0.94) * D, 0.8 + sin(0.94) * D), (0, -.5, 0.8))
    elif what == 'duo':
        sc = stage(1400, 800, '#6f7f52'); C = [(LOOKS[0], -4.6, -.6, 1.3, 'swept'), (LOOKS[3], -4.0, 1.6, 1.0, 'pony'), (ZED[1], -1.9, 1.9, -1.2, 'spiky'), (TANK, -1.6, -.6, -1.3, None), (STUN, 1.4, .9, -.3, None), (BOOMSPIN, 3.7, -1.5, -.4, 'spiky'), (BOOM, 3.1, 2.3, -.5, 'spiky'), (ZED[0], 4.6, 1.9, -.9, 'long')]
        for i, (L, x, y, t, st) in enumerate(C): place(L, x, y, t, st, 'c%d' % i)
        D = 20; shoot(sc, out, (0.3, -cos(0.94) * D, 0.8 + sin(0.94) * D), (0.3, 0, 0.8))
    else:                                      # the game's own camera angle
        sc = stage(1400, 800, '#6f7f52'); C = [(LOOKS[0], -2.9, 0.9, 0.5, 'swept'), (LOOKS[1], -1.5, -0.6, -0.4, 'curly'), (LOOKS[2], -0.2, 1.1, 2.6, 'long'), (LOOKS[4], -3.0, -1.2, 1.2, 'pony'), (ZED[0], 1.2, -0.7, -0.5, 'swept'), (ZED[1], 2.0, 1.1, -1.2, 'spiky'), (dict(ZED[2], out=1, reach=0, arm=.3), 3.2, -0.5, 0.3, 'curly')]
        for i, (L, x, y, r, st) in enumerate(C): place(L, x, y, r, st, 'c%d' % i)
        D = 13; shoot(sc, out, (0.2, -cos(0.94) * D, 0.8 + sin(0.94) * D), (0.2, 0, 0.8))
