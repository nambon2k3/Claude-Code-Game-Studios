// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-18
//
// The Forsaken Beast (refer/enemy/The Forsaken Beast/style_sheet.png): a hunched biped on long legs with a raised
// heel, long arms ending in bone claws, a bone-white skull mask with swept horns, a spiked bone yoke over the
// shoulders, a ragged black mantle trailing behind, a pole and a sword stuck in its back, bone plates and rags at the
// waist. Drawn each frame as a code rig on the figure kit (createFigure): the sheet is MEASURED, never pasted (it is one
// flattened RGB image with no part layers: a cut-out rig from it would be a sticker with its light painted in).
//
// Rig (rest space: u forward, v up, × H, (0, 0) = between the feet on the ground):
//   root (CharacterBody's feet) ─ pelvis ─┬─ upper body (rotates about the pelvis by `bow`): belly, chest, back hump,
//                                          │    stake + sword, mantle, yoke, strap
//                                          │    ├─ neck ─ head (skull, horns, socket; its own `head` angle)
//                                          │    ├─ near shoulder ─ elbow ─ wrist ─ claws   (IK to a wrist target)
//                                          │    └─ far shoulder ─ elbow ─ wrist ─ claws    (IK, one step darker)
//                                          ├─ near hip ─ knee ─ ankle ─ toes  (IK to an ankle target, knee forward)
//                                          ├─ far hip ─ knee ─ ankle ─ toes   (one step darker)
//                                          └─ waist bones + loin rags (stay with the pelvis)
// Every joint of the rest pose is REF below; beastJoints() reports the drawn joints in the same units, so a check
// compares them by number (main.js ?scene=beast&joints=1, window.game.beastJoints()).
// Godot port: one Skeleton2D with the bones named as in REF; the hard bone parts (skull, yoke, waist plates, claws,
// stake, sword) are rigid Sprite2D children of their bone; the mantle and rags are a Polygon2D with weights or a
// verlet strip; the poses below become AnimationPlayer tracks (idle, walk, windup, swipe, recover, hurt, dying).

import { createFigure, liveStyle, Z } from '../../vendor/pixelcore/pixelcore.js';
import { tune } from '../tune.js';
import { UNDER, KCLOTH, ROPE, METAL, CLOAK, THREAT, BONE, HIDE } from './palette.js';
import { BEAST_HIT, beastClawBox } from '../sim/enemies.js';
import { D, CH, RG, ST, drawEmission, runMoveFx } from './movefx.js';
import { drawVfx } from './vfxsprite.js';

const OUT = 0x07080b, FLASH = 0xf0f0f0;
const TAU = Math.PI * 2;
/** height of the beast from the ground to its horn tips, px (the hero's helm is ~37: on the sheet's scale
 * reference the beast stands ~0.86 of the human silhouette) */
export const BEAST_H = 32;
const H = BEAST_H;

/**
 * Joints of the rest pose, × H, measured on the sheet's main pose (sheet px: ground row y 530, root x 210 midway
 * between the feet, H = 380 px from the ground to the horn tips; a 0.1 H grid laid over it). Profile facing right.
 * `est` = estimated, not read off a mark: the sheet has no joint markers, so EVERY joint is read from the drawn
 * anatomy; the ones marked est are hidden under cloth or plates on the sheet.
 */
export const REF = {
  pelvis: [0.02, 0.48, 'est: under the waist plates'],
  hipN: [0.07, 0.46, 'est: under the waist plates'], hipF: [-0.04, 0.46, 'est: under the waist plates'],
  kneeN: [0.22, 0.30, ''], kneeF: [-0.14, 0.27, 'est: under the mantle'],
  ankleN: [0.14, 0.08, ''], ankleF: [-0.25, 0.09, ''],
  toeN: [0.31, 0.0, ''], toeF: [-0.13, 0.0, ''],
  chest: [0.10, 0.70, 'est: mass centre'],
  neck: [0.20, 0.79, 'est: under the yoke'],
  head: [0.30, 0.78, ''], jaw: [0.40, 0.62, ''],
  shN: [0.18, 0.71, 'est: under the yoke'], shF: [0.02, 0.73, 'est: under the yoke'],
  elN: [0.31, 0.50, ''], elF: [-0.14, 0.58, ''],
  wrN: [0.35, 0.32, ''], wrF: [-0.18, 0.42, ''],
  clawN: [0.40, 0.17, ''], clawF: [-0.16, 0.27, ''],
};
// bone lengths × H, from REF (both sides of a pair share one length, except the far arm: on the sheet it is
// foreshortened to ~0.9 of the near one, the body being turned a little toward the viewer)
const THIGH = 0.215, SHIN = 0.215, FOOT = 0.19, UPPER = 0.245, FORE = 0.185, HAND = 0.07, CLAW = 0.10, FAR_ARM = 0.9;
/** the rest foot pitch (ankle above the toes), radians below horizontal */
const PITCH0 = Math.atan2(0.085, 0.17);

