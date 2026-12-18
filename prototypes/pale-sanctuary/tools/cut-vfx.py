# PROTOTYPE - NOT FOR PRODUCTION
# Cut the enemies' VFX out of their style sheets as sprites: key out the sheet's grey ground (the pale strokes AND the
# black spatter both kept, each with its own alpha), scale to the game, and write one JS module per sheet
# (RGBA as base64: the game runs from file://, where a canvas cannot read an image's pixels back).
#   The Hollow Warden: refer/enemy/boss_The Hollow Warden/style-sheet.png -> src/data/hollow-vfx.js (HOLLOW_VFX)
#   The Forsaken Beast: refer/enemy/The Forsaken Beast/style_sheet.png   -> src/data/beast-vfx.js  (BEAST_VFX)
#   The Crimson Watcher: refer/enemy/mini-boss/style-sheets.png          -> src/data/watcher-vfx.js (WATCHER_VFX)
# Run: python3 tools/cut-vfx.py [--preview out.png]   (then bash tools/build.sh)
import base64, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
REFER = os.path.normpath(os.path.join(ROOT, '../../refer/enemy'))

# Each cut: (sheet box x0, y0, x1, y1), scale to game px, anchor, [masks]. The anchor is the px of the sprite that sits
# on the spot the game draws it at: ('frac', u, v) of the trimmed box (0.5, 1 = bottom middle), or ('at', x, y) a
# point in sheet px (the creature's root, midway between its feet on the ground, so the cut keeps its place on the
# sheet relative to the body). Masks: boxes in sheet px made clear, the parts of a cut that are the body, not the
# effect (the game draws the body itself); a mask ending in 'dark' clears only what is darker than the ground. An
# optional fifth value multiplies the alpha (a faint smear that must outlive a large shrink).
SHEETS = {
    'hollow': {
        'sheet': 'boss_The Hollow Warden/style-sheet.png', 'out': 'src/data/hollow-vfx.js', 'const': 'HOLLOW_VFX',
        'title': "The Hollow Warden's VFX",
        # the sheet's row figures are ~115 px tall, the boss in game is 66 px
        'cuts': {
            'slash':  ((18, 892, 146, 990), 0.62, ('frac', 0.5, 0.5), []),       # VFX row: Slash Effect
            'impact': ((150, 886, 279, 990), 0.55, ('frac', 0.5, 1.0), []),      # VFX row: Impact Effect
            'shock':  ((283, 886, 406, 990), 0.55, ('frac', 0.5, 1.0), []),      # VFX row: Ground Shock
            'flame':  ((414, 892, 508, 990), 0.55, ('frac', 0.5, 1.0), []),      # VFX row: Dark Flame
            'circle': ((512, 892, 652, 998), 0.55, ('frac', 0.5, 0.82), []),     # VFX row: Summon Circle (anchor: the disc's centre)
            'trail':  ((660, 900, 785, 985), 0.55, ('frac', 0.9, 0.6), []),      # VFX row: Shadow Trail (anchor: its head)
            'dust':   ((787, 892, 873, 992), 0.55, ('frac', 0.5, 1.0), []),      # VFX row: Dust Cloud
            'mist':   ((875, 892, 972, 990), 0.55, ('frac', 0.5, 1.0), []),      # VFX row: Blood Mist
            'burst':  ((1300, 560, 1536, 692), 0.57, ('frac', 0.5, 1.0), [(1300, 560, 1400, 576)]),   # Area Burst F8
            'rush':   ((372, 790, 620, 817), 0.57, ('frac', 1.0, 1.0), []),      # Charge & Rush F5–F6: the floor smear to its point
            'dive':   ((940, 712, 1100, 830), 0.57, ('frac', 0.5, 1.0), [(940, 712, 990, 830), (940, 772, 1040, 830)]),  # Aerial Dive F4
        },
    },
    'watcher': {
        'sheet': 'mini-boss/style-sheets.png', 'out': 'src/data/watcher-vfx.js', 'const': 'WATCHER_VFX',
        'title': "The Crimson Watcher's VFX",
        # the sheet's row figures stand ~100 px from the ground to the horn tips, the Watcher in game is 50 px: the rows'
        # cuts at 0.5; the VFX row's swatches are drawn a little larger than the figures, so 0.42
        'cuts': {
            'cwSlash':  ((15, 858, 185, 982), 0.42, ('frac', 0.5, 0.5), []),     # VFX row: Spear Slash
            'cwImpact': ((195, 857, 346, 984), 0.42, ('frac', 0.5, 1.0), []),    # VFX row: Impact
            'cwShock':  ((356, 868, 528, 984), 0.42, ('frac', 0.5, 1.0), []),    # VFX row: Ground Shock
            'cwAura':   ((542, 858, 700, 984), 0.42, ('frac', 0.5, 1.0), [(580, 880, 665, 984, 'dark')]),   # VFX row: Dark Aura (the figure inside it cleared)
            'cwMist':   ((880, 862, 1022, 984), 0.42, ('frac', 0.5, 1.0), []),   # VFX row: Blood Mist
            # Ground Slam F8: the burst of pale spikes round the planted spear (the spear and the body cleared)
            'cwBurst':  ((930, 632, 1085, 778), 0.5, ('frac', 0.5, 1.0), [(1004, 632, 1022, 705), (985, 660, 1045, 760, 'dark')]),
            # Sweeping Spin F3: the great crescent (the body inside it cleared)
            'cwSpin':   ((1170, 520, 1310, 612), 0.5, ('frac', 0.5, 0.5), [(1185, 540, 1262, 612, 'dark')]),
            # Skill - Dash F5: the pale smear left behind him (the body cleared); anchor: its head, at the body
            'cwDash':   ((415, 700, 500, 768), 0.5, ('frac', 1.0, 0.6), [(468, 700, 500, 768, 'dark')]),
        },
    },
    'beast': {
        'sheet': 'The Forsaken Beast/style_sheet.png', 'out': 'src/data/beast-vfx.js', 'const': 'BEAST_VFX',
        'title': "The Forsaken Beast's VFX",
        # the attack row's figures stand ~150 px from the ground to the horn tips, the beast in game is 32 px
        'cuts': {
            # Attack F6: the claw's crescent, over the head from behind to the claw in front (the head, stake and body
            # masked out); anchored on F6's root so it keeps its place over the beast
            # (the head and stake cleared; over the body only its dark pixels, so the grey smear inside stays; F5's
            # claw at the left edge cleared; alpha × 1.5 so the smear outlives the shrink to a fifth)
            'crescent': ((1140, 664, 1310, 800), 0.215, ('at', 1223, 862),
                         [(1238, 724, 1274, 760), (1220, 704, 1238, 744), (1140, 664, 1163, 800), (1140, 700, 1292, 800, 'dark')], 1.5),
        },
    },
}

