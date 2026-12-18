// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-18
//
// Move VFX shared by the Hollow Warden (hollow.js) and the Forsaken Beast (beast.js): dust, rock chips, floor cracks,
// air rings and wind streaks, each raised on a beat of a move and drawn as a pure function of its age.

import { LINEN, IRON } from './palette.js';

const TAU = Math.PI * 2;
const h1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---- the moves' VFX (the Warden sheet's VFX row: Dust Cloud, Ground Shock, Impact, Shadow Trail; and the wind of each move)
// Each move lists beats: [s into the state, kind, params]. An emission's look is a pure function of its age, its seed
// and where it was raised, so a frozen strip frame shows it, the game shows it on the sim clock, and what a move raised
// keeps settling after the move ends (it moves to a short linger list when the state changes). World-fixed: the dust
// stays where it was kicked up. Positions are whole px; no Math.random.
//   dust   puffs that billow out (push: px/s in face units, 0 = both ways; inward: drawn toward the feet), rise, fade
//   chips  rock chips thrown up, falling under gravity and resting on the floor
//   crack  a jagged bright split running along the floor (both ways)
//   ring   a flattened ring of air pushed out from the impact
//   streak wind lines left in the air (dir: 'back' behind the face, 'fwd', 'down' / 'up', 'radial')
export const D = (o) => ({ k: 'dust', dx: 0, dy: 0, n: 5, spread: 16, push: 0, rise: 8, r0: 1, r1: 4, life: 0.8, a: 0.5, ...o });
export const CH = (o) => ({ k: 'chips', dx: 0, n: 8, speed: 110, life: 0.8, ...o });
export const CR = (o) => ({ k: 'crack', dx: 0, len: 50, life: 0.6, ...o });
export const RG = (o) => ({ k: 'ring', dx: 0, dy: 1, r: 30, squash: 0.22, life: 0.4, ...o });
export const ST = (o) => ({ k: 'streak', dx: 0, dy: 30, n: 4, spreadY: 30, spreadX: 10, len: 20, speed: 0, dir: 'back', life: 0.22, ...o });

/** draw one emission em at age a (s) */
export function drawEmission(fx, em, a) {
  const P = em.p, f = em.f, life = P.life;
  if (a < 0 || a > life) return;
  const k = 1 - a / life, X = em.x + f * (P.dx || 0), Y = em.y, sd = em.seed;
  if (P.k === 'dust') {
    fx.style({ lit: false, blend: 'normal' });
    for (let i = 0; i < P.n; i++) {
      const u = h1(sd + i * 3.1), w = h1(sd + i * 7.7), side = P.push === 0 ? (i & 1 ? 1 : -1) : Math.sign(P.push) * f;
      const sp = (Math.abs(P.push) || 70) * (0.4 + 0.6 * w), drag = P.slow ? 1.5 : 4, out = (sp * (1 - Math.exp(-drag * a))) / drag;
      let px = X + side * (u * P.spread * 0.4 + out), py = Y - P.dy - P.rise * (1 - Math.exp(-2 * a)) * (0.5 + u);
      if (P.inward) { const s0 = (i & 1 ? 1 : -1) * P.spread * (0.6 + 0.4 * u); px = X + s0 * k; py = Y - P.rise * (1 - k) * (0.4 + w); }
      const r = P.r0 + (P.r1 - P.r0) * (1 - Math.exp(-3 * a)) * (0.6 + 0.6 * w);
      const al = Math.min(0.75, P.a * 1.3) * k * Math.min(1, a / 0.05);
      const R = Math.max(1, Math.round(r * 1.15)), cx = Math.round(px), cy = Math.round(py - R * 0.5);
      // a billow, wider than tall: a darker underside, the pale body, a light top, and a thinner wisp beside it (the
      // sheet's Dust Cloud: pale, layered, soft-edged; layered alphas so it never reads as a solid rock)
      const rx = Math.max(1, Math.round(R * 1.35)), ry = Math.max(1, Math.round(R * 0.85));
      fx.ellipse(cx, cy + Math.round(R * 0.3), rx, Math.max(1, Math.round(ry * 0.7)), LINEN[1], al * 0.45);
      fx.ellipse(cx, cy, rx, ry, LINEN[2], al * 0.45);
      if (R > 1) fx.ellipse(cx - Math.round(R * 0.3), cy - Math.round(R * 0.35), Math.max(1, Math.round(rx * 0.55)), Math.max(1, Math.round(ry * 0.5)), LINEN[3], al * 0.4);
      if (R > 2) fx.ellipse(cx + Math.round(side * R * 1.4), cy - Math.round(R * 0.6), Math.max(1, Math.round(R * 0.8)), Math.max(1, Math.round(R * 0.45)), LINEN[2], al * 0.3);
    }
  } else if (P.k === 'chips') {
    fx.style({ lit: false, blend: 'normal' });
    for (let i = 0; i < P.n; i++) {
      const u = h1(sd + i * 5.3), w = h1(sd + i * 9.1), vx = (u - 0.5) * 2 * P.speed, vy = -(0.5 + 0.5 * w) * P.speed * 1.2;
      const px = X + vx * a, py = Math.min(Y - 1, Y + vy * a + 450 * a * a), sz = w < 0.35 ? 2 : 1;
      fx.rect(Math.round(px), Math.round(py), sz, sz, i % 3 ? IRON[3] : LINEN[2], Math.min(1, k * 2.5));
    }
  } else if (P.k === 'crack') {
    fx.style({ lit: false, blend: 'add' });
    const L = P.len * Math.min(1, a / 0.15), n = Math.ceil(L / 3);
    for (const sdir of [1, -1]) {
      let px = X, py = Y - 1;
      for (let i = 0; i < n; i++) {
        const nx = X + sdir * (i + 1) * 3, ny = Y - 1 - (h1(sd + i * 2.3 + sdir) < 0.3 ? 1 : 0);
        fx.line(Math.round(px), py, Math.round(nx), ny, 1, LINEN[3], 0.7 * k * (1 - i / (n + 2)));
        px = nx; py = ny;
      }
    }
  } else if (P.k === 'ring') {
    fx.style({ lit: false, blend: 'add' });
    fx.ring(Math.round(X), Math.round(Y - P.dy), Math.round(P.r * (0.25 + 0.75 * (1 - Math.exp(-7 * a)))), 1, LINEN[3], 0.7 * k, P.squash);
    fx.ring(Math.round(X), Math.round(Y - P.dy), Math.round(P.r * 0.8 * (0.25 + 0.75 * (1 - Math.exp(-7 * a)))), 1, LINEN[2], 0.4 * k, P.squash);
  } else if (P.k === 'streak') {
    fx.style({ lit: false, blend: 'add' });
    for (let i = 0; i < P.n; i++) {
      const u = h1(sd + i * 4.7), w = h1(sd + i * 6.1);
      let dxv = -f, dyv = 0;
      if (P.dir === 'fwd') dxv = f; else if (P.dir === 'down') { dxv = 0; dyv = 1; } else if (P.dir === 'up') { dxv = 0; dyv = -1; }
      else if (P.dir === 'radial') { const an = (i / P.n) * TAU + u * 0.3; dxv = Math.cos(an); dyv = Math.sin(an) * 0.6; }
      const r0 = P.dir === 'radial' ? 12 : 0;
      const sx = X + (P.dir === 'radial' ? 0 : (u - 0.5) * P.spreadX) + dxv * (r0 + P.speed * a);
      const sy = Y - P.dy + (P.dir === 'radial' ? 0 : (w - 0.5) * P.spreadY) + dyv * (r0 + P.speed * a);
      const l = P.len * (0.6 + 0.4 * w) * k;
      fx.line(Math.round(sx), Math.round(sy), Math.round(sx - dxv * l), Math.round(sy - dyv * l), 1, LINEN[3], 0.8 * k);
    }
  }
}