/** a stable hash in 0..1 for jagged edges and tears */
const h1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const PARTS = {
  mantle: { ramp: HIDE, pattern: (u, v) => (h1(Math.floor(u * 0.5) + Math.floor(v * 0.25) * 7) < 0.3 ? -1 : 0) },
  legF: { ramp: HIDE, dim: 1 },
  footF: { ramp: HIDE, dim: 1 },
  armF: { ramp: HIDE, dim: 1 },
  handF: { ramp: BONE, dim: 1, base: 3 },
  stake: { ramp: ROPE },
  sword: { ramp: METAL, finish: 'metal', base: 3 },
  torso: { ramp: HIDE, pattern: (u, v) => (Math.floor(v) % 3 === 0 && u > 1 ? 1 : 0) },   // sinew bands on the chest
  neck: { ramp: HIDE, join: 'torso' },
  strap: { ramp: CLOAK, flat: true },
  legN: { ramp: HIDE },
  footN: { ramp: HIDE },
  talon: { ramp: BONE, base: 3 },
  rags: { ramp: KCLOTH, pattern: (u) => (h1(Math.floor(u * 0.7) + 5) < 0.3 ? -1 : 0) },
  bones: { ramp: BONE, base: 3 },
  armN: { ramp: HIDE },
  bracer: { ramp: BONE, base: 3 },
  handN: { ramp: BONE, base: 3 },
  yoke: { ramp: BONE, base: 3, pattern: (u, v) => (h1(Math.floor(u * 0.4) * 3 + Math.floor(v * 0.5)) < 0.22 ? -1 : 0) },
  skull: { ramp: BONE, finish: 'gloss', base: 4 },   // the one near-white part, as on the sheet; the other bone a step down (grey plates)
  socket: { ramp: UNDER, flat: true },
};

const mkFig = (outline) => createFigure({ size: [76, 60], outline, parts: PARTS });
const FIG = mkFig(OUT), FIG_FLASH = mkFig(FLASH);
const STYLE = liveStyle({ z: Z.ACTOR + 0.004, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });

// ---- the pose ------------------------------------------------------------------------------------
// One vector of scalars; a state writes a target, the drawn pose follows it (no pop between states).
const DROP = 0, BOW = 1, LEAN = 2, HEAD = 3, NWU = 4, NWV = 5, FWU = 6, FWV = 7;
const NAU = 8, NAV = 9, FAU = 10, FAV = 11, NP = 12, FP = 13, FLOW = 14, LIFT = 15, SPREAD = 16, EYE = 17, N = 18;
// rest: wrists relative to their shoulder, ankles at REF (offset 0)
const REST = new Float64Array(N);
REST[NWU] = REF.wrN[0] - REF.shN[0]; REST[NWV] = REF.wrN[1] - REF.shN[1];
REST[FWU] = REF.wrF[0] - REF.shF[0]; REST[FWV] = REF.wrF[1] - REF.shF[1];

/**
 * Attack keys after the sheet's attack row (7 drawn frames, though it is labelled 8). Each: the pose channels
 * [drop px, bow, lean, head, near wrist u v (from its shoulder), far wrist u v, near ankle du dv, far ankle du dv,
 * near pitch, far pitch, mantle flow, lift, claw spread].
 *  F1 ready crouch · F2 weight back, the claw arm drawn back low · F3 reared up, the claw raised high and forward
 *  F4 the lunge: low and forward, the claw sweeping low in front · F5 the claw thrown up high in front
 *  F6 the crescent: the claw brought down to chest height, its arc above · F7 recovery: a wide low crouch
 */
const K = {
  F1: [2, 0.10, 0.0, 0.0, 0.18, -0.30, -0.10, -0.30, 0.02, 0, -0.04, 0, 0, 0, 0.04, 0, 0.2],
  F2: [3, -0.05, -0.02, 0.15, -0.18, -0.20, 0.10, -0.28, 0.06, 0, -0.06, 0, 0, 0, 0.02, 0, 0.4],
  F3: [-1, -0.35, -0.03, 0.25, 0.12, 0.40, 0.15, -0.15, 0.06, 0, -0.06, 0, 0, 0, 0.0, 0.04, 1.0],
  F4: [4, 0.45, 0.06, -0.10, 0.40, -0.30, -0.22, -0.10, 0.14, 0, -0.10, 0, 0, 0.3, 0.16, 0.08, 1.0],
  F5: [1, 0.05, 0.03, 0.15, 0.28, 0.38, -0.20, -0.20, 0.14, 0, -0.10, 0, 0, 0.2, 0.18, 0.10, 0.8],
  F6: [2, 0.25, 0.04, 0.0, 0.42, 0.02, -0.18, -0.25, 0.14, 0, -0.10, 0, 0, 0.1, 0.14, 0.12, 0.6],
  F7: [3, 0.25, 0.03, -0.05, 0.30, -0.36, -0.06, -0.36, 0.12, 0, -0.12, 0, 0, 0, 0.06, 0.02, 0.3],
};
/** windup phase w (0..1) → keys; swipe phase s; recover phase (F7 then the rest pose) */
const WINDUP_KEYS = [[0, K.F1], [0.4, K.F2], [0.85, K.F3], [1, K.F3]];
const SWIPE_KEYS = [[0, K.F3], [0.2, K.F4], [0.55, K.F5], [0.85, K.F6], [1, K.F6]];
const HURT_KEY = [1, -0.28, -0.03, 0.32, -0.04, -0.24, -0.26, -0.12, -0.02, 0, 0.02, 0, 0, 0, -0.10, 0.04, 0.6];
/** dying: reel, knees buckle, fall forward onto the knees and face, then lie still */
const DIE_KEYS = [
  [0, HURT_KEY],
  [0.18, [2, -0.32, -0.04, 0.42, -0.02, 0.0, -0.30, -0.05, -0.02, 0, 0.02, 0, 0, 0, -0.12, 0.06, 1.0]],
  [0.45, [8, 0.45, 0.02, -0.15, 0.20, -0.40, -0.05, -0.38, -0.06, 0.04, -0.02, 0.02, 0.8, 0.6, 0.02, -0.04, 0.2]],
  [0.7, [9, 1.2, 0.04, -0.35, 0.34, -0.30, 0.10, -0.30, -0.10, 0.05, -0.04, 0.03, 1.1, 0.9, -0.04, -0.06, 0]],
  [1, [9, 1.25, 0.04, -0.4, 0.36, -0.30, 0.12, -0.30, -0.10, 0.05, -0.04, 0.03, 1.1, 0.9, -0.04, -0.08, 0]],
];
const FEET_CH = [NAU, NAV, FAU, FAV, NP, FP];
const KEY_CH = [DROP, BOW, LEAN, HEAD, NWU, NWV, FWU, FWV, NAU, NAV, FAU, FAV, NP, FP, FLOW, LIFT, SPREAD];