def key(im, box, masks, gain=1.0):
    """RGBA: alpha from the distance to the sheet's grey ground, light and dark strokes both"""
    c = im.crop(box).convert('RGB')
    w, h = c.size
    px = c.load()
    border = [px[x, 0] for x in range(w)] + [px[x, h - 1] for x in range(w)] + [px[0, y] for y in range(h)] + [px[w - 1, y] for y in range(h)]
    lum = lambda p: 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]
    ls = sorted(lum(p) for p in border)
    bg = ls[len(ls) // 2]
    out = Image.new('RGBA', (w, h))
    o = out.load()
    for y in range(h):
        for x in range(w):
            sx, sy = box[0] + x, box[1] + y
            p = px[x, y]
            L = lum(p)
            if any(m[0] <= sx < m[2] and m[1] <= sy < m[3] and (len(m) < 5 or L < bg + 4) for m in masks):
                o[x, y] = (0, 0, 0, 0); continue
            sat = max(p) - min(p)
            a = (L - bg - 8) / max(1, 205 - bg) * 1.5 if L >= bg else (bg - L - 6) / max(1, bg - 12) * 1.6
            a = max(a, (sat - 22) / 70)
            a = max(0.0, min(1.0, a * gain))
            if a < 0.12: a = 0.0
            o[x, y] = (p[0], p[1], p[2], int(round(a * 255)))
    return out

def cut(sheet, box, scale, anchor, masks, gain=1.0):
    k = key(sheet, box, masks, gain)
    bb = k.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox() or (0, 0, k.width, k.height)
    k = k.crop(bb)
    w, h = max(1, round(k.width * scale)), max(1, round(k.height * scale))
    s = k.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    # pixel art: alpha to four steps, nothing faint left as mush
    s.putalpha(s.getchannel('A').point(lambda v: 0 if v < 46 else 110 if v < 110 else 185 if v < 185 else 255))
    if anchor[0] == 'frac':
        a = (round(anchor[1] * w), round(anchor[2] * h))
    else:   # a sheet point, through the crop and the trim
        a = (round((anchor[1] - box[0] - bb[0]) * scale), round((anchor[2] - box[1] - bb[1]) * scale))
    return s, a

def write(spec, sprites):
    out = os.path.join(ROOT, spec['out'])
    lines = [
        '// PROTOTYPE - NOT FOR PRODUCTION',
        f"// GENERATED by tools/cut-vfx.py from refer/enemy/{spec['sheet']}: do not edit, run the tool.",
        f"// {spec['title']} cut from the sheet: w, h, anchor (ax, ay: px in the sprite that sits on the spot),",
        '// rgba (base64, row-major, facing right).',
        f"export const {spec['const']} = {{",
    ]
    for name, (s, (ax, ay)) in sprites.items():
        b64 = base64.b64encode(s.tobytes()).decode()
        lines.append(f"  {name}: {{ w: {s.width}, h: {s.height}, ax: {ax}, ay: {ay}, rgba: '{b64}' }},")
    lines.append('};')
    open(out, 'w').write('\n'.join(lines) + '\n')
    print('wrote', spec['out'], os.path.getsize(out), 'bytes')
    for name, (s, a) in sprites.items():
        print(f'  {name:9s} {s.width}x{s.height} anchor {a}')

def main():
    every = []
    for spec in SHEETS.values():
        sheet = Image.open(os.path.join(REFER, spec['sheet']))
        sprites = {name: cut(sheet, *c) for name, c in spec['cuts'].items()}
        write(spec, sprites)
        every += [s for s, _ in sprites.values()]
    if '--preview' in sys.argv:
        dst = sys.argv[sys.argv.index('--preview') + 1]
        W = sum(s.width for s in every) + 10 * (len(every) + 1)
        Hh = max(s.height for s in every) + 20
        pv = Image.new('RGBA', (W, Hh), (40, 38, 44, 255))
        x = 10
        for s in every:
            pv.alpha_composite(s, (x, 10)); x += s.width + 10
        pv.resize((pv.width * 3, pv.height * 3), Image.NEAREST).save(dst)
        print('preview', dst)

main()
