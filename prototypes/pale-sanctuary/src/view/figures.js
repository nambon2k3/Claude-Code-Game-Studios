// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// Every figure, drawn in code each frame from primitives (no sprite sheets): the hero (knight.js), the Hushed
// Acolyte, the Shadow-crawler and the Bell-Warden (the Forsaken Beast is beast.js, the Hollow Warden hollow.js).
// Each has its own silhouette. Albedo only: the lantern and braziers light them. Eyes and threat marks are fx, unlit,
// so they read in the dark.
// Godot port: these become AnimatedSprite2D / Skeleton2D art; the poses are the animation names.

import { Z } from '../../vendor/pixelcore/pixelcore.js';
import { STONE, WARM, THREAT, IRON, LINEN, BELL, SLATE } from './palette.js';

/** The hero is the knight of temp/knight-sheet: see knight.js. */
export { drawKnight as drawHero } from './knight.js';

const OUT = 0x07080b;
const TAU = Math.PI * 2;

/**
 * The Hushed Acolyte: a tall pale robe, a blindfold, a sickle. Raises the sickle to warn.
 * @param {any} r @param {any} e @param {number} t
 */
export function drawAcolyte(r, e, t) {
  const B = r.batch, b = e.body, f = e.face, x = Math.round(b.x), y = Math.round(b.y), X = (d) => x + d * f;
  B.style({ z: Z.ACTOR, occ: 0, emis: 0, outline: e.flash > 0 ? 0xf0f0f0 : OUT, shade: 'round' });
  const step = e.state === 'patrol' || e.state === 'chase' ? Math.round(Math.sin(t * (e.state === 'chase' ? 12 : 7)) * 1) : 0;
  const lean = e.state === 'windup' ? -2 : e.state === 'slash' ? 4 : e.state === 'chase' ? 2 : 0;
  // robe: a long hanging cone
  B.poly([[X(-4 + lean), y - 24], [X(4 + lean), y - 24], [X(8 + step), y], [X(-8 - step), y]], LINEN[2]);
  B.poly([[X(-8 - step), y], [X(-5 + lean), y - 14], [X(-2), y]], LINEN[1]);
  B.rect(Math.min(X(-6), X(6)), y - 14, 12, 2, LINEN[0]);                      // a cord
  // head: a deep hood bowed forward
  B.circle(X(1 + lean), y - 26, 4, LINEN[2]);
  B.style({ outline: null }).rect(Math.min(X(lean - 1), X(lean + 4)), y - 27, 5, 2, IRON[0]);   // the blindfold
  B.style({ outline: e.flash > 0 ? 0xf0f0f0 : OUT });
  // the sickle
  let hx, hy, ex, ey;
  if (e.state === 'windup') { hx = X(2 + lean); hy = y - 30; ex = X(-4); ey = y - 40; }
  else if (e.state === 'slash') { hx = X(6 + lean); hy = y - 18; ex = X(20); ey = y - 14; }
  else { hx = X(5 + lean); hy = y - 16; ex = X(8); ey = y - 6; }
  B.line(X(lean), y - 20, hx, hy, 2, LINEN[1]);
  B.line(hx, hy, ex, ey, 1.5, IRON[2]);
  B.style({ outline: null }).tri(ex, ey, ex + 5 * f, ey + 1, ex + 2 * f, ey + 4, IRON[3]);
  B.style({ shade: 'flat' });
  // the sigil on the chest: the Fear-touched mark, faint
  r.fx.style({ lit: false, blend: 'add' });
  r.fx.pixel(X(lean + 1), y - 19, THREAT[5], 0.6);
  if (e.state === 'windup') r.fx.star(ex, ey, 3 + (e.t * 10 % 2 | 0), THREAT[6], 0.9);
}

/**
 * The Shadow-crawler: a low, long, many-legged shape of shadow with pale eyes. Only the eyes show in the dark.
 * @param {any} r @param {any} e @param {number} t
 */