/** smoothstep-eased interpolation of a key list at x, into out */
function keyed(keys, x, out) {
  let i = 0;
  while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const [a0, k0] = keys[i], [a1, k1] = keys[i + 1];
  let t = a1 > a0 ? Math.min(1, Math.max(0, (x - a0) / (a1 - a0))) : 1;
  t = t * t * (3 - 2 * t);
  for (let j = 0; j < KEY_CH.length; j++) out[KEY_CH[j]] = k0[j] + (k1[j] - k0[j]) * t;
}
// ---- the walk (sheet row 2, 8 frames): a low prowl, the hips 1 px down, the head bobbing, the arms swinging
// opposite the legs. Driven by the TOE: while a foot is down its toe stays planted (it moves back in rest space exactly
// as fast as the body moves forward), the heel peels up in the last third of the stance, then the foot swings
// through. The ankle (the IK target) is placed from the toe. Per leg phase q (0..1): stance, then the swing.
const W_STANCE = 0.62;            // share of a cycle a foot is down
const W_REACH = 0.18;             // × H: how far ahead of its walk home a foot lands (and behind it leaves)
const W_LIFT = 0.12;              // × H: how high the swing foot rises
/** px of ground per full cycle (two steps): the planted foot moves 2 × reach while the body moves the same */
export const BEAST_CYCLE_PX = (2 * W_REACH * H) / W_STANCE;
// the walk's narrower stance: toe homes move in from REF by these (× H)
const W_HOME_N = -0.06, W_HOME_F = 0.13;
/** the heel lift at toe-off, radians of extra pitch */
const W_HEEL = 0.9;
/** one leg at leg phase q: writes its ankle offset from REF (du, dv × H) and extra pitch. toe = REF toe + home. */
function walkLeg(q, out, iu, iv, ip, toe, ank, home) {
  let u, v, p;
  if (q < W_STANCE) {
    const k = q / W_STANCE, e = Math.min(1, Math.max(0, (k - 0.6) / 0.4));
    u = W_REACH * (1 - 2 * k); v = 0; p = W_HEEL * e * e * (3 - 2 * e);          // planted; the heel peels up
  } else {
    const k = (q - W_STANCE) / (1 - W_STANCE), e = k * k * (3 - 2 * k);
    u = W_REACH * (-1 + 2 * e); v = W_LIFT * Math.sin(Math.PI * k); p = W_HEEL * (1 - e);   // the swing, toes down
  }
  const pitch = PITCH0 + p, tu = toe[0] + home + u, tv = v;
  out[iu] = tu - Math.cos(pitch) * FOOT - ank[0]; out[iv] = tv + Math.sin(pitch) * FOOT - ank[1]; out[ip] = p;
}

const TGT = new Float64Array(N);
/**
 * The target pose for an enemy's state at its own clock.
 * @param {any} e beast @param {number} t seconds (the scene clock)
 */
