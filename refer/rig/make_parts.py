#!/usr/bin/env python3
"""Main character parts extraction for a Godot 4 cut-out rig, cut straight from the approved turnaround.

Reads  refer/main-character.png (approved turnaround) and follows refer/rig/main-character-rig.png (joints, pivots)
Writes refer/rig/parts/NN_name.png        one transparent PNG per component, at the turnaround's own scale
       refer/rig/parts/parts.json         pivot of each PNG in its own pixels, parent, near/far, rigid/secondary, origin
       refer/rig/main-character-parts.png the labelled sheet (transparent), groups A-D, pivot ticks outside the art
       refer/rig/main-character-parts-patchmap.png   the same sheet with every pixel that is NOT original art tinted

Nothing is repainted by hand or by a model. Each component is cut from the art with real alpha. Where the art does
not exist (a joint's hidden extension, a part covered by another part, the far-side arm) it is MADE, and flagged:
  ext     the joint's hidden overlap: the part's own art mirrored across the joint line
  fill    a region covered by another part: filled by diffusing the surrounding colours (smeared)
  stand-in the far-side arm and pauldron: the near-side art, darkened (the side view never shows them)
  borrowed the near upper arm (from the front view: under the pauldron in the side view) and the bells (from the
           belt detail, scaled to the side view)
The patch map shows exactly which pixels are made: an artist repaints those before the parts ship.
Run: /usr/bin/python3 refer/rig/make_parts.py
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
OUTD = HERE / 'parts'
OUTD.mkdir(exist_ok=True)
SRC = Image.open(HERE.parent / 'main-character.png').convert('RGB')
A = np.asarray(SRC).astype(np.float32)
Hh, Ww = A.shape[:2]
BGC = np.array([191, 190, 185], np.float32)          # the turnaround's flat paper grey

# ---- the figure mask: anything that is not paper, with the enclosed highlights kept -------------------------------
diff = np.abs(A - BGC).max(axis=2)
ink = Image.fromarray(((diff > 13) * 255).astype(np.uint8))
ink = ink.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))   # close small gaps in the outline
ext_im = ink.copy()
for seed in [(0, 0), (Ww - 1, 0), (0, Hh - 1), (Ww - 1, Hh - 1), (360, 400), (520, 400), (560, 690)]:
    if ext_im.getpixel(seed) == 0:
        ImageDraw.floodfill(ext_im, seed, 128)
FIG = np.asarray(ext_im) != 128
SOFT = np.clip((diff - 5) / 16, 0, 1)
core = np.asarray(Image.fromarray((FIG * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3))) > 0
ALPHA = np.where(core, 1.0, np.where(FIG, np.maximum(SOFT, 0.0), 0.0))   # soft 1 px edge


def pmask(poly):
    m = Image.new('L', (Ww, Hh), 0)
    ImageDraw.Draw(m).polygon([tuple(p) for p in poly], fill=255)
    return np.asarray(m) > 0


def diffuse(rgb, known, hole, iters=500):
    """Fill `hole` pixels from the `known` ones by repeated neighbour averaging (a smear, flagged as fill)."""
    val = rgb * known[..., None]
    w = known.astype(np.float32)
    for _ in range(iters):
        sv = np.zeros_like(val); sw = np.zeros_like(w)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sv += np.roll(np.roll(val, dy, 0), dx, 1); sw += np.roll(np.roll(w, dy, 0), dx, 1)
        ok = hole & (sw > 0)
        val[ok] = sv[ok] / sw[ok][:, None]
        w[ok] = 1.0
    return val


# clone offsets for the fill's texture, nearest first
OFFS = sorted({(dy * s, dx * s) for s in range(6, 60, 6) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx},
              key=lambda o: o[0] ** 2 + o[1] ** 2)


def fill_hole(rgb, known, hole):
    """Fill a covered area: the smooth colour from `diffuse`, plus the ink scratches and hatching (the high-pass) of the
    nearest visible art cloned on top, a little darker (the covered side sits in shadow). Flagged as fill."""
    base = diffuse(rgb, known, hole)
    blur = np.asarray(Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2)))
    hp = np.clip(rgb - blur.astype(np.float32), -34, 34)       # the hatching, not the heavy outlines
    inner = np.asarray(Image.fromarray((known * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(5))) > 0
    tex = np.zeros_like(rgb); got = np.zeros(hole.shape, bool)
    for dy, dx in OFFS:
        sv = np.roll(np.roll(inner, dy, 0), dx, 1); sh = np.roll(np.roll(hp, dy, 0), dx, 1)
        take = hole & ~got & sv
        tex[take] = sh[take]; got |= take
    return (base + tex * 1.1) * 0.86


# ---- the components -----------------------------------------------------------------------------------------------
# Side-view coordinates (turnaround px). poly: the part's outline; under: polygons of parts in FRONT of it (their
# pixels are filled); ext: hidden overlaps (joint x, y, direction x, y pointing OUT of the part, length, half width);
# pivot: the joint it turns about; parent: the bone it hangs from.
HEAD = [(393, 86), (508, 86), (508, 226), (452, 226), (430, 212), (412, 207), (396, 200)]
PAUL = [(366, 238), (458, 228), (470, 262), (455, 348), (395, 352), (368, 322)]
FORE = [(381, 350), (434, 366), (446, 452), (402, 456), (390, 410)]
HAND = [(402, 444), (442, 444), (446, 470), (441, 500), (428, 509), (410, 501), (401, 470)]
TORSO = [(398, 222), (497, 222), (499, 356), (398, 356)]
PELV = [(372, 345), (493, 345), (493, 452), (372, 452)]
NLEG_LO = [(396, 535), (447, 535), (446, 566), (430, 600), (428, 650), (394, 650), (391, 600)]
NFOOT = [(390, 642), (418, 642), (442, 658), (484, 668), (484, 683), (390, 683)]
BELLS_SIDE = [(450, 462), (488, 462), (488, 512), (450, 512)]
CLOTH = [(364, 440), (404, 440), (402, 572), (360, 572)]
FRONT_STRIP = [(458, 440), (487, 440), (485, 536), (459, 536)]

PARTS = [
    # id, name, group, poly, under, ext, pivot, parent, side, kind, origin
    (1, 'head_helmet', 'A', HEAD, [], [], (440, 214), 'neck', 'mid', 'rigid', 'side view'),
    (2, 'neck_inner_scarf', 'A', [(405, 190), (476, 190), (478, 248), (407, 250)], [HEAD, PAUL],
        [(440, 190, 0, -1, 10, 26)], (440, 240), 'upper_torso', 'mid', 'secondary', 'side view'),
    (3, 'upper_torso_chest', 'A', TORSO, [PAUL, HEAD], [(448, 356, 0, 1, 12, 46)], (440, 345), 'lower_torso', 'mid',
        'rigid', 'side view'),
    (4, 'lower_torso_pelvis', 'A', PELV, [FORE, HAND], [(440, 345, 0, -1, 10, 48)], (443, 398), 'ROOT', 'mid',
        'rigid', 'side view'),
    (5, 'shoulder_armor_near', 'A', PAUL, [], [], (410, 282), 'upper_torso', 'near', 'rigid', 'side view'),
    (6, 'shoulder_armor_far', 'A', PAUL, [], [], (410, 282), 'upper_torso', 'far', 'rigid', 'stand-in'),
    (7, 'upper_arm_near', 'B', [(84, 286), (118, 286), (116, 358), (86, 358)], [], [(101, 286, 0, -1, 12, 16),
        (101, 358, 0, 1, 10, 15)], (101, 294), 'shoulder_armor_near', 'near', 'rigid', 'borrowed: front view'),
    (8, 'forearm_near', 'B', FORE, [PAUL], [(392, 356, -0.3, -0.95, 12, 16)], (398, 362), 'upper_arm_near', 'near',
        'rigid', 'side view'),
    (9, 'hand_near', 'B', HAND, [], [(422, 444, 0, -1, 10, 18)], (422, 450), 'forearm_near', 'near', 'rigid',
        'side view'),
    (10, 'upper_arm_far', 'B', None, [], [], None, 'upper_torso', 'far', 'rigid', 'stand-in'),
    (11, 'forearm_far', 'B', None, [], [], None, 'upper_arm_far', 'far', 'rigid', 'stand-in'),
    (12, 'hand_far', 'B', None, [], [], None, 'forearm_far', 'far', 'rigid', 'stand-in'),
    (13, 'upper_leg_near', 'C', [(398, 440), (446, 440), (446, 548), (400, 548)], [HAND, PELV, NLEG_LO],
        [(422, 440, 0, -1, 38, 24), (420, 548, 0, 1, 10, 20)], (432, 405), 'lower_torso_pelvis', 'near', 'rigid',
        'side view'),
    (14, 'lower_leg_near', 'C', NLEG_LO, [], [(420, 535, 0, -1, 10, 22), (411, 650, 0, 1, 8, 17)], (418, 556),
        'upper_leg_near', 'near', 'rigid', 'side view'),
    (15, 'foot_near', 'C', NFOOT, [], [(410, 642, 0, -1, 8, 16)], (416, 647), 'lower_leg_near', 'near', 'rigid',
        'side view'),
    (16, 'upper_leg_far', 'C', [(438, 440), (474, 440), (472, 548), (440, 548)], [HAND, PELV, BELLS_SIDE, NLEG_LO],
        [(456, 440, 0, -1, 38, 18), (456, 548, 0, 1, 10, 17)], (455, 402), 'lower_torso_pelvis', 'far', 'rigid',
        'side view'),
    (17, 'lower_leg_far', 'C', [(437, 538), (479, 538), (475, 641), (435, 641)], [NLEG_LO],
        [(457, 538, 0, -1, 10, 20), (456, 641, 0, 1, 8, 18)], (457, 552), 'upper_leg_far', 'far', 'rigid', 'side view'),
    (18, 'foot_far', 'C', [(431, 632), (512, 642), (512, 665), (440, 665), (431, 650)], [NFOOT],
        [(452, 634, 0, -1, 8, 18)], (463, 640), 'lower_leg_far', 'far', 'rigid', 'side view'),
    (19, 'scarf_cape', 'D', [(336, 226), (402, 226), (400, 300), (386, 352), (342, 352)], [PAUL],
        [(392, 228, 0.4, -0.9, 12, 18)], (396, 236), 'upper_torso', 'mid', 'secondary', 'side view'),
    (20, 'waist_cloth', 'D', CLOTH, [], [(384, 440, 0, -1, 12, 22)], (386, 444), 'lower_torso_pelvis', 'mid',
        'secondary', 'side view'),
    (23, 'sword', 'D', [(842, 116), (927, 116), (927, 286), (982, 286), (982, 700), (842, 700)], [], [], (902, 255),
        'hand_near', 'near', 'rigid', 'weapon reference'),
    (24, 'sword_grip', 'D', [(889, 148), (916, 148), (916, 290), (889, 290)], [], [], (902, 255), 'hand_near', 'near',
        'rigid', 'weapon reference'),
]
# 21: the waist cloth cut into strips (each its own spring chain); 22: the bells and relic strings, one cord each
STRIPS = [('21a', 'cloth_strip_back', (360, 384)), ('21b', 'cloth_strip_mid', (384, 405)), ('21c', 'cloth_strip_front', None)]
CORDS = [('22a', 1036, 1058), ('22b', 1057, 1073), ('22c', 1069, 1093), ('22d', 1085, 1105), ('22e', 1101, 1124),
         ('22f', 1120, 1138)]                # x bands of the six cords on the belt detail, cut below the crossbar

PAD = 6
results = []        # dicts: id, name, group, img (RGBA), patch (bool), pivot (local), meta


def finish(pid, name, group, rgb, alpha, patch, pivot, parent, side, kind, origin, made, darken=False):
    ys, xs = np.nonzero(alpha > 0.02)
    y0, y1, x0, x1 = ys.min() - PAD, ys.max() + PAD + 1, xs.min() - PAD, xs.max() + PAD + 1
    y0, x0 = max(0, y0), max(0, x0)
    rgb = rgb[y0:y1, x0:x1].copy(); al = alpha[y0:y1, x0:x1]; pa = patch[y0:y1, x0:x1]
    if darken:
        rgb *= 0.72
    img = np.dstack([np.clip(rgb, 0, 255), np.clip(al * 255, 0, 255)]).astype(np.uint8)
    im = Image.fromarray(img, 'RGBA')
    fn = f'{str(pid).zfill(2) if isinstance(pid, int) else pid}_{name}.png'
    im.save(OUTD / fn)
    piv = (round(float(pivot[0] - x0), 1), round(float(pivot[1] - y0), 1))
    results.append(dict(id=str(pid), name=name, group=group, file=fn, img=im, patch=pa, pivot=piv,
                        meta=dict(file=f'parts/{fn}', size=list(im.size), pivot=list(piv), parent=parent, side=side,
                                  kind=kind, origin=origin, made=made, rest=[int(x0), int(y0)],
                                  made_share=round(float(pa[al > 0.02].mean()) if (al > 0.02).any() else 0, 3))))
    return results[-1]


def cut(poly, under, exts):
    m = pmask(poly) & FIG
    cover = np.zeros_like(m)
    for u in under:
        cover |= pmask(u)
    hole = m & cover
    vis = m & ~cover
    rgb = A.copy()
    patch = np.zeros_like(m)
    made = []
    if hole.any():
        ys, xs = np.nonzero(m)
        sl = (slice(max(0, ys.min() - 2), ys.max() + 3), slice(max(0, xs.min() - 2), xs.max() + 3))
        filled = fill_hole(A[sl], vis[sl], hole[sl])
        rgb[sl][hole[sl]] = filled[hole[sl]]
        patch |= hole
        made.append('fill')
    alpha = np.where(vis, ALPHA, 0.0) + np.where(hole, 1.0, 0.0)
    # hidden joint overlaps: mirror the part's own art across the joint line
    yy, xx = np.mgrid[0:Hh, 0:Ww].astype(np.float32)
    for (jx, jy, dx, dy, L, hw) in exts:
        n = (dx * dx + dy * dy) ** 0.5; dx, dy = dx / n, dy / n
        t = (xx - jx) * dx + (yy - jy) * dy
        s = -(xx - jx) * dy + (yy - jy) * dx
        zone = (t > 0) & (t <= L) & (np.abs(s) <= hw) & (alpha < 0.5)
        qx = np.clip(np.round(xx - 2 * t * dx), 0, Ww - 1).astype(int)
        qy = np.clip(np.round(yy - 2 * t * dy), 0, Hh - 1).astype(int)
        src_a = alpha[qy, qx]
        take = zone & (src_a > 0.5)
        fade = np.clip(1.0 - (t - L * 0.7) / (L * 0.3 + 1e-6), 0.35, 1.0)   # the far end of an overlap thins a little
        rgb[take] = rgb[qy[take], qx[take]]
        alpha = np.where(take, src_a * fade, alpha)
        patch |= take
        if take.any():
            made.append('ext')
    return rgb, alpha, patch, made


byid = {}
for (pid, name, group, poly, under, exts, pivot, parent, side, kind, origin) in PARTS:
    if poly is None:
        continue
    rgb, alpha, patch, made = cut(poly, under, exts)
    darken = origin == 'stand-in'
    if darken:
        made = made + ['stand-in']
        patch = alpha > 0.02
    if origin.startswith('borrowed'):
        made = made + ['borrowed']
    byid[pid] = finish(pid, name, group, rgb, alpha, patch, pivot, parent, side, kind, origin, sorted(set(made)), darken)

# far arm: the near arm, darkened (the side view never shows it)
for pid, near_id, name, parent in ((10, 7, 'upper_arm_far', 'shoulder_armor_far'), (11, 8, 'forearm_far', 'upper_arm_far'),
                                   (12, 9, 'hand_far', 'forearm_far')):
    src = byid[near_id]
    arr = np.asarray(src['img']).astype(np.float32)
    arr[..., :3] *= 0.72
    im = Image.fromarray(arr.astype(np.uint8), 'RGBA')
    fn = f'{pid:02d}_{name}.png'
    im.save(OUTD / fn)
    results.append(dict(id=str(pid), name=name, group='B', file=fn, img=im, patch=np.asarray(im)[..., 3] > 5,
                        pivot=src['pivot'], meta=dict(file=f'parts/{fn}', size=list(im.size), pivot=list(src['pivot']),
                        parent=parent, side='far', kind='rigid', origin=f'stand-in: {src["name"]} darkened',
                        made=['stand-in'], made_share=1.0)))

# 21: the waist cloth strips
for sid, name, band in STRIPS:
    if band is None:
        poly, piv = FRONT_STRIP, (472, 444)
        rgb, alpha, patch, made = cut(poly, [BELLS_SIDE], [(472, 440, 0, -1, 10, 14)])
    else:
        poly = [(band[0], 440), (band[1], 440), (band[1], 574), (band[0], 574)]
        piv = ((band[0] + band[1]) / 2, 444)
        rgb, alpha, patch, made = cut(poly, [], [((band[0] + band[1]) / 2, 440, 0, -1, 10, 9)])
    finish(sid, name, 'D', rgb, alpha, patch, piv, 'waist_cloth' if band else 'lower_torso_pelvis', 'mid',
           'secondary', 'side view', sorted(set(made)))

# 22: bells and relic strings from the belt detail (a clean drawing), scaled to the side view (bells ~0.62)
BK = 0.62
detA = A[590:698, 1015:1140]
detF = FIG[590:698, 1015:1140]
detAl = ALPHA[590:698, 1015:1140] * detF
for cid, cx0, cx1 in CORDS:
    sub = np.zeros_like(detAl); sub[:, cx0 - 1015:cx1 - 1015] = detAl[:, cx0 - 1015:cx1 - 1015]
    # keep only the piece hanging from this cord's top (a neighbour's bell can reach into the band)
    mk = Image.fromarray(((sub > 0.3) * 255).astype(np.uint8)).copy()   # (a copy: floodfill on a shared buffer is lost)
    band = np.asarray(mk)[:, cx0 - 1015:cx1 - 1015] == 255
    row = int(np.argmax(band.any(axis=1)))
    xsr = np.nonzero(band[row])[0]
    mid = (cx1 - cx0) / 2
    seed = (int(cx0 - 1015 + xsr[np.argmin(np.abs(xsr - mid))]), row)
    if mk.getpixel(seed) == 255:
        ImageDraw.floodfill(mk, seed, 128)
        keep = np.asarray(Image.fromarray(((np.asarray(mk) == 128) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 0
        sub = sub * keep
    rgba = np.dstack([detA, sub * 255]).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA')
    im = im.resize((max(1, round(im.width * BK)), max(1, round(im.height * BK))), Image.LANCZOS)
    arr = np.asarray(im).astype(np.float32)
    big = np.zeros((Hh, Ww, 4), np.float32); big[:arr.shape[0], :arr.shape[1]] = arr
    piv = (((cx0 + cx1) / 2 - 1015) * BK, 1)
    finish(cid, f'bell_cord_{cid[-1]}', 'D', big[..., :3], big[..., 3] / 255, np.zeros((Hh, Ww), bool), piv,
           'lower_torso_pelvis', 'mid', 'secondary', 'borrowed: belt detail, scaled 0.62', ['borrowed'])

# ---- parts.json -------------------------------------------------------------------------------------------------------
manifest = {
    'source': 'refer/main-character.png (approved turnaround), joints per refer/rig/main-character-rig.png',
    'facing': 'right', 'scale': 'turnaround px (side view: the character is ~590 px tall)',
    'pivot': 'in each PNG own pixels, from its top-left',
    'made': {'ext': 'hidden joint overlap mirrored from the part', 'fill': 'covered area smeared from around it',
             'stand-in': 'far-side copy of the near part, darkened', 'borrowed': 'cut from another view of the sheet'},
    'parts': {r['name']: dict(id=r['id'], group=r['group'], **r['meta']) for r in results},
}
(OUTD / 'parts.json').write_text(json.dumps(manifest, indent=1))

# ---- the sheets ---------------------------------------------------------------------------------------------------------
F = '/usr/share/fonts/truetype/dejavu/'
fnt = lambda s, b=False: ImageFont.truetype(F + ('DejaVuSans-Bold.ttf' if b else 'DejaVuSans.ttf'), s)
INK, DIM, RED, MAG = (30, 30, 34, 255), (80, 80, 88, 255), (205, 30, 40, 255), (230, 0, 200)
K = 2                                                   # sheet display scale (the PNG files stay 1x)
GROUPS = [('A', 'Head and torso'), ('B', 'Arms'), ('C', 'Legs'), ('D', 'Secondary elements and weapon')]


def label(d, xy, s, size=14, bold=False, fill=INK, anchor='la'):
    d.text(xy, s, font=fnt(size, bold), fill=fill, anchor=anchor, stroke_width=3, stroke_fill=(255, 255, 255, 255))


def sheet(patchmap):
    W = 2700
    rows = []                                           # lay out groups, wrapping cells
    x, y = 40, 150
    cells = []
    for g, title in GROUPS:
        items = [r for r in results if r['group'] == g]
        items.sort(key=lambda r: (int(''.join(c for c in r['id'] if c.isdigit())), r['id']))
        rows.append((g, title, y))
        y += 50; x = 40; rowh = 0
        for r in items:
            k = K if r['img'].size[1] * K <= 420 else 1
            w, h = r['img'].size[0] * k, r['img'].size[1] * k
            cw, ch = max(w + 60, 170), h + 78
            if x + cw > W - 40:
                x = 40; y += rowh + 16; rowh = 0
            cells.append((r, x, y, cw, ch, k))
            x += cw + 16; rowh = max(rowh, ch)
        y += rowh + 40
    Hs = y + 120
    S = Image.new('RGBA', (W, Hs), (0, 0, 0, 0))
    d = ImageDraw.Draw(S)
    label(d, (40, 30), 'MAIN CHARACTER  -  PARTS EXTRACTION' + ('  (PATCH MAP)' if patchmap else ''), 32, True)
    sub = ('Magenta = pixels that are NOT original art (mirrored joint overlaps, smeared fills, darkened far-side '
           'stand-ins). Repaint these before shipping.') if patchmap else \
          ('Cut from the approved turnaround with real alpha; facing right; shown at 2x (the sword at 1x), files are 1x. Red ticks '
           'outside each part = its pivot. Not repainted: see the patch map for what was made.')
    label(d, (40, 78), sub, 15, False, DIM)
    label(d, (40, 102), 'Files: refer/rig/parts/*.png  +  parts.json (pivots in each PNG own pixels, parent, near/far, '
          'rigid/secondary, origin)', 15, False, DIM)
    for g, title, gy in rows:
        d.rectangle([40, gy, 78, gy + 36], fill=(30, 30, 34, 255))
        d.text((59, gy + 18), g, font=fnt(24, True), fill=(255, 255, 255, 255), anchor='mm')
        label(d, (92, gy + 18), title, 22, True, INK, 'lm')
        d.line([(40, gy + 44), (W - 40, gy + 44)], fill=(120, 120, 128, 160), width=1)
    for r, x, y, cw, ch, k in cells:
        im = r['img'].resize((r['img'].size[0] * k, r['img'].size[1] * k), Image.LANCZOS)
        if patchmap:
            arr = np.asarray(im).astype(np.float32)
            pm = np.asarray(Image.fromarray((r['patch'] * 255).astype(np.uint8)).resize(im.size, Image.NEAREST)) > 0
            arr[pm, :3] = arr[pm, :3] * 0.45 + np.array(MAG, np.float32) * 0.55
            im = Image.fromarray(arr.astype(np.uint8), 'RGBA')
        ix, iy = x + (cw - im.width) // 2, y + 30
        S.alpha_composite(im, (ix, iy))
        label(d, (x + 4, y + 2), f"{r['id']}  {r['name']}", 13, True)
        m = r['meta']
        tag = m['kind'].upper() + ('  ' + ', '.join(m['made']) if m['made'] else '')
        label(d, (x + 4, y + ch - 30), tag, 11, False, DIM)
        label(d, (x + 4, y + ch - 15), f"pivot {m['pivot'][0]:.0f},{m['pivot'][1]:.0f} -> {m['parent']}", 11, False, DIM)
        # the pivot: ticks OUTSIDE the art, on the four sides of its box
        px, py = ix + r['pivot'][0] * k, iy + r['pivot'][1] * k
        for (a, b) in (((px, iy - 10), (px, iy - 2)), ((px, iy + im.height + 2), (px, iy + im.height + 10)),
                       ((ix - 10, py), (ix - 2, py)), ((ix + im.width + 2, py), (ix + im.width + 10, py))):
            d.line([a, b], fill=RED, width=3)
    return S


sheet(False).save(HERE / 'main-character-parts.png')
sheet(True).save(HERE / 'main-character-parts-patchmap.png')
print(len(results), 'parts ->', OUTD)
for r in results:
    print(f"{r['id']:>4} {r['name']:<22} {str(r['meta']['size']):<11} made={','.join(r['meta']['made']) or '-':<22} "
          f"share={r['meta']['made_share']}")
