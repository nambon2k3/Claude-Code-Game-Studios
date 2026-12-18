#!/usr/bin/env python3
"""Main character rig reference sheet, annotated straight onto the approved turnaround.

Reads  refer/main-character.png  (the approved turnaround: front, side, back, weapon, armor details)
Writes refer/rig/main-character-rig.png

Nothing is repainted: every image on the sheet is a crop of the approved art. The joint markers, bone lines,
labels and tables are technical annotations drawn on top. Joint positions are in the turnaround's own pixels
(1344 x 756); edit J / TILES below and run again:  /usr/bin/python3 refer/rig/make_rig_sheet.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageEnhance

HERE = Path(__file__).resolve().parent
SRC = Image.open(HERE.parent / 'main-character.png').convert('RGB')
OUT = HERE / 'main-character-rig.png'

F = '/usr/share/fonts/truetype/dejavu/'
def font(size, bold=False, mono=False):
    name = 'DejaVuSansMono' + ('-Bold' if bold else '') if mono else 'DejaVuSans' + ('-Bold' if bold else '')
    return ImageFont.truetype(F + name + '.ttf', size)

BG, INK, DIM, PANEL = (226, 224, 219), (24, 24, 28), (92, 92, 100), (238, 236, 232)
SPINE, NEAR, FAR, ROOT = (150, 40, 170), (225, 95, 20), (20, 120, 200), (210, 30, 40)
RIGID_C, SEC_C, CONN = (70, 100, 140), (200, 140, 20), (30, 150, 70)

# ---- joints of the SIDE VIEW (facing right: the near side is the character's LEFT) -----------------------------
J = {
    'head': (457, 160), 'neck': (440, 218), 'upper_torso': (440, 285), 'lower_torso': (440, 345), 'pelvis': (443, 398),
    'L_shoulder': (410, 282), 'L_elbow': (395, 352), 'L_wrist': (412, 458),
    'R_shoulder': (462, 272), 'R_elbow': (474, 345), 'R_wrist': (472, 420),          # far arm: hidden, estimated
    'L_hip': (432, 405), 'L_knee': (414, 558), 'L_ankle': (416, 645), 'L_toe': (468, 671),
    'R_hip': (455, 402), 'R_knee': (457, 552), 'R_ankle': (463, 638), 'R_toe': (500, 651),
}
BASELINE = 672
SPINE_CHAIN = ['pelvis', 'lower_torso', 'upper_torso', 'neck', 'head']
NEAR_LIMBS = [['upper_torso', 'L_shoulder', 'L_elbow', 'L_wrist'], ['pelvis', 'L_hip', 'L_knee', 'L_ankle', 'L_toe']]
FAR_LIMBS = [['upper_torso', 'R_shoulder', 'R_elbow', 'R_wrist'], ['pelvis', 'R_hip', 'R_knee', 'R_ankle', 'R_toe']]
HIDDEN = {'R_elbow', 'R_wrist'}          # behind the torso in a strict side view

W, H = 2680, 1960
sheet = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(sheet)

def text(xy, s, size=16, fill=INK, bold=False, anchor='la', mono=False):
    d.text(xy, s, font=font(size, bold, mono), fill=fill, anchor=anchor)

def dashed(p, q, fill, width=3, dash=9):
    (x0, y0), (x1, y1) = p, q
    L = max(1.0, ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5)
    n = int(L // dash)
    for i in range(0, n, 2):
        a, b = i / n, min(1, (i + 1) / n)
        d.line([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)], fill=fill, width=width)

def joint(p, col, r=7, hollow=False):
    x, y = p
    d.ellipse([x - r, y - r, x + r, y + r], fill=None if hollow else col, outline=(255, 255, 255), width=2)
    if hollow:
        d.ellipse([x - r, y - r, x + r, y + r], outline=col, width=3)

def section_title(x, y, letter, title, sub):
    d.rectangle([x, y, x + 44, y + 44], fill=INK)
    text((x + 22, y + 22), letter, 28, (255, 255, 255), True, 'mm')
    text((x + 58, y + 2), title, 24, INK, True)
    text((x + 58, y + 32), sub, 14, DIM)

# ---- header ----------------------------------------------------------------------------------------------------
text((40, 28), 'MAIN CHARACTER  -  JOINT STRUCTURE AND RIG REFERENCE', 34, INK, True)
text((40, 72), 'Technical animation reference for a 2D side-scroller (hand-drawn raster cut-out rig). Every image is '
     'a crop of the approved turnaround (refer/main-character.png); markers and lines are annotations only.', 16, DIM)
d.line([(40, 102), (W - 40, 102)], fill=INK, width=2)

# ==== A. full-body side view with the joint overlay ==============================================================
AX, AY, AW = 40, 120, 880
section_title(AX, AY, 'A', 'Side-view joint map', 'strict 90 degree side view, facing right; near side = character LEFT')
crop = (330, 78, 530, 690)
S_ = 2.4
ox, oy = AX + 200, AY + 70
art = SRC.crop(crop)
art = art.resize((int(art.width * S_), int(art.height * S_)), Image.LANCZOS)
art = Image.blend(art, Image.new('RGB', art.size, (255, 255, 255)), 0.28)      # lift the ink so markers read
sheet.paste(art, (ox, oy))
P = lambda k: (ox + (J[k][0] - crop[0]) * S_, oy + (J[k][1] - crop[1]) * S_)

# foot contact baseline
by = oy + (BASELINE - crop[1]) * S_
dashed((AX + 10, by), (AX + AW - 10, by), INK, 2, 12)
text((AX + 14, by + 8), 'FOOT CONTACT BASELINE  (y = 0, feet plant here)', 14, INK, True)

# bones: far first (dashed where hidden), then the spine, then near
for chain in FAR_LIMBS:
    for a, b in zip(chain, chain[1:]):
        (dashed if (a in HIDDEN or b in HIDDEN) else (lambda p, q, f, w=3: d.line([p, q], fill=f, width=w)))(P(a), P(b), FAR, 3)
for a, b in zip(SPINE_CHAIN, SPINE_CHAIN[1:]):
    d.line([P(a), P(b)], fill=SPINE, width=4)
for chain in NEAR_LIMBS:
    for a, b in zip(chain, chain[1:]):
        d.line([P(a), P(b)], fill=NEAR, width=4)
for k in J:
    if k.endswith('toe'):
        continue
    col = SPINE if k in SPINE_CHAIN else NEAR if k.startswith('L_') else FAR
    joint(P(k), col, 7, hollow=k in HIDDEN)
for k in ('L_toe', 'R_toe'):
    x, y = P(k); col = NEAR if k[0] == 'L' else FAR
    d.polygon([(x, y - 7), (x + 7, y), (x, y + 7), (x - 7, y)], fill=col, outline=(255, 255, 255))
# the root
rx, ry = P('pelvis')
for r, wdt in ((20, 4), (13, 2)):
    d.ellipse([rx - r, ry - r, rx + r, ry + r], outline=ROOT, width=wdt)
d.line([(rx - 26, ry), (rx + 26, ry)], fill=ROOT, width=2); d.line([(rx, ry - 26), (rx, ry + 26)], fill=ROOT, width=2)

# labels with leader lines: spine + far side to the right, near side to the left
LEFT = [('head', 'HEAD (helm pivot)'), ('neck', 'NECK'), ('L_shoulder', 'L SHOULDER (near)'), ('upper_torso', 'UPPER TORSO'),
        ('L_elbow', 'L ELBOW (near)'), ('lower_torso', 'LOWER TORSO'), ('L_hip', 'L HIP (near)'), ('L_wrist', 'L WRIST (near)'),
        ('L_knee', 'L KNEE (near)'), ('L_ankle', 'L ANKLE (near)')]
RIGHT = [('R_shoulder', 'R SHOULDER (far)'), ('R_elbow', 'R ELBOW (far, hidden)'), ('pelvis', 'PELVIS = ROOT'),
         ('R_hip', 'R HIP (far)'), ('R_wrist', 'R WRIST (far, hidden)'), ('R_knee', 'R KNEE (far)'), ('R_ankle', 'R ANKLE (far)')]
def labels(items, side):
    ys = sorted(items, key=lambda kv: P(kv[0])[1])
    last = -99
    for k, lab in ys:
        x, y = P(k)
        ly = max(y, last + 30); last = ly
        col = ROOT if k == 'pelvis' else SPINE if k in SPINE_CHAIN else NEAR if k.startswith('L_') else FAR
        if side < 0:
            lx = AX + 192
            d.line([(x - 9, y), (lx + 6, ly)], fill=col, width=1)
            text((lx, ly), lab, 14, col, True, 'rm')
        else:
            lx = ox + art.width + 8
            d.line([(x + 9, y), (lx - 4, ly)], fill=col, width=1)
            text((lx, ly), lab, 14, col, True, 'lm')
labels(LEFT, -1); labels(RIGHT, 1)

# legend + overlap note
ly0 = oy + art.height + 26
items = [(SPINE, 'spine chain'), (NEAR, 'near limbs (L) - drawn IN FRONT of the body'),
         (FAR, 'far limbs (R) - drawn BEHIND the body'), (ROOT, 'root pivot (pelvis): moves the whole rig')]
for i, (c, s) in enumerate(items):
    y = ly0 + i * 24
    d.line([(AX + 14, y), (AX + 50, y)], fill=c, width=4); joint((AX + 32, y), c, 6)
    text((AX + 62, y), s, 14, INK, anchor='lm')
y = ly0 + 4 * 24 + 6
d.ellipse([AX + 26, y - 6, AX + 38, y + 6], outline=FAR, width=3); dashed((AX + 14, y), (AX + 24, y), FAR, 3, 4)
text((AX + 62, y), 'hollow / dashed = hidden behind the torso, position estimated', 14, INK, anchor='lm')
text((AX + 14, y + 30), 'Overlap: far arm + far leg sit under the torso, cape and waist cloth; the near arm and', 13, DIM)
text((AX + 14, y + 48), 'near leg cross over them. Swap the near/far draw order when the character turns.', 13, DIM)

# ==== B. component breakdown =======================================================================================
BX, BY = 960, 120
section_title(BX, BY, 'B', 'Component breakdown', 'each part cut from the approved art; red = its rotation pivot, green = where children attach')
d.line([(BX - 20, 130), (BX - 20, H - 40)], fill=(190, 188, 182), width=2)

RIGID, SEC = 'RIGID', 'SECONDARY'
# (title, source box, pivot (x, y, label), connections [(x, y, label)], kind, note)
TILES = [
    ('1  Head + helmet', (1060, 85, 1192, 330), (1130, 272, 'neck'), [], RIGID, 'helm, mask, spikes: one rigid piece'),
    ('2  Torso + chest armor', (392, 205, 502, 362), (440, 345, 'lower torso'),
        [(440, 218, 'neck'), (410, 282, 'L sh'), (462, 272, 'R sh')], RIGID, 'cuirass: rigid, bends only at the waist'),
    ('3  Shoulder armor', (1015, 335, 1280, 458), (1080, 392, 'shoulder'), [(1212, 392, 'shoulder')], RIGID,
        'pauldrons: parent = upper torso'),
    ('4  Upper arm', (376, 252, 440, 368), (410, 282, 'shoulder'), [(395, 352, 'elbow')], RIGID, 'rerebrace under the pauldron'),
    ('5  Forearm', (372, 338, 436, 472), (395, 352, 'elbow'), [(412, 458, 'wrist')], RIGID, 'vambrace: rigid, no stretch'),
    ('6  Hand', (1150, 505, 1240, 650), (1205, 560, 'wrist'), [], RIGID, 'gauntlet: swap open / fist / grip'),
    ('7  Pelvis + waist armor', (378, 335, 506, 460), (443, 398, 'ROOT'),
        [(432, 405, 'L hip'), (455, 402, 'R hip'), (440, 345, 'torso')], RIGID, 'tassets hinge at the belt line'),
    ('8  Upper leg', (392, 392, 482, 572), (432, 405, 'hip'), [(414, 558, 'knee')], RIGID, 'cuisse: mostly under the cloth'),
    ('9  Lower leg', (390, 535, 482, 652), (414, 558, 'knee'), [(416, 645, 'ankle')], RIGID, 'greave + poleyn (knee plate)'),
    ('10 Foot', (382, 620, 512, 682), (416, 645, 'ankle'), [(468, 671, 'toe'), (463, 638, 'ankle R')], RIGID,
        'sabaton: flat on the baseline'),
    ('11 Scarf + cape', (595, 195, 785, 345), (690, 222, 'neck'), [], SEC, '3-4 bone spring chain'),
    ('12 Ragged waist cloth', (598, 372, 782, 575), (690, 385, 'belt'), [], SEC, 'strips: 2-3 bones each, lag'),
    ('13 Hanging relics', (1015, 515, 1145, 698), (1035, 578, 'cord'),
        [(1055, 578, ''), (1075, 578, ''), (1095, 578, ''), (1115, 578, '')], SEC, 'pendulums on the belt'),
    ('14 Sword + grip', (838, 112, 988, 698), (902, 255, 'grip'), [(902, 300, 'guard')], RIGID,
        'parent = near wrist; pivot = grip'),
]
COLS, TW, TH = 5, 326, 372
for i, (title, box, piv, conns, kind, note) in enumerate(TILES):
    cx0 = BX + (i % COLS) * (TW + 12)
    cy0 = BY + 64 + (i // COLS) * (TH + 12)
    d.rectangle([cx0, cy0, cx0 + TW, cy0 + TH], fill=PANEL, outline=(190, 188, 182))
    text((cx0 + 10, cy0 + 8), title, 16, INK, True)
    part = SRC.crop(box)
    k = min((TW - 20) / part.width, (TH - 96) / part.height, 3.0)
    part = part.resize((max(1, int(part.width * k)), max(1, int(part.height * k))), Image.LANCZOS)
    px0 = cx0 + (TW - part.width) // 2
    py0 = cy0 + 34 + (TH - 96 - part.height) // 2
    sheet.paste(part, (px0, py0))
    tp = lambda x, y: (px0 + (x - box[0]) * k, py0 + (y - box[1]) * k)
    for (x, y, lab) in conns:
        X, Y = tp(x, y)
        d.rectangle([X - 5, Y - 5, X + 5, Y + 5], fill=CONN, outline=(255, 255, 255), width=2)
        if lab:
            text((X + 9, Y), lab, 12, CONN, True, 'lm')
    X, Y = tp(piv[0], piv[1])
    d.ellipse([X - 9, Y - 9, X + 9, Y + 9], outline=ROOT, width=3)
    d.line([(X - 13, Y), (X + 13, Y)], fill=ROOT, width=2); d.line([(X, Y - 13), (X, Y + 13)], fill=ROOT, width=2)
    text((X + 12, Y - 12), piv[2], 12, ROOT, True, 'ls')
    bc = RIGID_C if kind == RIGID else SEC_C
    d.rectangle([cx0 + 10, cy0 + TH - 52, cx0 + 10 + (74 if kind == RIGID else 112), cy0 + TH - 30], fill=bc)
    text((cx0 + 16, cy0 + TH - 41), kind, 13, (255, 255, 255), True, 'lm')
    text((cx0 + 10, cy0 + TH - 18), note, 13, DIM, anchor='lm')
# the 15th cell: the key
i = len(TILES)
cx0 = BX + (i % COLS) * (TW + 12); cy0 = BY + 64 + (i // COLS) * (TH + 12)
d.rectangle([cx0, cy0, cx0 + TW, cy0 + TH], fill=(250, 249, 246), outline=(190, 188, 182))
text((cx0 + 14, cy0 + 12), 'KEY', 16, INK, True)
X, Y = cx0 + 30, cy0 + 56
d.ellipse([X - 9, Y - 9, X + 9, Y + 9], outline=ROOT, width=3); d.line([(X - 13, Y), (X + 13, Y)], fill=ROOT, width=2)
d.line([(X, Y - 13), (X, Y + 13)], fill=ROOT, width=2)
text((X + 22, Y), "the part's rotation pivot", 14, INK, anchor='lm')
Y += 36; d.rectangle([X - 5, Y - 5, X + 5, Y + 5], fill=CONN); text((X + 22, Y), 'a child part attaches here', 14, INK, anchor='lm')
Y += 36; d.rectangle([X - 14, Y - 10, X + 60, Y + 10], fill=RIGID_C); text((X - 8, Y), 'RIGID', 13, (255, 255, 255), True, 'lm')
text((X + 70, Y), 'never deform: rotate only', 14, INK, anchor='lm')
Y += 36; d.rectangle([X - 14, Y - 10, X + 98, Y + 10], fill=SEC_C); text((X - 8, Y), 'SECONDARY', 13, (255, 255, 255), True, 'lm')
text((X + 108, Y), 'follows with lag', 14, INK, anchor='lm')
for j, s in enumerate(['Metal plates are separate rigid', 'sprites; only cloth, scarf, hair', 'and cords bend or lag.',
                       'Tiles 4, 5, 8, 9: the near (L)', 'limb; the far (R) limb is the', 'same art, darkened, drawn behind.']):
    text((cx0 + 14, cy0 + 214 + j * 22), s, 13, DIM)

# ==== C. rig hierarchy and pivot reference ===============================================================================
CX, CY = 960, 1350
section_title(CX, CY, 'C', 'Rig hierarchy and pivot reference', 'parent -> child; rotation guide in degrees, 0 = the side-view pose in A')
tree = [
    ('pelvis  [ROOT: translate + rotate]', ROOT, 0),
    ('lower_torso', SPINE, 1), ('upper_torso', SPINE, 2), ('neck -> head  (helm, mask, spikes)', SPINE, 3),
    ('scarf_1 -> scarf_2 -> scarf_3   ~ secondary', SEC_C, 3), ('cape_1 -> cape_2 -> cape_3   ~ secondary', SEC_C, 3),
    ('L_pauldron  (follows 30-50% of L arm)', NEAR, 3),
    ('L_shoulder -> L_upper_arm -> L_forearm -> L_hand -> sword', NEAR, 3),
    ('R_pauldron', FAR, 3), ('R_shoulder -> R_upper_arm -> R_forearm -> R_hand', FAR, 3),
    ('belt -> tassets (rigid hinges)', SPINE, 1), ('waist_cloth strips x3, 2-3 bones   ~ secondary', SEC_C, 2),
    ('relic_cord x5 -> bell   ~ pendulum', SEC_C, 2),
    ('L_hip -> L_thigh -> L_shin -> L_foot', NEAR, 1), ('R_hip -> R_thigh -> R_shin -> R_foot', FAR, 1),
]
for j, (s, c, lvl) in enumerate(tree):
    y = CY + 66 + j * 27
    x = CX + 10 + lvl * 26
    if lvl:
        d.line([(x - 18, y - 14), (x - 18, y), (x - 4, y)], fill=(150, 148, 142), width=2)
    d.ellipse([x - 2, y - 5, x + 8, y + 5], fill=c)
    text((x + 14, y), s, 14, INK, j == 0, 'lm', mono=True)
y = CY + 66 + len(tree) * 27 + 4
text((CX + 10, y), 'Draw order, back -> front: far arm, far leg, cape, torso, belt, waist cloth, near leg, near arm, sword.', 13, DIM)

TX = CX + 790
rows = [('Joint', 'Pivot sits at', 'Rotation guide', 'Rigid / secondary'),
        ('Shoulder', 'top of the arm, under the pauldron centre', '-170 back .. +60 fwd', 'pauldron 30-50% of arm'),
        ('Elbow', 'centre of the elbow plate (couter)', '0 .. 145, one way', 'plates stay rigid'),
        ('Wrist', 'base of the gauntlet cuff', '-60 .. +60', 'swap hand sprites'),
        ('Hip', 'top of the thigh, at the tasset hinge', '-40 back .. +100 fwd', 'tassets 50% of thigh'),
        ('Knee', 'centre of the knee plate (poleyn)', '0 .. 140, back only', 'poleyn stays rigid'),
        ('Ankle', 'under the greave lip', '-30 .. +45', 'optional toe pivot'),
        ('Neck / head', 'base of the helm / top of the scarf', '-25 .. +25', 'scarf lags the head'),
        ('Scarf, cape, cloth', 'attachment seam (neck, belt)', 'driven by springs', 'SECONDARY: lag 2-4 frames'),
        ('Relics, bells', 'top of each cord on the belt', 'pendulum', 'SECONDARY: swing + settle')]
cw = [150, 318, 176, 214]
for r_i, row in enumerate(rows):
    y = CY + 60 + r_i * 34
    if r_i == 0:
        d.rectangle([TX, y - 4, TX + sum(cw), y + 26], fill=INK)
    elif r_i % 2:
        d.rectangle([TX, y - 4, TX + sum(cw), y + 26], fill=PANEL)
    x = TX
    for c_i, cell in enumerate(row):
        col = (255, 255, 255) if r_i == 0 else (SEC_C if 'SECONDARY' in cell else INK)
        text((x + 8, y + 11), cell, 13, col, r_i == 0 or c_i == 0, 'lm')
        x += cw[c_i]
y = CY + 60 + len(rows) * 34 + 10
for j, s in enumerate([
    'Godot 4: one Sprite2D per part, each a child of its Bone2D under a Skeleton2D. Place each texture so the pivot marked in B',
    'sits on the bone origin (Sprite2D offset). Root = the pelvis bone. Metal parts are never weighted to two bones; cloth chains',
    'get their own Bone2D chains driven by a spring (a jiggle modification or a small script). Flip the whole rig to face left.']):
    text((TX, y + j * 21), s, 13, DIM)

d.line([(40, H - 34), (W - 40, H - 34)], fill=(190, 188, 182), width=1)
text((40, H - 22), 'Annotations: joint positions and rotation ranges are a starting guide for the animator; '
     'hidden far-arm joints are estimated. Source art unchanged.', 13, DIM, anchor='lm')

sheet.save(OUT)
print('wrote', OUT, sheet.size)