function targetPose(e, t, out) {
  out.set(REST);
  const st = e.state;
  if (st === 'idle' || st === 'ref') {
    if (st === 'ref') return;
    // sheet row 1: 8 held frames a breath (1.6 s): the hunch rises and sinks, the head lags, the claws sway
    const f = Math.floor(((t % 1.6) / 1.6) * 8) / 8, b = Math.sin(TAU * f), hb = Math.sin(TAU * f - 0.9);
    out[DROP] = b > 0.3 ? 1 : 0; out[BOW] = 0.04 * b; out[HEAD] = 0.06 * hb;
    out[NWU] += 0.02 * hb; out[NWV] += 0.015 * b; out[FWU] -= 0.015 * hb; out[FWV] += 0.015 * b;
    out[FLOW] = 0.02 * hb; out[LIFT] = 0.01 * b; out[SPREAD] = 0.15 + 0.1 * b;
    return;
  }
  if (st === 'walk') {
    const q = (((e.walkD ?? 0) / BEAST_CYCLE_PX) % 1 + 1) % 1, sw = Math.sin(TAU * q);
    walkLeg(q, out, NAU, NAV, NP, REF.toeN, REF.ankleN, W_HOME_N); walkLeg((q + 0.5) % 1, out, FAU, FAV, FP, REF.toeF, REF.ankleF, W_HOME_F);
    const mid = Math.abs(Math.cos(TAU * 2 * q));                      // 1 at each mid-stance
    out[DROP] = 1 + (mid > 0.7 ? 1 : 0); out[BOW] = 0.08; out[LEAN] = 0.02;
    out[HEAD] = -0.04 + 0.05 * Math.cos(TAU * 2 * q);
    out[NWU] += -0.07 * sw; out[NWV] += 0.03 * Math.max(0, -sw);      // the near arm swings with the far leg
    out[FWU] += 0.07 * sw; out[FWV] += 0.03 * Math.max(0, sw);
    out[FLOW] = 0.08 + 0.02 * Math.sin(TAU * 2 * q); out[LIFT] = 0.03; out[SPREAD] = 0.3;
    return;
  }
  const tmp = TGT_KEY;
  if (st === 'windup') keyed(WINDUP_KEYS, Math.min(1, e.t / tune.beast_windup), tmp);
  else if (st === 'swipe') keyed(SWIPE_KEYS, Math.min(1, e.t / tune.beast_swipe), tmp);
  else if (st === 'recover') {
    const k = Math.min(1, e.t / tune.beast_recover);
    keyed([[0, K.F6], [0.2, K.F7], [0.6, K.F7], [1, ZERO_KEY]], k, tmp);
  } else if (st === 'hurt') keyed([[0, HURT_KEY], [0.6, HURT_KEY], [1, ZERO_KEY]], Math.min(1, e.t / tune.beast_hurt), tmp);
  else if (st === 'dying') keyed(DIE_KEYS, Math.min(1, e.t / tune.beast_death), tmp);
  else return;
  // a key holds wrists relative to the shoulder (absolute) and ankles as offsets; the rest supplies nothing else
  for (const c of KEY_CH) out[c] = tmp[c];
  if (st === 'windup') out[EYE] = Math.min(1, Math.max(0, (e.t / tune.beast_windup - 0.45) / 0.3));
}
const TGT_KEY = new Float64Array(N);
/** the rest pose written as a key (so a recovery eases back to it) */
const ZERO_KEY = KEY_CH.map((c) => REST[c]);

// ---- building the figure -------------------------------------------------------------------------
const PU = new Float32Array(40), PV = new Float32Array(40), A2 = [0, 0];
/** the joints of the last build, × H, in rest space (beastJoints) */
const JOUT = /** @type {Record<string, [number, number]>} */ ({});
const jot = (name, u, v) => { JOUT[name] = [u / H, v / H]; };
/** root-relative px of the near claw tip and the socket of the last build */
const CLAW_PX = [0, 0], SOCKET_PX = [0, 0];

/**
 * Build one pose into the figure.
 * @param {any} fig @param {Float64Array} p pose @param {number} face ±1 @param {number} t
 */