/** where the body was `back` s ago in this state, at constant vx (the default for runMoveFx) */
const backAtVx = (e, back) => ({ x: e.body.x - (e.body.vx || 0) * back, y: e.body.y });

/**
 * Draw what a move raised: the current state's beats (pure function of its clock) and what earlier states raised
 * (lingering in world space). Keeps its bookkeeping on e (fxS, fxT, fxL, fxPos, fxEntry, ...).
 * @param {any} fx @param {any} e @param {number} clock sim s
 * @param {Record<string, [number, any][]>} table beats of each state: [s into the state, emission]
 * @param {(e: any, back: number) => { x: number, y: number }} [bodyBack] where the body was `back` s ago
 */
export function runMoveFx(fx, e, clock, table, bodyBack = backAtVx) {
  const st = e.state, T = e.t, f = e.face, seed0 = (e.fxEntry ?? 0) * 101 + 17;
  // a new entry into a state: what the last one raised lingers in world space
  if (e.fxS !== undefined && (e.fxS !== st || T < e.fxT - 1e-6)) {
    const beats = table[e.fxS] || [];
    e.fxL = (e.fxL || []).filter((em) => clock - em.start <= em.p.life);
    beats.forEach(([bt, p], i) => {
      if (bt > e.fxT || e.fxT - bt > p.life) return;
      const at = e.fxPos?.[i] ?? { x: e.fxX - (e.fxVx || 0) * (e.fxT - bt), y: e.fxY };
      e.fxL.push({ p, f: e.fxF, x: at.x, y: at.y, seed: seed0 + i * 13, start: e.fxClock - (e.fxT - bt) });
    });
    e.fxEntry = (e.fxEntry ?? 0) + 1; e.fxPos = {};
  }
  e.fxS = st; e.fxT = T; e.fxClock = clock; e.fxX = e.body.x; e.fxY = e.body.y; e.fxVx = e.body.vx; e.fxF = f;
  const seed = (e.fxEntry ?? 0) * 101 + 17;
  if (e.fxL) for (const em of e.fxL) drawEmission(fx, em, clock - em.start);
  // this state's beats
  (table[st] || []).forEach(([bt, p], i) => {
    if (bt > T) return;
    const pos = e.fxPos || (e.fxPos = {}), at = pos[i] || (pos[i] = bodyBack(e, T - bt));   // where it was raised, kept
    drawEmission(fx, { p, f, x: at.x, y: at.y, seed: seed + i * 13 }, T - bt);
  });
}
