// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-18
//
// The enemies' VFX as sprites cut from their style sheets (src/data/hollow-vfx.js, beast-vfx.js: tools/cut-vfx.py),
// drawn pixel by pixel into the fx layer, unlit, normal blend (the black spatter darkens what is behind it, the pale
// shards lighten it, as on the sheet). Animated by masks, never by redrawing: rise (shown from the floor up), drop (from
// the top down), wipe (from the leading side back), dissolve (pixels break away, faint ones first), alpha, scale, flip.
// Godot port: each cut is a Sprite2D texture; the masks are one canvas_item shader with rise / wipe / dissolve uniforms.

import { HOLLOW_VFX } from '../data/hollow-vfx.js';
import { BEAST_VFX } from '../data/beast-vfx.js';

/** every cut, by name (the two sheets' names do not collide) */
const CUTS = { ...HOLLOW_VFX, ...BEAST_VFX };
import { FX_POINT_STRIDE } from '../../vendor/pixelcore/pixelcore.js';

/** @type {Record<string, { w: number, h: number, ax: number, ay: number, c: Uint32Array, a: Float32Array }>} */
const SPR = {};
/** a decoded cut: colour and alpha per pixel */
function sprite(name) {
  let s = SPR[name];
  if (s) return s;
  const d = CUTS[name], bin = atob(d.rgba), n = d.w * d.h, c = new Uint32Array(n), a = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    c[i] = (bin.charCodeAt(o) << 16) | (bin.charCodeAt(o + 1) << 8) | bin.charCodeAt(o + 2);
    a[i] = bin.charCodeAt(o + 3) / 255;
  }
  s = SPR[name] = { w: d.w, h: d.h, ax: d.ax, ay: d.ay, c, a };
  return s;
}
/** a stable 0..1 per pixel and seed */
const hash = (x, y, s) => { const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.719) * 43758.5453; return v - Math.floor(v); };

let BUF = new Float32Array(4096 * FX_POINT_STRIDE);

/**
 * Draw a cut from the sheet with its anchor on (x, y).
 * @param {any} fx the fx batch
 * @param {string} name a HOLLOW_VFX key
 * @param {number} x @param {number} y world px
 * @param {{ flip?: boolean, scale?: number, sy?: number, alpha?: number, rise?: number, drop?: number, wipe?: number,
 *   dissolve?: number, seed?: number }} [o] rise / drop / wipe: share shown (1 = all); dissolve: share gone
 */
export function drawVfx(fx, name, x, y, o = {}) {
  const s = sprite(name), sc = o.scale ?? 1, sy = (o.sy ?? 1) * sc, al = o.alpha ?? 1;
  if (al <= 0.01) return;
  const W = Math.max(1, Math.round(s.w * sc)), H = Math.max(1, Math.round(s.h * sy));
  const ax = Math.round(s.ax * sc), ay = Math.round(s.ay * sy), flip = !!o.flip;
  const rise = o.rise ?? 1, drop = o.drop ?? 1, wipe = o.wipe ?? 1, dis = o.dissolve ?? 0, seed = o.seed ?? 0;
  if (BUF.length < W * H * FX_POINT_STRIDE) BUF = new Float32Array(W * H * FX_POINT_STRIDE);
  let n = 0;
  const fadeD = 1 - 0.6 * Math.min(1, dis);   // what is left fades as it breaks away (no grit of dark specks)
  const x0 = Math.round(x), y0 = Math.round(y);
  for (let j = 0; j < H; j++) {
    if (H - j > rise * H + 0.5) continue;                 // rise: only the rows within rise × H of the floor
    if (j > drop * H + 0.5) continue;                     // drop: only the rows within drop × H of the top
    const srcY = Math.min(s.h - 1, Math.floor(j / sy));
    for (let i = 0; i < W; i++) {
      if (W - i > wipe * W + 0.5) continue;               // wipe: from the leading (right, facing) side back
      const srcX = Math.min(s.w - 1, Math.floor(i / sc)), k = srcY * s.w + srcX, a = s.a[k];
      if (a <= 0) continue;
      if (dis > 0 && hash(srcX, srcY, seed) * 0.8 + a * 0.2 < dis) continue;
      const o2 = n * FX_POINT_STRIDE;
      BUF[o2] = x0 + (flip ? ax - i : i - ax); BUF[o2 + 1] = y0 + j - ay; BUF[o2 + 2] = 1;
      BUF[o2 + 3] = s.c[k]; BUF[o2 + 4] = a * al * fadeD; BUF[o2 + 5] = 0;
      n++;
    }
  }
  fx.style({ lit: false, blend: 'normal' });
  fx.points(BUF, n);
}

/**
 * The sheets' four-point flare (the Hollow Warden's main pose, by the halo): a long thin vertical ray, a cross ray about
 * half as long, both fading to their tips, and a bright core. Drawn, not cut: at game size the sheet's 1 px rays would
 * scale away. Additive.
 * @param {any} fx @param {number} x @param {number} y @param {number} k size and strength 0..1 @param {number} color
 */
export function drawFlare(fx, x, y, k, color) {
  if (k <= 0.02) return;
  const cx = Math.round(x), cy = Math.round(y), v = Math.round(3 + 8 * k), h = Math.round(2 + 4 * k);
  fx.style({ lit: false, blend: 'add' });
  for (let i = 1; i <= v; i++) { const a = 0.9 * k * (1 - i / (v + 1)); fx.rect(cx, cy - i, 1, 1, color, a); fx.rect(cx, cy + i, 1, 1, color, a * 0.8); }
  for (let i = 1; i <= h; i++) { const a = 0.8 * k * (1 - i / (h + 1)); fx.rect(cx - i, cy, 1, 1, color, a); fx.rect(cx + i, cy, 1, 1, color, a); }
  fx.rect(cx, cy, 1, 1, 0xfff6e8, Math.min(1, 1.2 * k));
  fx.glow(cx, cy, 3 + 3 * k, color, 0.3 * k);
}

/** the size of a cut, px: { w, h } */
export function vfxSize(name) { const s = sprite(name); return { w: s.w, h: s.h }; }