function build(fig, p, face, t) {
  fig.begin({ turn: face });
  const P = fig.part;
  const drop = Math.round(p[DROP]), bow = p[BOW], lean = p[LEAN] * H;
  const pu = REF.pelvis[0] * H, pv = REF.pelvis[1] * H - drop;
  const cb = Math.cos(bow), sb = Math.sin(bow);
  /** an upper-body rest point (× H) → posed rest px: turned about the pelvis by bow, shifted by lean */
  const T = (u, v, o = A2) => { const du = u * H - pu, dv = v * H - REF.pelvis[1] * H; o[0] = pu + du * cb + dv * sb + lean; o[1] = pv - du * sb + dv * cb; return o; };
  /** a pelvis-bound rest point (× H) → posed px (moves with the drop only) */
  const L = (u, v, o = A2) => { o[0] = u * H; o[1] = v * H - drop; return o; };
  const polyT = (pts) => { for (let i = 0; i < pts.length; i++) { T(pts[i][0], pts[i][1]); PU[i] = A2[0]; PV[i] = A2[1]; } return pts.length; };
  const flow = p[FLOW] * H, lift = p[LIFT] * H;
  jot('pelvis', pu, pv);

  // -- the mantle: from the back hump down and back, a ragged hem that streams back with speed
  {
    const top = [[0.06, 0.86], [-0.12, 0.92], [-0.28, 0.80], [-0.40, 0.62]];
    let k = polyT(top);
    const a = [-0.48, 0.50], b = [-0.06, 0.26], n = 11;
    for (let i = 0; i <= n; i++) {
      const s = i / n, u = a[0] + (b[0] - a[0]) * s, v = a[1] + (b[1] - a[1]) * s;
      const d = i & 1 ? 0.10 * (0.6 + h1(i + 3)) : 0.02 * h1(i * 5);
      T(u - d * 0.55, v - d * 0.85);
      const w = Math.max(0, Math.min(1, (0.9 * H - A2[1]) / (0.7 * H)));   // the lower, the more it streams
      PU[k] = A2[0] - flow * w + Math.sin(t * 6 + i * 1.7) * 0.012 * H * w; PV[k] = A2[1] + lift * w; k++;
    }
    T(-0.02, 0.55); PU[k] = A2[0]; PV[k++] = A2[1];
    fig.poly(PU, PV, k, P.mantle);
  }

  // -- the legs: IK from the hip to the ankle target (knee forward), the foot from the ankle to the toes
  const leg = (side) => {
    const n = side === 0, hip = n ? REF.hipN : REF.hipF, ank = n ? REF.ankleN : REF.ankleF;
    const au = (ank[0] + p[n ? NAU : FAU]) * H, av = Math.max(0, ank[1] + p[n ? NAV : FAV]) * H;
    L(hip[0], hip[1]); const hu = A2[0], hv = A2[1];
    fig.limb(hu, hv, au, av, THIGH * H, SHIN * H, 1, 2.5, 1.7, 1.2, n ? P.legN : P.legF);
    const j = fig.joint;
    let pitch = PITCH0 + p[n ? NP : FP];
    pitch = Math.min(pitch, Math.asin(Math.min(1, j.ev / (FOOT * H))));            // the toes never go under the ground
    const tu = j.eu + Math.cos(pitch) * FOOT * H, tv = Math.max(0, j.ev - Math.sin(pitch) * FOOT * H);
    fig.capsule(j.eu, j.ev, tu, tv, 1.3, 0.9, n ? P.footN : P.footF);
    for (let c = 0; c < 2; c++) {                                                 // two hooked talons
      const a = -pitch - 0.5 + c * 0.55;
      fig.capsule(tu, tv, tu + Math.cos(a) * 0.06 * H, Math.max(0, tv + Math.sin(a) * 0.06 * H), 0.6, 0.4, P.talon);
    }
    const s = n ? 'N' : 'F';
    jot('hip' + s, hu, hv); jot('knee' + s, j.ju, j.jv); jot('ankle' + s, j.eu, j.ev); jot('toe' + s, tu, tv);
  };
  leg(1);

  // -- the arms: IK from the shoulder to the wrist target (elbow back), bone claws from the wrist
  const arm = (side) => {
    const n = side === 0, sh = n ? REF.shN : REF.shF;
    T(sh[0], sh[1]); const su = A2[0], sv = A2[1];
    const wu = su + p[n ? NWU : FWU] * H, wv = sv + p[n ? NWV : FWV] * H;
    // near elbow out and forward (as on the sheet), far elbow back
    const ls = n ? 1 : FAR_ARM;
    fig.limb(su, sv, wu, wv, UPPER * ls * H, FORE * ls * H, n ? 1 : -1, 1.9, 1.4, 1.1, n ? P.armN : P.armF);
    const j = fig.joint, du = j.eu - j.ju, dv = j.ev - j.jv, a0 = Math.atan2(dv, du);
    if (n) {                                                                       // a bone guard on the elbow, a spike back
      fig.capsule(j.ju - du * 0.05, j.jv - dv * 0.05, j.ju + du * 0.35, j.jv + dv * 0.35, 1.4, 1.0, P.bracer);
      fig.capsule(j.ju, j.jv, j.ju - 0.06 * H, j.jv + 0.03 * H, 0.9, 0.4, P.bracer);
    }
    const ku = j.eu + Math.cos(a0) * HAND * H, kv = j.ev + Math.sin(a0) * HAND * H;
    const part = n ? P.handN : P.handF;
    fig.capsule(j.eu, j.ev, ku, kv, 1.2, 1.3, part);
    const spread = 0.25 + 0.35 * p[SPREAD];
    let tipU = ku, tipV = kv;
    for (let c = -1; c <= 1; c++) {                                               // three hooked claws, curling in
      const a = a0 + c * spread, mu = ku + Math.cos(a) * CLAW * 0.6 * H, mv = kv + Math.sin(a) * CLAW * 0.6 * H;
      const a2 = a + 0.6, eu = mu + Math.cos(a2) * CLAW * 0.5 * H, ev = mv + Math.sin(a2) * CLAW * 0.5 * H;
      fig.capsule(ku, kv, mu, mv, 0.8, 0.6, part); fig.capsule(mu, mv, eu, ev, 0.6, 0.4, part);
      if (c === 0) { tipU = eu; tipV = ev; }
    }
    const s = n ? 'N' : 'F';
    jot('sh' + s, su, sv); jot('el' + s, j.ju, j.jv); jot('wr' + s, j.eu, j.ev); jot('claw' + s, tipU, tipV);
    if (n) { fig.at(tipU, tipV, A2); CLAW_PX[0] = A2[0]; CLAW_PX[1] = A2[1]; }
  };
  arm(1);

  // -- what is stuck in the back: a long pole, and a sword driven in at a slant
  {
    const [a0, a1] = [T(0.04, 0.80).slice(), T(0.08, 1.12).slice()];
    fig.capsule(a0[0], a0[1], a1[0], a1[1], 0.9, 0.7, P.stake);
    const [b0, b1] = [T(-0.02, 0.83).slice(), T(-0.09, 0.99).slice()];
    fig.capsule(b0[0], b0[1], b1[0], b1[1], 0.7, 0.7, P.stake);
    const [g0, g1] = [T(-0.08, 0.90).slice(), T(-0.02, 0.93).slice()];
    fig.capsule(g0[0], g0[1], g1[0], g1[1], 0.6, 0.6, P.sword);
  }

  // -- the body: belly over the pelvis, the chest forward, the back hump under the yoke
  { T(0.04, 0.57); fig.ellipse(A2[0], A2[1], 0.10 * H, 0.13 * H, P.torso, -bow - 0.15); }
  { T(0.11, 0.69); fig.ellipse(A2[0], A2[1], 0.13 * H, 0.11 * H, P.torso, -bow - 0.35); }
  { T(-0.01, 0.78); fig.ellipse(A2[0], A2[1], 0.12 * H, 0.09 * H, P.torso, -bow); }
  jot('chest', ...T(0.10, 0.70));
  // the neck: from the chest forward to the skull
  const head = REF.head;
  T(0.17, 0.77); const n0u = A2[0], n0v = A2[1];
  T(REF.neck[0], REF.neck[1]); jot('neck', A2[0], A2[1]);
  T(head[0], head[1]); const hu = A2[0], hv = A2[1];
  fig.capsule(n0u, n0v, hu, hv, 1.6, 1.2, P.neck);
  { T(0.16, 0.78); const s0 = A2.slice(); T(0.02, 0.60); fig.capsule(s0[0], s0[1], A2[0], A2[1], 0.5, 0.5, P.strap); }

  leg(0);

  // -- the waist: loin rags hanging between the legs, bone plates and shards on the belt
  {
    let k = 0;
    L(-0.04, 0.49); PU[k] = A2[0]; PV[k++] = A2[1]; L(0.13, 0.49); PU[k] = A2[0]; PV[k++] = A2[1];
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const s = i / n, u = 0.14 - 0.19 * s, d = i & 1 ? 0.16 + 0.10 * h1(i + 9) : 0.06 * h1(i + 2);
      L(u, 0.40 - d); PU[k] = A2[0] - flow * 0.5 * (d / 0.26); PV[k] = A2[1] + lift * 0.5; k++;
    }
    fig.poly(PU, PV, k, P.rags);
    k = 0;
    for (const [u, v] of [[-0.05, 0.53], [0.06, 0.55], [0.15, 0.51], [0.14, 0.45], [0.07, 0.41], [0.0, 0.45], [-0.06, 0.47]]) { L(u, v); PU[k] = A2[0]; PV[k++] = A2[1]; }
    fig.poly(PU, PV, k, P.bones);
    for (const [u0, v0, u1, v1] of [[0.11, 0.45, 0.13, 0.35], [0.03, 0.44, 0.01, 0.37]]) {
      L(u0, v0); const x0 = A2[0], y0 = A2[1]; L(u1, v1); fig.capsule(x0, y0, A2[0], A2[1], 0.7, 0.4, P.bones);
    }
  }

  arm(0);

  // -- the yoke: a spiked bone plate over both shoulders (over the near arm's root, as on the sheet)
  {
    const k = polyT([[-0.15, 0.85], [-0.04, 0.93], [0.10, 0.95], [0.22, 0.90], [0.25, 0.84], [0.14, 0.80], [0.02, 0.79], [-0.10, 0.80]]);
    fig.poly(PU, PV, k, P.yoke);
    T(0.17, 0.80); fig.ellipse(A2[0], A2[1], 0.07 * H, 0.04 * H, P.yoke, -bow - 0.3);
    for (const [u0, v0, u1, v1] of [[-0.06, 0.90, -0.17, 0.99], [0.05, 0.93, 0.01, 1.03], [0.16, 0.91, 0.23, 0.99], [-0.13, 0.84, -0.22, 0.86]]) {
      const s0 = T(u0, v0).slice(); T(u1, v1); fig.capsule(s0[0], s0[1], A2[0], A2[1], 1.0, 0.4, P.yoke);
    }
  }

  // -- the skull mask: long, beaked, a dark socket; two horns swept back. Turned by its own angle on the neck.
  {
    const a = p[HEAD] - bow * 0.5, ca = Math.cos(a), sa = Math.sin(a);
    const S = (u, v) => { A2[0] = hu + (u * ca - v * sa) * H; A2[1] = hv + (u * sa + v * ca) * H; return A2; };
    for (const [u0, v0, u1, v1, r0] of [[0.05, 0.07, 0.03, 0.21, 1.1], [0.0, 0.06, -0.11, 0.16, 1.0]]) {
      const s0 = S(u0, v0).slice(); S(u1, v1); fig.capsule(s0[0], s0[1], A2[0], A2[1], r0, 0.4, P.skull);
    }
    let k = 0;
    for (const [u, v] of [[-0.05, 0.06], [0.02, 0.10], [0.07, 0.08], [0.12, 0.01], [0.13, -0.06], [0.10, -0.16], [0.07, -0.10], [0.02, -0.07], [-0.05, -0.02]]) {
      S(u, v); PU[k] = A2[0]; PV[k++] = A2[1];
    }
    fig.poly(PU, PV, k, P.skull);
    S(0.07, 0.0); fig.line(A2[0], A2[1], A2[0] + 0.5, A2[1], P.socket);           // the socket: 1 px of dark
    fig.at(A2[0], A2[1], SOCKET_PX);
    jot('head', hu, hv); S(0.10, -0.16); jot('jaw', A2[0], A2[1]);
  }
  fig.finish();
}

