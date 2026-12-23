# Approved chibi models -> world3d-models.js (light meshes cut into rigid parts + one shared picture for faces and cloth).
#   bash art/export-models.sh      (four Blenders side by side, each a share of the characters, then one joins them)
# Every part is stored around its own joint in the game's axes: front = +x, up = +y, right = +z, 1 unit = 1 Blender unit.
import sys, os, math, json, base64, struct, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np
import chibi as c
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree
from math import sin, cos, pi

# ---- lighter: fewer steps in every basic shape (the outlines stay the approved ones)
_blob, _tube, _strand, _pipe, _melt, _curtain = c.blob, c.tube, c.strand, c.pipe, c.melt, c.curtain
NB = {1: 1, 2: 2, 3: 2, 4: 3, 5: 3, 6: 4}
c.blob = lambda a, b, d, e=2.4, n=6, bend=None: _blob(a, b, d, e, NB.get(n, n), bend)
c.tube = lambda R, seg=10, e=2.4, caps=True: _tube(R, {18: 12, 16: 12, 14: 10, 12: 8, 10: 8, 8: 7, 6: 5}.get(seg, seg), e, caps)
c.strand = lambda p, w, flat=.6, seg=8, steps=10, tip=.25: _strand(p, w, flat, 8 if melting else 4, steps if melting else max(2, (steps + 1) // 2), tip)
c.pipe = lambda p, r, seg=8, steps=14: _pipe(p, r, 5, max(1, steps // 2))
melting = False
_hair, _hp = c.hair, c.hairParts
def hairParts(s):                              # the locks are melted together first: those keep their detail
    global melting
    sb = c.blob; c.blob = _blob; melting = True
    try: return _hp(s)
    finally: melting = False; c.blob = sb
c.hairParts = hairParts
c.melt = lambda L, v, s, t: _melt(L, v, s, int(t * .55))

HEADK = ('head', 'hair', 'band', 'horns', 'beard', 'hat', 'whistle', 'cap', 'specs', 'under'); FLAT = ('shield', 'beard')
DARKO = c.mixc(c.ORANGE, (0, 0, 0), .10); orange = lambda k: max(abs(k[i] - c.ORANGE[i]) for i in range(3)) < 1e-4 or max(abs(k[i] - DARKO[i]) for i in range(3)) < 1e-4
S = 128; AW, AH = 2048, 1024; TILES = {}; ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['0', '1']; JOIN = ARG[0] == 'join'; turn = [0]
def mine(): turn[0] += 1; return not JOIN and turn[0] % int(ARG[1]) == int(ARG[0])
def sheet(tag, L):
    im = c.faceTexture(tag, L); a = np.array(im.pixels[:], 'f').reshape(256, 1280, 4); bpy.data.images.remove(im); return a.reshape(128, 2, 640, 2, 4).mean((1, 3))
OUT = {}
REPORT = []
Q = lambda v: (-v[1], v[2], -v[0])             # Blender axes -> game axes
def armM(L, n, big):
    s = -1 if n == 'L' else 1; R = (Euler((-L.get('reach' + n, L.get('reach', 0)), 0, 0)).to_matrix() @ Euler((0, -s * L.get('arm' + n, L.get('arm', .20 if big else .30)), 0)).to_matrix()).to_4x4()
    return Matrix.Translation((s * .60, .02, 1.08) if big else (s * c.H['armX'], .01, c.H['shoulderZ'])) @ R
def export(cid, L, style=None, only=None, ps=None, whole=False, daze=False, rename=None):
    L = dict(L, legL=0 if not whole else L.get('legL', 0), legR=0 if not whole else L.get('legR', 0), lean=0, tilt=0, headback=0)
    big = L.get('kind') in ('tank', 'bfz', 'mallsanta'); fix = c.TANKHEAD if big else Matrix()
    if ps is None:
        got = {}; keep = c.build
        def grab(name, parts, face, fx=Matrix(), ghost=False): got['p'] = parts; got['fix'] = fx; raise StopIteration
        c.build = grab
        ft = c.faceTexture; c.faceTexture = lambda *a: None
        try: c.place(L, 0, 0, 0, style, cid)
        except StopIteration: pass
        c.build = keep; c.faceTexture = ft; ps = got['p']; fix = got['fix']
    for k in ('staff', 'noodle', 'noodles', 'ball', 'shield', 'rum'):
        if k in ps and not (only and k in only): ps.pop(k)
    zed = L.get('zombie'); human = not zed and not only and not whole
    V, F, C, X, T, KEY = [], [], [], [], {}, []; flat = set()
    for key, p in ps.items():
        n = len(V); T.update({len(F) + i: q for i, q in p.uv.items()}); V += p.v; F += [[i + n for i in q] for q in p.f]; C += p.c; X += p.tex; KEY += [key] * len(p.f)
        if key in FLAT: flat |= set(range(n, len(V)))
    me = bpy.data.meshes.new('x'); me.from_pydata(V, [], F); me.update(); nor = [v.normal.copy() for v in me.vertices]; pn = [p.normal.copy() for p in me.polygons]; tree = BVHTree.FromPolygons(V, F)
    dirs = [Vector((cos(i * 2.39996) * math.sqrt(1 - z * z), sin(i * 2.39996) * math.sqrt(1 - z * z), z)) for i in range(48) for z in [1 - 2 * (i + .5) / 48]]; ao = []; raw = []
    for i, (p, q) in enumerate(zip(V, nor)):
        hit = tot = 0
        for d in dirs:
            w = d.dot(q)
            if w <= .05: continue
            tot += w; loc = tree.ray_cast(p + q * .012, d, .55)
            if loc[0] is not None: hit += w * (1 - loc[3] / .55)
            elif d.z < 0 and p.z < .5: hit += w * .35 * (1 - p.z / .5)
        r = hit / max(tot, 1e-6); raw.append(r); ao.append(.92 if i in flat else 1 - .85 * r)
    # picture tiles this character needs, made when a face first asks for one. A Santa-hat variant shares its owner's face
    sheets = {}; own = cid[:-1] if cid.endswith('X') else cid
    def tile(t):
        k = '%s/%s' % (own, t)
        if k not in TILES:
            z = t == 'dz'
            if z not in sheets: sheets[z] = sheet(cid + str(t), dict(L, dazed=1) if z else L)
            a = sheets[z]; TILES[k] = a[:, 0:128, :3] if t in (0, 'dz') else a[:, 128:384, :3] if t == 1 else a[:, 384:640, :3]
        return k
    inv = fix.inverted(); G = {}
    for i, f in enumerate(F):
        k = KEY[i]; col = C[i]
        if min(raw[j] for j in f) > .90 and k not in FLAT: continue                         # never seen
        face = X[i] and pn[i].y < -.15
        if only or whole: g = 'all'
        elif zed and k in HEADK and orange(col): g = 'band'
        elif not zed and k == 'armL' and orange(col): g = 'aband'
        elif face: g = 'face'
        elif k in HEADK: g = 'head'
        elif k in ('armL', 'armR'): g = k
        elif k == 'legR': g = 'leg'
        elif k == 'legL': continue
        elif k in ('shell', 'pipe'): g = 'shell'
        else: g = 'body'
        if rename: g = rename.get(g)
        if g is None: continue
        for h in ((g, 'faceS') if g == 'face' and daze else (g,)):
            uv = None
            if i in T: t = 1 if T[i][0][0] < .6 else 2; o = tile(t); uv = [(o, min(255.4, max(.6, (u - (.2 if t == 1 else .6)) / .4 * 256)), min(127.4, max(.6, w * 128))) for u, w in T[i]]
            elif face:
                o = tile('dz' if h == 'faceS' else 0); uv = []
                for j in f: p = inv @ V[j]; uv.append((o, min(127.4, max(.6, (p.x / .9 / 1.2 + .5) * 128)), min(127.4, max(.6, ((p.z - 1.505) / .9 / 1.06 + .5) * 128))))
            G.setdefault(h, []).append((f, uv, (1, 1, 1) if uv else col))
    info = {}; tris = {}
    for g, faces in G.items():
        M = Matrix()
        if g in ('armL', 'aband'): M = armM(L, 'L', big).inverted()
        elif g == 'armR': M = armM(L, 'R', big).inverted()
        elif g == 'leg': M = Matrix.Translation((.22 if big else c.H['hipX'], 0, .42 if big else c.H['hipZ'])).inverted()
        N = M.to_3x3(); idx = {}; vs = []; ix = []
        for f, uv, col in faces:
            q = []
            for n, j in enumerate(f):
                a = ao[j]; k = [min(1, max(0, x * y)) ** (1 / 2.2) for x, y in zip(col, (a, a ** 1.25, a ** 1.1))]; u = uv[n] if uv else ('', 3, 3)
                p = Q(M @ V[j]); w = Q((N @ nor[j]).normalized()); b = (struct.pack('<3h3b3B', *[int(round(max(-3.99, min(3.99, x)) * 8192)) for x in p], *[int(round(x * 127)) for x in w], *[int(round(x * 255)) for x in k]), u)
                if b not in idx: idx[b] = len(vs); vs.append(b)
                q.append(idx[b])
            for n in range(1, len(q) - 1): ix += [q[0], q[n], q[n + 1]]
        info[g] = (vs, ix); tris[g] = len(ix) // 3
    bpy.data.meshes.remove(me); OUT.setdefault(cid, {'p': {}})['p'].update(info); REPORT.append((cid, sum(v * (2 if k == 'leg' else 1) for k, v in tris.items() if k != 'faceS'), tris)); return OUT[cid]
def pose(cid, L): big = L.get('kind') in ('tank', 'bfz', 'mallsanta'); OUT[cid]['a'] = [round(x, 3) for x in (L.get('reachL', L.get('reach', 0)), L.get('armL', L.get('arm', .2 if big else .3)), L.get('reachR', L.get('reach', 0)), L.get('armR', L.get('arm', .2 if big else .3)), L.get('lean', 0), L.get('headback', 0), 1 if big else 0)]

HUMANS = dict(zip(('survivor', 'ninja', 'sniper', 'engineer', 'invictus', 'ddw', 'ofd'), c.SEVEN)); HUMANS.update({'ally%d' % i: x for i, x in enumerate([c.CLOTHES[0], c.HEADS[3], c.CLOTHES[4], c.HEADS[5], c.HEADS[1], c.CLOTHES[2], c.CLOTHES[6], c.CLOTHES[8]])})
for k, (L, st) in HUMANS.items():
    if not mine(): continue
    L = dict(L); L.pop('lean', 0); export(k, L, st); pose(k, L)
    X = dict(L, hat=('santa', None, None)); export(k + 'X', {q: v for q, v in X.items() if q not in ('cloth', 'outer')}, st, rename={'head': 'head'})      # Christmas: the same head under a Santa hat
    print('done', k, flush=True)
for t, nums in (('red', ('1', '4', '7', '13')), ('blue', ('2', '5', '8', '10'))):
    for i, n in enumerate(nums):
        if mine(): export('v%s%d' % (t, i), dict(c.team(dict(c.B0[0], **c.T('#ffffff')), t, n)), 'swept', rename={'shell': 'shell'})
ZEDS = {'basic0': (c.ZED[0], 'swept'), 'basic1': (c.ZED[1], 'curly'), 'basic2': (c.ZED[2], 'long'), 'fast': (c.FAST, 'spiky'), 'noodle': (c.NOOD, 'curly'), 'spitter': (c.SPIT, 'pony'), 'shield': (c.SHLD, 'spiky'), 'sapper': (c.SAPP, None), 'boomer': (c.BOOM, 'spiky'), 'tank': (c.TANK, None), 'demon': (c.DEMON, 'swept'), 'jack': (c.JACK, 'long'),
    'zena': (c.ZENA, None), 'bfz': (c.BFZ, 'spiky'), 'gingerbread': (c.COOKIE, None), 'mod': (c.MOD, 'spiky'), 'oz': (c.OZ, 'swept'), 'mallsanta': (c.MALL, None), 'krampus': (c.KRAMP, 'long'), 'dean': (c.DEAN, None), 'zanta': (c.ZANTA, None)}
for k, (L, st) in ZEDS.items():
    if not mine(): continue
    export(k, L, st, daze=k not in ('sapper', 'demon')); pose(k, L); print('done', k, flush=True)
if mine(): export('cart', c.CART, None, whole=True)
for k, p in dict(staff=None, noodle=c.noodle(), noodles=c.bigNoodles(), ball=c.dodgeball((0, 0, 0)), shield=c.shield(), rum=c.rum()).items():
    if not mine(): continue
    if k == 'staff':
        tr = Matrix.Translation; p = c.staff(0); p.move((tr((.28, -.47, .30)) @ Euler((.06, 0, 0)).to_matrix().to_4x4()).inverted())
    export('p_' + k, {}, only=(k,), ps={k: p})
part = lambda i: os.path.join(c.OUT, 'part%s.pkl' % i)
if not JOIN:
    pickle.dump((OUT, TILES, REPORT), open(part(ARG[0]), 'wb')); sys.exit()
for i in range(int(ARG[1])): o, t, q = pickle.load(open(part(i), 'rb')); OUT.update(o); TILES.update(t); REPORT += q
atlas = np.ones((AH, AW, 4), 'f'); pos = {'': (0, 0)}; x, y = 0, 0; white = np.ones((S, 8, 3), 'f')
for k, a in [('', white)] + sorted(TILES.items(), key=lambda q: -q[1].shape[1]):
    w = a.shape[1]
    if x + w > AW: x = 0; y += S
    assert y + S <= AH, 'the picture is full'; atlas[y:y + S, x:x + w, :3] = a; pos[k] = (x, y); x += w
VB, IB, NV, NI = [], [], 0, 0
for o in OUT.values():
    for g, (vs, ix) in o['p'].items():
        VB += [b + struct.pack('<2H', *[int(round((pos[u[0]][z] + u[1 + z]) / (AW, AH)[z] * 65535)) for z in (0, 1)]) for b, u in vs]; IB += ix; o['p'][g] = [NV, len(vs), NI, len(ix)]; NV += len(vs); NI += len(ix)
im = bpy.data.images.new('atlas', AW, AH, alpha=False); im.pixels = atlas.ravel(); out = os.path.join(c.OUT, 'atlas.webp'); sc = bpy.context.scene; sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 88; sc.view_settings.view_transform = 'Standard'; im.save_render(out, scene=sc)
b64 = lambda b: base64.b64encode(b).decode()
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(root, 'world3d-models.js'), 'w', newline='\n') as f:
    f.write("'use strict';\n// V21 character models for the 3D view. Made by art/export-models.py from art/chibi.py - do not edit by hand.\n// c: { name: { p: { part: [first vertex, count, first index, count] }, a: [reach L, splay L, reach R, splay R, lean, head back, big] } }\n")
    f.write('const MODELS3D = { c: ' + json.dumps(OUT, separators=(',', ':')) + ",\n  img: 'data:image/webp;base64," + b64(open(out, 'rb').read()) + "',\n  v: '" + b64(b''.join(VB)) + "',\n  i: '" + b64(struct.pack('<%dH' % len(IB), *IB)) + "' };\n")
for r in REPORT: print('TRIS', *r)
print('TOTAL verts', NV, 'index', NI, 'atlas rows', y // S + 1, 'file kB', os.path.getsize(os.path.join(root, 'world3d-models.js')) // 1024)