export function drawCrawler(r, e, t) {
  const B = r.batch, b = e.body, f = e.face, x = Math.round(b.x), y = Math.round(b.y), X = (d) => x + d * f;
  const crouch = e.state === 'windup' ? 3 : 0, move = Math.abs(b.vx) > 4;
  if (e.kind !== 'eyes') {
    B.style({ z: Z.ACTOR + 0.01, occ: 0, emis: 0, outline: e.flash > 0 ? 0xf0f0f0 : OUT, shade: 'round' });
    for (let k = 0; k < 4; k++) {
      const lx = X(-8 + k * 5), ph = Math.sin(t * 16 + k * 1.7) * (move ? 3 : 0);
      B.line(lx, y - 6 + crouch, lx - 3 * f + ph, y - 1, 1.5, SLATE[0]);
      B.line(lx - 3 * f + ph, y - 1, lx - 2 * f + ph, y, 1, SLATE[0]);
    }
    B.ellipse(X(-1), y - 7 + crouch, 10, 4 - crouch * 0.4, 0, SLATE[1]);
    B.ellipse(X(8), y - 8 + crouch, 4, 3, 0, SLATE[1]);
    // a ragged crest
    for (let k = 0; k < 4; k++) B.tri(X(-8 + k * 4), y - 9 + crouch, X(-6 + k * 4), y - 14 + crouch - (k % 2), X(-4 + k * 4), y - 9 + crouch, SLATE[0]);
    B.style({ shade: 'flat', outline: null });
  }
  // eyes: always seen, blinking now and then; they flare before a lunge
  const blink = (e.blink % 3.1) < 0.12 && e.state === 'lurk';
  if (!blink) {
    r.fx.style({ lit: false, blend: 'add' });
    const flare = e.state === 'windup' ? 1 : 0, ex = X(9), ey = y - 9 + crouch;
    const c = flare ? THREAT[6] : THREAT[5], a = e.kind === 'eyes' ? 0.75 : 0.95;
    r.fx.rect(ex - (f > 0 ? 0 : 1), ey, 2, 1, c, a); r.fx.rect(ex + 3 * f - (f > 0 ? 0 : 1), ey, 2, 1, c, a);
    if (flare) { r.fx.glow(ex + f, ey, 6, THREAT[4], 0.5); }
  }
}

/**
 * The Bell-Warden: armoured and wide, a tall bronze shield in front and a bell-hammer.
 * @param {any} r @param {any} e @param {number} t
 */
export function drawWarden(r, e, t) {
  const B = r.batch, b = e.body, f = e.face, x = Math.round(b.x), y = Math.round(b.y), X = (d) => x + d * f;
  const out = e.flash > 0 ? 0xf0f0f0 : OUT;
  B.style({ z: Z.ACTOR, occ: 0, emis: 0, outline: out, shade: 'round' });
  const step = e.state === 'walk' ? Math.round(Math.sin(t * 6) * 2) : 0;
  const open = e.state === 'stun' || e.state === 'slam';
  // legs
  B.capsule(X(-5), y - 15, X(-5 - step), y - 1, 3.5, 3, IRON[1]);
  B.capsule(X(5), y - 15, X(5 + step), y - 1, 3.5, 3, IRON[2]);
  // body: a heavy cuirass
  B.poly([[X(-10), y - 36], [X(9), y - 36], [X(11), y - 14], [X(-11), y - 14]], IRON[2]);
  B.rect(Math.min(X(-11), X(11)), y - 17, 22, 3, IRON[1]);
  // helm: a bell with a slot
  B.poly([[X(-6), y - 46], [X(6), y - 46], [X(8), y - 36], [X(-8), y - 36]], BELL[2]);
  B.circle(X(0), y - 46, 5, BELL[2]);
  B.style({ outline: null }).rect(Math.min(X(1), X(6)), y - 42, 5, 1, IRON[0]);
  B.style({ outline: out });
  // the hammer behind, raised in the wind-up
  const raise = e.state === 'slamWind' ? Math.min(1, e.t / 0.6) : 0;
  const hx = open ? X(26) : X(-14 + raise * 6), hy = open ? y - 4 : y - 22 - raise * 26;
  B.line(X(-6), y - 30, hx, hy, 3, IRON[1]);
  B.poly([[hx - 6, hy - 4], [hx + 6, hy - 4], [hx + 7, hy + 5], [hx - 7, hy + 5]], BELL[1]);
  // the tower shield in front (lowered when open)
  const sy = open ? y - 22 : y - 40, sx = open ? X(4) : X(12);
  B.poly([[sx - 4, sy], [sx + 4, sy], [sx + 4, sy + 30], [sx, sy + 36], [sx - 4, sy + 30]], BELL[3]);
  B.style({ outline: null }).circle(sx, sy + 14, 2.5, BELL[1]);
  B.style({ shade: 'flat' });
  r.fx.style({ lit: false, blend: 'add' });
  r.fx.rect(Math.min(X(2), X(5)), y - 42, 2, 1, THREAT[5], 0.85);
  if (e.state === 'bashWind' || e.state === 'slamWind') r.fx.star(open ? hx : X(10), open ? hy : y - 46, 3, THREAT[6], 0.9);
}

/**
 * A brazier: an iron bowl on a tripod; cold ash, or flames when lit.
 * @param {any} r @param {any} z @param {number} t
 */