/** the joints of the last build, × H, rest space (u forward, v up); a QA check compares them with REF */
export function beastJoints() { return JSON.parse(JSON.stringify(JOUT)); }

/**
 * Build a state's exact target pose (no easing) without drawing it: what a check measures.
 * @param {any} e beast or stand-in @param {number} t scene seconds
 * @returns {{ joints: Record<string, [number, number]>, clawX: number, clawY: number }} claw tip in world px
 */
export function measureBeast(e, t) {
  targetPose(e, t, TGT);
  build(FIG, Float64Array.from(TGT), e.face, t);
  return { joints: beastJoints(), clawX: e.body.x + CLAW_PX[0], clawY: e.body.y + CLAW_PX[1] };
}

// ---- the moves' dust and wind (the Hollow Warden's kit, movefx.js, at the Beast's half scale) ----------------------
// Beats are [s into the state, emission], set from the tuned durations. Rearing: the hind foot scrapes back, then dust
// is drawn in to the feet as it gathers. Swipe: the push-off kicks dust back, wind trails the lunge, the feet skid as
// the lunge stops (the claw's own crescent is the sheet's, drawBeast). Recover: the crouch settles. Hurt: a short skid
// back. Dying: a puff as the knees hit, then dust, chips and a ring of air as the body comes down. Walk: footfalls.
let FX_KEY = '', FX_TABLE = /** @type {Record<string, [number, any][]>} */ ({});
function beastFx() {
  const W = tune.beast_windup, S = tune.beast_swipe, Dt = tune.beast_death, key = `${W},${S},${Dt}`;
  if (key === FX_KEY) return FX_TABLE;
  FX_KEY = key;
  FX_TABLE = {
    windup: [
      [0.05 * W, D({ dx: -3, n: 3, push: -30, spread: 6, rise: 2, r1: 2, life: 0.45, a: 0.35 })],
      ...[0.3, 0.5, 0.7].map((b) => [b * W, D({ dx: 4, n: 2, spread: 16, inward: true, rise: 7, r1: 1.8, life: 0.35, a: 0.3 })]),
    ],
    swipe: [
      [0, D({ dx: -5, n: 5, push: -90, spread: 6, rise: 4, r1: 3.5, life: 0.6, a: 0.5 })],
      [0, RG({ dx: -3, r: 12, life: 0.25 })],
      ...[0, 0.15, 0.3].map((b) => [b * S, ST({ dir: 'back', dx: -9, dy: 14, n: 3, spreadY: 16, spreadX: 6, len: 12, life: 0.16 })]),
      [0.5 * S, D({ dx: 10, n: 4, push: 50, spread: 8, rise: 4, r1: 3, life: 0.55, a: 0.45 })],
    ],
    recover: [[0, D({ dx: 6, n: 3, spread: 10, rise: 3, r1: 2.5, life: 0.6, a: 0.35 })]],
    hurt: [[0, D({ dx: -2, n: 3, push: -40, spread: 5, rise: 3, r1: 2.5, life: 0.45, a: 0.4 })]],
    dying: [
      [0.45 * Dt, D({ n: 4, spread: 10, rise: 4, r1: 3, life: 0.7, a: 0.4 })],
      [0.7 * Dt, D({ dx: 10, n: 8, spread: 22, rise: 6, r0: 1.5, r1: 4.5, life: 1.0, a: 0.55 })],
      [0.7 * Dt, CH({ dx: 10, n: 5, speed: 70, life: 0.6 })],
      [0.7 * Dt, RG({ dx: 10, r: 18, life: 0.35 })],
    ],
  };
  return FX_TABLE;
}
const FOOT_PUFF = D({ n: 2, spread: 3, push: 0, rise: 2, r0: 1, r1: 2, life: 0.4, a: 0.28 });
/**
 * The Beast's dust and wind: its moves' beats, what they left lingering, and a puff at each footfall of the prowl.
 * @param {any} fx @param {any} e @param {number} clock sim s
 */
function drawBeastFx(fx, e, clock) {
  runMoveFx(fx, e, clock, beastFx());
  const st = e.state, f = e.face;
  if (st === 'walk' && Math.abs(e.body.vx) > 4) {
    // the last three plants: the near foot lands at each whole cycle, the far one half a cycle later
    const half = BEAST_CYCLE_PX / 2, wd = e.walkD ?? 0, n = Math.floor(wd / half), dir = Math.sign(e.body.vx);
    for (let k = n; k > n - 3 && k >= 0; k--) {
      const since = wd - k * half, a = since / Math.abs(e.body.vx);
      const toe = (k & 1 ? REF.toeF[0] + W_HOME_F : REF.toeN[0] + W_HOME_N) + W_REACH;
      drawEmission(fx, { p: FOOT_PUFF, f, x: e.body.x - dir * since + f * toe * H, y: e.body.y, seed: 900 + k * 7 }, a);
    }
  }
}

/**
 * Draw the Forsaken Beast.
 * @param {any} r renderer @param {any} e the enemy (enemies.js createBeast; or a stand-in with kind, body, face,
 *   state, t, flash, walkD) @param {number} t scene seconds
 * @param {{ snap?: boolean, joints?: boolean, boxes?: boolean }} [o] snap: draw the target pose with no easing (QA
 *   strips); joints: mark every joint; boxes: draw the hurt box and the live claw box
 * @returns {{ clawX: number, clawY: number }} the near claw tip in world px
 */