export function drawBrazier(r, z, t) {
  const B = r.batch, x = Math.round(z.x), y = Math.round(z.y);
  B.style({ z: Z.PROP - 0.01, occ: 0, emis: 0, outline: OUT, shade: 'round' });
  B.line(x - 6, y, x - 2, y - 12, 1.5, IRON[1]); B.line(x + 6, y, x + 2, y - 12, 1.5, IRON[1]); B.line(x, y, x, y - 12, 1.5, IRON[2]);
  B.poly([[x - 8, y - 18], [x + 8, y - 18], [x + 5, y - 12], [x - 5, y - 12]], IRON[2]);
  B.style({ outline: null });
  if (!z.lit) {
    // cold: grey ash with two dying embers, so you can find it in the dark
    B.rect(x - 6, y - 19, 12, 2, STONE[2]);
    B.style({ emis: 70 }).pixel(x - 2, y - 19, WARM[2]).pixel(x + 2, y - 19, WARM[1]);
    B.style({ emis: 0, shade: 'flat' }); return;
  }
  const flick = z.flicker > 0 ? (Math.sin(t * 40) > 0 ? 0.4 : 1) : 1;
  B.style({ emis: Math.round(120 * flick) });
  const h1 = 7 + Math.round(Math.sin(t * 13 + x) * 2), h2 = 5 + Math.round(Math.sin(t * 17 + x * 0.3) * 2);
  B.tri(x - 6, y - 18, x + 1, y - 18, x - 3, y - 18 - h1, WARM[5]);
  B.tri(x - 1, y - 18, x + 6, y - 18, x + 3, y - 18 - h2, WARM[5]);
  B.tri(x - 3, y - 18, x + 3, y - 18, x, y - 18 - Math.round(h1 * 0.6), WARM[7]);
  B.style({ emis: 0, shade: 'flat' });
}

/** The dash relic on its dais, behind an iron grille until the Bell-Warden falls. */
export function drawRelic(r, p, t, open, taken) {
  const B = r.batch, x = p.x, y = p.y;
  if (!taken) {
    const bob = Math.round(Math.sin(t * 2.5) * 2);
    B.style({ z: Z.PROP - 0.02, occ: 0, emis: 60, outline: OUT, shade: 'round' });
    B.poly([[x - 4, y - 22 + bob], [x + 4, y - 22 + bob], [x + 6, y - 12 + bob], [x - 6, y - 12 + bob]], BELL[4]);
    B.circle(x, y - 23 + bob, 2, BELL[4]);
    B.style({ emis: 0, outline: null, shade: 'flat' });
    r.fx.style({ lit: false, blend: 'add' });
    if ((t * 1.7) % 2 < 0.3) r.fx.star(x + 3, y - 18 + bob, 3, 0xfff0c0, 0.8);
  }
  if (!open) {
    B.style({ z: Z.PROP - 0.04, occ: 0, outline: OUT, shade: 'flat' });
    for (let k = -12; k <= 12; k += 4) B.rect(x + k, y - 34, 2, 34, IRON[2]);
    B.rect(x - 14, y - 34, 28, 2, IRON[3]);
  }
}

/** The arena's portcullis. */
export function drawGate(r, closed, t) {
  if (!closed) return;
  const B = r.batch;
  B.style({ z: Z.PROP - 0.03, occ: 255, outline: OUT, shade: 'flat' });
  for (let k = 2; k < 32; k += 6) B.rect(k, 14 * 16, 3, 80, IRON[2]);
  for (let yy = 14 * 16 + 8; yy < 19 * 16; yy += 18) B.rect(0, yy, 32, 2, IRON[3]);
  B.style({ occ: 0 });
}

/** The lore note pinned on the watch ledge. */
export function drawNote(r, p, t, read) {
  const B = r.batch;
  B.style({ z: Z.PROP - 0.02, occ: 0, outline: OUT, shade: 'flat' });
  B.rect(p.x - 4, p.y - 9, 8, 9, LINEN[3]);
  B.style({ outline: null }).rect(p.x - 2, p.y - 7, 4, 1, LINEN[1]).rect(p.x - 2, p.y - 5, 3, 1, LINEN[1]);
  if (!read) { r.fx.style({ lit: false, blend: 'add' }); if ((t * 1.3) % 2 < 0.35) r.fx.star(p.x + 3, p.y - 9, 3, 0xfff0d0, 0.8); }
}

/** The bar on the near side of the shortcut door. */
export function drawDoorBar(r, p, open) {
  if (open || p.side !== 'near') return;
  const B = r.batch;
  B.style({ z: Z.WALL - 0.08, occ: 0, outline: OUT, shade: 'round' });
  B.rect(p.x - 15, p.y - 24, 30, 4, BELL[2]);
  B.rect(p.x - 17, p.y - 26, 3, 8, IRON[2]); B.rect(p.x + 14, p.y - 26, 3, 8, IRON[2]);
  B.style({ shade: 'flat' });
}

/** The great bell of the belfry, hanging over the arena. */
export function drawGreatBell(r, x, y, t, swing, silent) {
  const B = r.batch, a = swing * Math.sin(t * 3);
  const bx = Math.round(x + a * 10), by = y;
  B.style({ z: Z.WALL - 0.06, occ: 0, outline: OUT, shade: 'round' });
  B.line(x, 32, bx, by - 22, 2, IRON[1]);
  B.poly([[bx - 10, by - 22], [bx + 10, by - 22], [bx + 18, by + 6], [bx - 18, by + 6]], silent ? BELL[2] : BELL[3]);
  B.circle(bx, by - 22, 10, silent ? BELL[2] : BELL[3]);
  B.rect(bx - 19, by + 4, 38, 3, BELL[1]);
  B.style({ shade: 'flat', outline: null });
}