export function drawBeast(r, e, t, o = {}) {
  const x = Math.round(e.body.x), y = Math.round(e.body.y), f = e.face;
  // a live enemy animates on its sim clock (hit-stop, a dropped frame or a stepped test cannot desync pose and hit
  // box); a stand-in with no sim (the QA strips, the figures scene) runs on the scene clock
  t = e.clock ?? t;
  // the drawn pose follows the state's target: fast in the strike, slower elsewhere (no pop on a state change)
  targetPose(e, t, TGT);
  if (!e.bp || o.snap) { e.bp = Float64Array.from(TGT); e.bpT = t; }
  const dt = Math.min(0.1, Math.max(0, t - (e.bpT ?? t))); e.bpT = t;
  const rate = e.state === 'swipe' ? 45 : e.state === 'walk' ? 40 : e.state === 'dying' ? 14 : 22;
  const kk = 1 - Math.exp(-rate * dt);
  for (let i = 0; i < N; i++) e.bp[i] += (TGT[i] - e.bp[i]) * kk;
  e.bp[EYE] = TGT[EYE];
  // once a walk is under way the feet take their exact targets: an eased planted foot would trail and slide
  if (e.state === 'walk' && e.t > 0.15) for (const c of FEET_CH) e.bp[c] = TGT[c];
  const fig = e.flash > 0 ? FIG_FLASH : FIG;
  build(fig, e.bp, f, t);
  drawBeastFx(r.fx, e, t);
  const B = r.batch;
  B.style(STYLE); fig.draw(B, x, y);
  B.style({ z: Z.ACTOR, occ: 0, emis: 0, outline: null, shade: 'flat' });
  const cx = x + CLAW_PX[0], cy = y + CLAW_PX[1];
  // the telegraph: the dark socket kindles violet as the claw goes up (the sheet's socket is black: this is the
  // game's Fear-touched eye, shown only in the wind-up so the strike reads in the dark)
  if (e.bp[EYE] > 0) {
    r.fx.style({ lit: false, blend: 'add' });
    const ex = x + Math.round(SOCKET_PX[0]), ey = y + Math.round(SOCKET_PX[1]);
    r.fx.rect(ex - (f > 0 ? 0 : 1), ey, 2, 1, THREAT[6], 0.95 * e.bp[EYE]);
    if (e.bp[EYE] > 0.6) r.fx.glow(ex, ey, 6, THREAT[4], 0.45 * e.bp[EYE]);
  }
  // the swipe's crescent: the sheet's Attack F6, cut from it (src/data/beast-vfx.js), on F6's root so it keeps its place
  // over the beast. It comes over from the top as the claw rises (F4–F6), holds while the claw box is live, and breaks
  // away early in the crouch
  if (e.trail) e.trail.length = 0;
  const sw = e.state === 'swipe' ? e.t / tune.beast_swipe : e.state === 'recover' ? 1 + e.t / tune.beast_swipe : -1;
  if (sw >= 0.4 && sw < 1.7) {
    drawVfx(r.fx, 'crescent', e.body.x, e.body.y, { flip: f < 0, drop: Math.min(1, (sw - 0.4) / 0.4),
      dissolve: sw > 0.95 ? (sw - 0.95) / 0.75 : 0, seed: 5 });
  }
  if (o.joints) {
    r.fx.style({ lit: false, blend: 'normal' });
    for (const k of Object.keys(JOUT)) {
      const [u, v] = JOUT[k];
      fig.at(u * H, v * H, A2);
      r.fx.rect(x + Math.round(A2[0]), y + Math.round(A2[1]), 1, 1, k.endsWith('N') ? 0x40ff60 : k.endsWith('F') ? 0x40a0ff : 0xff4040, 1);
    }
  }
  if (o.boxes) {
    r.fx.style({ lit: false, blend: 'normal' });
    const hb = { x: e.body.x - e.body.hw, y: e.body.y - e.body.h, w: e.body.hw * 2, h: e.body.h };
    outline(r, hb, 0x40a0ff);
    const s = e.state === 'swipe' ? e.t / tune.beast_swipe : -1;
    if (s >= BEAST_HIT[0] && s <= BEAST_HIT[1]) outline(r, beastClawBox(e), 0xff4040);
  }
  return { clawX: cx, clawY: cy };
}
/** a 1 px box outline in fx */
function outline(r, b, c) {
  const x = Math.round(b.x), y = Math.round(b.y), w = Math.round(b.w), h = Math.round(b.h);
  r.fx.rect(x, y, w, 1, c, 0.9); r.fx.rect(x, y + h - 1, w, 1, c, 0.9); r.fx.rect(x, y, 1, h, c, 0.9); r.fx.rect(x + w - 1, y, 1, h, c, 0.9);
}
