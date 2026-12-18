// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-18
//
// The Hollow Warden, the Blessed Host of the Belfry (refer/enemy/boss_The Hollow Warden/style-sheet.png): a tall
// armoured knight in a hood, a pale mask with dark holes under a crown of spires, a halo behind the head, spiked
// pauldrons, scale-mail chest, a tattered cloak that frays into thorned tendrils and hanging chains, armoured
// greaves, a long spear in the near hand and a chain flail in the far one.
// Drawn each frame as a code rig on the figure kit (createFigure) for the body; the spear, the flail and the halo are
// rigid pieces drawn on the batch at the rig's joints. The sheet is MEASURED, never pasted (one flattened RGB image,
// no part layers, no joint marks).
//
// Rig (rest space: u forward, v up, × H, (0, 0) between the feet):
//   root ─ pelvis ─┬─ upper body (turns about the pelvis by `bow`): torso, belt, cloak, thorns, chains, pauldrons
//                  │    ├─ neck ─ head (own angle): hood, mask, holes, crown; the halo rides behind it
//                  │    ├─ near shoulder ─ elbow ─ wrist ─ gauntlet ─ SPEAR (rigid, its own angle, held at 55 %)
//                  │    └─ far shoulder ─ elbow ─ wrist ─ gauntlet ─ flail (rigid chain + spiked weight), or a
//                  │       second grip on the spear shaft when `two` = 1
//                  ├─ near hip ─ knee ─ ankle ─ toe (knee forward; greave and knee guard)
//                  ├─ far hip ─ knee ─ ankle ─ toe
//                  └─ front rags (stay with the pelvis)
// Every boss state of enemies.js keeps its logic; each gets the sheet's animation for it (HOLLOW-WARDEN-RIG.md).
// Godot port: Skeleton2D with the bones named as in REF; spear, flail, halo, mask and crown rigid Sprite2D children.

import { createFigure, liveStyle, Z } from '../../vendor/pixelcore/pixelcore.js';
import { tune } from '../tune.js';
import { D, CH, CR, RG, ST, drawEmission, runMoveFx } from './movefx.js';
import { drawVfx, drawFlare } from './vfxsprite.js';
import { UNDER, KCLOTH, LINEN, ROPE, METAL, IRON, CLOAK, THREAT, WARM } from './palette.js';

const OUT = 0x07080b, FLASH = 0xf6f6ff;
const TAU = Math.PI * 2;
/** height from the ground to the tip of the crown's tallest spire, px (about 1.8 × the hero) */
export const HOLLOW_H = 66;
const H = HOLLOW_H;

/**
 * Joints of the rest pose, × H, profile facing right. Heights (v) from the sheet's main pose (sheet px: ground row
 * y 580, spire tip y 42, H = 538); forward offsets (u) from Idle frame 1 (ground y 160, root x 409, H = 98), the main
 * pose being a three-quarter view. The sheet has no joint marks: every joint is read from the drawn anatomy; `est`
 * where cloth or plate hides it.
 */
export const REF = {
  pelvis: [0.0, 0.46, 'est: under the cloak and belt'],
  hipN: [0.03, 0.45, 'est: under the tabard'], hipF: [-0.04, 0.45, 'est: under the cloak'],
  kneeN: [0.08, 0.24, 'knee guard'], kneeF: [-0.10, 0.24, 'est: under the cloak'],
  ankleN: [0.10, 0.06, ''], ankleF: [-0.15, 0.06, ''],
  toeN: [0.18, 0.0, ''], toeF: [-0.07, 0.0, ''],
  chest: [0.03, 0.60, 'est: mass centre'],
  neck: [0.07, 0.70, 'est: under the hood'],
  head: [0.10, 0.75, 'mask pivot'], chin: [0.16, 0.68, 'mask tip'], crown: [0.05, 1.0, 'tallest spire'],
  shN: [0.04, 0.65, 'est: under the pauldron'], shF: [-0.03, 0.66, 'est: under the cloak'],
  elN: [0.07, 0.53, ''], elF: [-0.07, 0.53, 'est: under the cloak'],
  wrN: [0.14, 0.45, 'spear hand'], wrF: [-0.05, 0.42, 'flail hand'],
  spearTip: [0.33, 0.20, ''],
};
// bone lengths × H, each the distance between its two REF joints (per side: the sheet's three-quarter view
// foreshortens the near arm and leg); the spear from the main pose (0.70 H, held at 55 % from the butt).
const dist = (a, b) => Math.hypot(REF[a][0] - REF[b][0], REF[a][1] - REF[b][1]);
const THIGH = [dist('hipN', 'kneeN'), dist('hipF', 'kneeF')], SHIN = [dist('kneeN', 'ankleN'), dist('kneeF', 'ankleF')];
const UPPER = [dist('shN', 'elN'), dist('shF', 'elF')], FORE = [dist('elN', 'wrN'), dist('elF', 'wrF')];
const FOOT = 0.10, SPEAR = 0.70, GRIP = 0.55;
const PITCH0 = Math.asin(0.06 / FOOT);

const h1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const PARTS = {
  cloak: { ramp: UNDER, base: 1, pattern: (u, v) => (h1(Math.floor(u * 0.35) + Math.floor(v * 0.2) * 5) < 0.28 ? -1 : 0) },
  thorn: { ramp: IRON, dim: 1 },
  chain: { ramp: IRON, base: 3 },
  legF: { ramp: IRON, dim: 1 },
  footF: { ramp: IRON, dim: 1, base: 2 },
  armF: { ramp: IRON, dim: 1 },
  gauntF: { ramp: IRON, dim: 1, base: 2 },
  torso: { ramp: IRON, base: 2, pattern: (u, v) => (Math.floor(v * 0.5 + Math.abs(u) * 0.35) % 2 === 0 ? -1 : 0) },   // scale-mail chevrons
  belt: { ramp: ROPE },
  legN: { ramp: IRON },
  greave: { ramp: IRON, finish: 'metal', base: 2 },
  footN: { ramp: IRON, finish: 'metal', base: 2 },
  rags: { ramp: KCLOTH, base: 1, pattern: (u) => (h1(Math.floor(u * 0.5) + 3) < 0.3 ? -1 : 0) },
  sash: { ramp: CLOAK, flat: true },
  hood: { ramp: UNDER },
  mask: { ramp: METAL, finish: 'gloss', base: 4 },
  crown: { ramp: METAL, base: 4 },
  holes: { ramp: UNDER, flat: true },
  armN: { ramp: IRON },
  gauntN: { ramp: IRON, finish: 'metal', base: 2 },
  paulN: { ramp: IRON, finish: 'metal', base: 2 },
};
const mkFig = (outline) => createFigure({ size: [92, 96], outline, parts: PARTS });
const FIG = mkFig(OUT), FIG_FLASH = mkFig(FLASH);
const STYLE = liveStyle({ z: Z.ACTOR - 0.005, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });

// ---- the pose: one vector; a state writes a target, the drawn pose follows it -----------------------
const DROP = 0, BOW = 1, LEAN = 2, HEAD = 3, NWU = 4, NWV = 5, FWU = 6, FWV = 7, NAU = 8, NAV = 9, FAU = 10, FAV = 11;
const NP = 12, FP = 13, FLOW = 14, LIFT = 15, SPR = 16, TWO = 17, N = 18;
const FEET_CH = [NAU, NAV, FAU, FAV, NP, FP];
const REST = new Float64Array(N);
REST[NWU] = REF.wrN[0] - REF.shN[0]; REST[NWV] = REF.wrN[1] - REF.shN[1];
REST[FWU] = REF.wrF[0] - REF.shF[0]; REST[FWV] = REF.wrF[1] - REF.shF[1];
REST[SPR] = Math.atan2(REF.spearTip[1] - REF.wrN[1], REF.spearTip[0] - REF.wrN[0]);

/** a key: the rest pose with these channels set (wrists from their shoulder, ankles as offsets from REF) */
function K(o) {
  const k = Float64Array.from(REST);
  if (o.drop !== undefined) k[DROP] = o.drop; if (o.bow !== undefined) k[BOW] = o.bow;
  if (o.lean !== undefined) k[LEAN] = o.lean; if (o.head !== undefined) k[HEAD] = o.head;
  if (o.nw) { k[NWU] = o.nw[0]; k[NWV] = o.nw[1]; } if (o.fw) { k[FWU] = o.fw[0]; k[FWV] = o.fw[1]; }
  if (o.na) { k[NAU] = o.na[0]; k[NAV] = o.na[1]; } if (o.fa) { k[FAU] = o.fa[0]; k[FAV] = o.fa[1]; }
  if (o.np !== undefined) k[NP] = o.np; if (o.fp !== undefined) k[FP] = o.fp;
  if (o.flow !== undefined) k[FLOW] = o.flow; if (o.lift !== undefined) k[LIFT] = o.lift;
  if (o.spear !== undefined) k[SPR] = o.spear; if (o.two !== undefined) k[TWO] = o.two;
  return k;
}
const KR = K({});
// Attack - Heavy Swing (sheet row, 5 drawn of 8): F1 stance · F2 the spear raised overhead and back · F3 brought over
// in front · F4 low and forward · F5 a deep crouch, the crescent sweeping the ground in front
const SW_RAISED = K({ drop: 3, bow: -0.12, lean: -0.02, head: 0.12, nw: [-0.02, 0.20], fw: [-0.06, 0.18], two: 1, spear: 2.5, na: [0.04, 0], fa: [-0.04, 0], flow: -0.04 });
const SW_OVER = K({ drop: 5, bow: 0.2, head: 0.05, nw: [0.22, -0.04], fw: [0.12, -0.04], two: 1, spear: 0.15, na: [0.08, 0], fa: [-0.06, 0], flow: 0.08 });
const SW_LOW = K({ drop: 10, bow: 0.45, lean: 0.05, head: -0.05, nw: [0.24, -0.20], fw: [0.14, -0.18], two: 1, spear: -0.25, na: [0.12, 0], fa: [-0.10, 0], fp: 0.3, flow: 0.14, lift: 0.06 });
const SW_THRU = K({ drop: 12, bow: 0.5, lean: 0.06, head: -0.05, nw: [0.22, -0.26], fw: [0.10, -0.22], two: 1, spear: -0.08, na: [0.12, 0], fa: [-0.12, 0], fp: 0.3, flow: 0.16, lift: 0.04 });
const SWEEP_WIND = [[0, K({ drop: 1, bow: 0.05, nw: [0.06, -0.10], two: 0.6, spear: -0.3 })], [0.45, SW_RAISED], [1, K({ ...unK(SW_RAISED), drop: 4 })]];
const SWEEP = [[0, SW_OVER], [0.12, SW_LOW], [0.45, SW_THRU], [1, SW_THRU]];   // raised → over is the easing's first ticks
// Jump / Aerial Dive / Land: a deep crouch; rising with the legs tucked and the spear forward; the dive, spear point
// down, cloak flaring up; the landing crouch with the spear driven in (Land F1–F4), rising
const LEAP_CROUCH = K({ drop: 12, bow: 0.35, head: -0.05, nw: [0.06, -0.26], fw: [-0.10, -0.22], spear: -0.5, na: [0.04, 0], fa: [-0.04, 0], flow: 0.04 });
const LEAP_WIND = [[0, K({ drop: 2, bow: 0.1 })], [0.6, LEAP_CROUCH], [1, LEAP_CROUCH]];
const RISE = K({ bow: 0.2, nw: [0.18, -0.10], fw: [-0.14, -0.06], spear: -0.15, na: [-0.02, 0.16], fa: [-0.08, 0.10], np: 0.5, fp: 0.5, flow: 0.18, lift: -0.04 });
const DIVE = K({ bow: 0.3, nw: [0.14, -0.24], fw: [0.06, -0.22], two: 1, spear: -1.35, na: [0.02, 0.06], fa: [-0.06, 0.04], np: 0.6, fp: 0.6, flow: 0.04, lift: 0.28 });
const LAND_HIT = K({ drop: 16, bow: 0.55, head: -0.1, nw: [0.18, -0.36], fw: [0.04, -0.30], two: 1, spear: -1.4, na: [0.10, 0], fa: [-0.10, 0], fp: 0.4, flow: -0.06, lift: 0.2 });
const LAND = [[0, LAND_HIT], [0.3, K({ ...unK(LAND_HIT), drop: 14 })], [1, K({ drop: 2, bow: 0.08 })]];
// Skill - Ground Slam (6 drawn of 8): gather, the spear raised high in both hands, driven point-down into the floor;
// spires of stone burst round him (twice: the second, softer, toll)
const SL_GATHER = K({ drop: 2, bow: 0.2, head: -0.1, nw: [0.08, -0.16], fw: [0.04, -0.14], two: 1, spear: -1.45 });
const SL_HIGH = K({ bow: -0.12, head: 0.18, nw: [0.04, 0.30], fw: [-0.01, 0.28], two: 1, spear: 1.5, flow: -0.02, lift: 0.04 });
const SL_DOWN = K({ drop: 10, bow: 0.35, head: -0.05, nw: [0.16, -0.14], fw: [0.10, -0.12], two: 1, spear: -1.45, na: [0.06, 0], fa: [-0.06, 0], flow: 0.04, lift: 0.16 });
const TOLL_WIND = [[0, SL_GATHER], [0.55, SL_HIGH], [1, K({ ...unK(SL_HIGH), drop: 1 })]];
const TOLL = [[0, SL_HIGH], [0.1, SL_DOWN], [0.4, K({ ...unK(SL_DOWN), drop: 12 })], [0.47, SL_DOWN], [1, K({ ...unK(SL_DOWN), drop: 6, bow: 0.2 })]];
// Skill - Area Burst (5 drawn of 8) then Skill - Summon (4 drawn of 8): bowed low, then flung upright as the dark
// flame bursts (the braziers die at 0.8 s), then both arms raised, the spear overhead, the circle under him
const BURST_LOW = K({ drop: 12, bow: 0.6, head: -0.3, nw: [0.04, -0.20], fw: [-0.04, -0.20], spear: -1.4, flow: 0.02 });
const BURST_UP = K({ drop: -1, bow: -0.25, head: 0.3, nw: [0.14, 0.22], fw: [-0.18, 0.18], spear: 1.2, flow: -0.12, lift: 0.30 });
const SUMMON = K({ bow: -0.08, head: 0.2, nw: [0.05, 0.32], fw: [-0.03, 0.32], spear: 1.57, flow: -0.04, lift: 0.12 });
const ROAR = [[0, BURST_LOW], [0.3, BURST_LOW], [0.4, BURST_UP], [0.55, BURST_UP], [0.7, SUMMON], [1, SUMMON]];
// Skill - Charge & Rush (5 drawn of 8): a low stance, the spear drawn back level; then the rush, both hands thrusting
const RUSH_SET = K({ drop: 6, bow: 0.35, nw: [-0.06, -0.10], fw: [-0.12, -0.10], two: 1, spear: -0.05, na: [0.10, 0], fa: [-0.10, 0], flow: 0.04 });
const RUSH = K({ drop: 10, bow: 0.55, lean: 0.06, nw: [0.32, -0.10], fw: [0.20, -0.10], two: 1, spear: 0, na: [0.14, 0], fa: [-0.18, 0.03], fp: 0.4, flow: 0.3, lift: 0.1 });
const GLINT = [[0, KR], [0.5, RUSH_SET], [1, RUSH_SET]];
const STRIKE = [[0, RUSH_SET], [0.15, RUSH], [1, RUSH]];
// not on the sheet (designed): staggered by light, an arm up against it; dying: to one knee on the spear, then down
const REEL = K({ drop: 4, bow: -0.30, head: 0.35, nw: [0.06, -0.26], fw: [0.10, 0.12], spear: -1.5, flow: -0.1, lift: 0.06 });
const REVEALED = [[0, REEL], [0.2, REEL], [0.8, K({ drop: 3, bow: -0.15, head: 0.2, nw: [0.08, -0.22], fw: [0.06, 0.06], spear: -1.3 })], [1, KR]];
const KNEEL = K({ drop: 18, bow: 0.35, head: -0.25, nw: [0.16, -0.20], fw: [0.02, -0.30], spear: -1.57, na: [0.14, 0], fa: [-0.12, 0.06], fp: 1.0, flow: -0.04 });
const FALLEN = K({ drop: 22, bow: 1.1, head: -0.4, nw: [0.24, -0.30], fw: [0.20, -0.30], spear: -1.4, na: [0.14, 0], fa: [-0.12, 0.06], fp: 1.0 });
const DYING = [[0, REEL], [0.12, REEL], [0.3, KNEEL], [0.7, KNEEL], [0.85, FALLEN], [1, FALLEN]];
const BOWED = K({ drop: 4, bow: 0.3, head: -0.35, nw: [0.10, -0.18], spear: -1.45 });
/** a key back as the object K() takes (to derive one key from another) */
function unK(k) {
  return { drop: k[DROP], bow: k[BOW], lean: k[LEAN], head: k[HEAD], nw: [k[NWU], k[NWV]], fw: [k[FWU], k[FWV]], na: [k[NAU], k[NAV]], fa: [k[FAU], k[FAV]], np: k[NP], fp: k[FP], flow: k[FLOW], lift: k[LIFT], spear: k[SPR], two: k[TWO] };
}

/** smoothstep-eased interpolation of a key list at x, into out */
function keyed(keys, x, out) {
  let i = 0;
  while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const [a0, k0] = keys[i], [a1, k1] = keys[i + 1];
  let t = a1 > a0 ? Math.min(1, Math.max(0, (x - a0) / (a1 - a0))) : 1;
  t = t * t * (3 - 2 * t);
  for (let j = 0; j < N; j++) out[j] = k0[j] + (k1[j] - k0[j]) * t;
}

// ---- the walk (Move / Walk and Run rows): a long, leaning stride; toe-driven like the Beast's, so a planted toe
// keeps its world x; the heel peels up late in the stance; the cloak streams; the spear rides low and forward
const W_STANCE = 0.55, W_REACH = 0.17, W_LIFT = 0.09, W_HEEL = 0.8;
/** px of ground per full cycle (two steps) */
export const HOLLOW_CYCLE_PX = (2 * W_REACH * H) / W_STANCE;
const W_HOME_N = -0.02, W_HOME_F = 0.06;
function walkLeg(q, out, iu, iv, ip, toe, ank, home) {
  let u, v, p;
  if (q < W_STANCE) { const k = q / W_STANCE, e = Math.min(1, Math.max(0, (k - 0.6) / 0.4)); u = W_REACH * (1 - 2 * k); v = 0; p = W_HEEL * e * e * (3 - 2 * e); }
  else { const k = (q - W_STANCE) / (1 - W_STANCE), e = k * k * (3 - 2 * k); u = W_REACH * (-1 + 2 * e); v = W_LIFT * Math.sin(Math.PI * k); p = W_HEEL * (1 - e); }
  const pitch = PITCH0 + p, tu = toe[0] + home + u;
  out[iu] = tu - Math.cos(pitch) * FOOT - ank[0]; out[iv] = v + Math.sin(pitch) * FOOT - ank[1]; out[ip] = p;
}

const TGT = new Float64Array(N);
/** the target pose for the boss's state at its clock t; returns false when nothing is drawn (stalking unseen) */
function targetPose(e, t, out) {
  out.set(REST);
  const st = e.state, T = e.t;
  const walking = (st === 'idle' || st === 'walk') && Math.abs(e.body.vx) > 4 && e.body.ground !== false;
  if (st === 'ref') return;
  if (walking) {
    const q = (((e.walkD ?? 0) / HOLLOW_CYCLE_PX) % 1 + 1) % 1, sw = Math.sin(TAU * q);
    walkLeg(q, out, NAU, NAV, NP, REF.toeN, REF.ankleN, W_HOME_N); walkLeg((q + 0.5) % 1, out, FAU, FAV, FP, REF.toeF, REF.ankleF, W_HOME_F);
    const mid = Math.abs(Math.cos(TAU * 2 * q));
    out[DROP] = 3 + (mid > 0.7 ? 1 : 0); out[BOW] = 0.15; out[LEAN] = 0.03; out[HEAD] = -0.03 + 0.03 * Math.cos(TAU * 2 * q);
    out[NWU] += 0.03 * sw; out[FWU] -= 0.08 * sw; out[FWV] += 0.03 * Math.max(0, sw);
    out[SPR] = -0.6 + 0.04 * sw; out[FLOW] = 0.12 + 0.02 * Math.sin(TAU * 2 * q); out[LIFT] = 0.05;
    return;
  }
  if (st === 'idle' || st === 'fadeOut' || st === 'walk') {
    // Idle row (6 drawn of 8): held frames over a 2 s breath; the hunch and the spear rise and sink, the cloak stirs
    const f = Math.floor(((t % 2) / 2) * 6) / 6, b = Math.sin(TAU * f), hb = Math.sin(TAU * f - 0.9);
    out[DROP] = b > 0.3 ? 1 : 0; out[BOW] = 0.03 + 0.03 * b; out[HEAD] = 0.04 * hb; out[SPR] += 0.03 * b;
    out[NWV] += 0.01 * b; out[FWU] += 0.01 * hb; out[FLOW] = 0.03 * hb; out[LIFT] = 0.01 * b;
    return;
  }
  const kd = TGT_KEY;
  if (st === 'wait') out.set(BOWED);
  else if (st === 'intro') { keyed([[0, BOWED], [0.3, BOWED], [1, KR]], Math.min(1, T / 1.6), kd); out.set(kd); }
  else if (st === 'sweepWind') { keyed(SWEEP_WIND, Math.min(1, T / tune.boss_windup), kd); out.set(kd); }
  else if (st === 'sweep') { keyed(SWEEP, Math.min(1, T / 0.3), kd); out.set(kd); }
  else if (st === 'leapWind') { keyed(LEAP_WIND, Math.min(1, T / 0.5), kd); out.set(kd); }
  else if (st === 'leap') {
    const vy = e.body.vy, a = vy < 0 ? 0 : Math.min(1, vy / 300);
    for (let j = 0; j < N; j++) out[j] = RISE[j] + (DIVE[j] - RISE[j]) * a;
  } else if (st === 'land') { keyed(LAND, Math.min(1, T / 0.6), kd); out.set(kd); }
  else if (st === 'tollWind') { keyed(TOLL_WIND, Math.min(1, T / 0.65), kd); out.set(kd); }
  else if (st === 'toll') { keyed(TOLL, Math.min(1, T / 0.75), kd); out.set(kd); }
  else if (st === 'roar') { keyed(ROAR, Math.min(1, T / 2.0), kd); out.set(kd); }
  else if (st === 'glint') { keyed(GLINT, Math.min(1, T / tune.boss_dark_glint), kd); out.set(kd); }
  else if (st === 'strike') { keyed(STRIKE, Math.min(1, T / 0.3), kd); out.set(kd); }
  else if (st === 'revealed') { keyed(REVEALED, Math.min(1, T / tune.boss_reveal_stun), kd); out.set(kd); }
  else if (st === 'dying') { keyed(DYING, Math.min(1, T / 2.6), kd); out.set(kd); }
}
const TGT_KEY = new Float64Array(N);

// ---- building the body -----------------------------------------------------------------------------
const PU = new Float32Array(48), PV = new Float32Array(48), A2 = [0, 0];
const JOUT = /** @type {Record<string, [number, number]>} */ ({});
const jot = (name, u, v) => { JOUT[name] = [u / H, v / H]; };
/** rest-space points of the last build the batch pieces hang on: near wrist, far wrist, head pivot, head angle */
// the back's thorned branches: root (u, v), angle from straight back (radians, up is +), length × H
const THORNS = [[-0.06, 0.74, 0.9, 0.30], [-0.10, 0.70, 0.35, 0.36], [-0.03, 0.77, 1.35, 0.26], [-0.12, 0.64, 0.05, 0.30], [-0.08, 0.72, 0.6, 0.22], [-0.02, 0.76, 1.75, 0.20]];
const PIN = { nu: 0, nv: 0, fu: 0, fv: 0, hu: 0, hv: 0, ha: 0, eyeU: 0, eyeV: 0 };

function build(fig, p, face, t) {
  fig.begin({ turn: face });
  const P = fig.part;
  const drop = Math.round(p[DROP]), bow = p[BOW], lean = p[LEAN] * H;
  const pu = REF.pelvis[0] * H, pv = REF.pelvis[1] * H - drop, cb = Math.cos(bow), sb = Math.sin(bow);
  const T = (u, v, o = A2) => { const du = u * H - pu, dv = v * H - REF.pelvis[1] * H; o[0] = pu + du * cb + dv * sb + lean; o[1] = pv - du * sb + dv * cb; return o; };
  const L = (u, v, o = A2) => { o[0] = u * H; o[1] = v * H - drop; return o; };
  const flow = p[FLOW] * H, lift = p[LIFT] * H;
  jot('pelvis', pu, pv);

  // -- the cloak: from the hood and shoulders down and back to a long ragged hem that streams with speed
  {
    let k = 0;
    for (const [u, v] of [[0.06, 0.76], [-0.04, 0.78], [-0.16, 0.70], [-0.30, 0.52]]) { T(u, v); PU[k] = A2[0]; PV[k++] = A2[1]; }
    const a = [-0.40, 0.36], b = [0.02, 0.10], n = 14;
    for (let i = 0; i <= n; i++) {
      const s = i / n, u = a[0] + (b[0] - a[0]) * s, v = a[1] + (b[1] - a[1]) * s;
      const d = i & 1 ? 0.12 * (0.5 + h1(i + 7)) : 0.02 * h1(i * 3);
      T(u - d * 0.6, v - d * 0.8);
      const w = Math.max(0, Math.min(1, (0.75 * H - A2[1]) / (0.7 * H)));
      PU[k] = A2[0] - flow * w + Math.sin(t * 5 + i * 1.3) * 0.01 * H * w; PV[k] = Math.max(1, A2[1] + lift * w); k++;
    }
    T(0.02, 0.40); PU[k] = A2[0]; PV[k++] = A2[1];
    fig.poly(PU, PV, k, P.cloak);
  }
  // -- thorned branches off the back (the sheet's spiky silhouette): crooked, each its own length and kinks, with
  // barbs; chains hang from two of them (links alternate, so they read as chain at 1×)
  for (let bI = 0; bI < 6; bI++) {
    const [u0, v0, ang, len] = THORNS[bI];
    let pu = T(u0, v0)[0], pv = A2[1], a = ang;
    for (let sg = 0; sg < 3; sg++) {
      const l = (len / 3) * H * (1 - sg * 0.15), nu = pu + Math.cos(a) * l * -1 - flow * 0.15 * sg, nv = pv + Math.sin(a) * l + lift * 0.1 * sg;
      fig.capsule(pu, pv, nu, nv, 1.3 - sg * 0.35, 0.9 - sg * 0.3, P.thorn);
      if (sg < 2) { const ba = a + (h1(bI * 7 + sg) < 0.5 ? 0.9 : -0.9); fig.capsule(nu, nv, nu - Math.cos(ba) * 0.035 * H, nv + Math.sin(ba) * 0.035 * H, 0.6, 0.3, P.thorn); }
      pu = nu; pv = nv; a += (h1(bI * 3 + sg + 1) - 0.5) * 0.9;
      if (sg === 1 && (bI === 1 || bI === 4)) {
        const cl = (bI === 1 ? 0.2 : 0.14) * H, sw = Math.sin(t * 2 + bI) * 1.2 - flow * 0.3;
        for (let k = 0, n = Math.round(cl / 2); k < n; k++) {
          const cy = pv - 1 - k * 2, cx = pu + (sw * k) / n;
          fig.ellipse(cx, cy, k & 1 ? 0.5 : 0.9, k & 1 ? 0.9 : 0.6, P.chain);
        }
      }
    }
  }

  // -- legs: IK hip → ankle (knee forward); the foot from the ankle to a pointed sabaton
  const leg = (side) => {
    const n = side === 0, hip = n ? REF.hipN : REF.hipF, ank = n ? REF.ankleN : REF.ankleF;
    const au = (ank[0] + p[n ? NAU : FAU]) * H, av = Math.max(0, ank[1] + p[n ? NAV : FAV]) * H;
    L(hip[0], hip[1]); const hu = A2[0], hv = A2[1];
    fig.limb(hu, hv, au, av, THIGH[side] * H, SHIN[side] * H, 1, 4.2, 3.2, 2.4, n ? P.legN : P.legF);
    const j = fig.joint;
    let pitch = Math.min(PITCH0 + p[n ? NP : FP], Math.asin(Math.min(1, j.ev / (FOOT * H))));
    const tu = j.eu + Math.cos(pitch) * FOOT * H, tv = Math.max(0, j.ev - Math.sin(pitch) * FOOT * H);
    fig.capsule(j.eu, j.ev, tu, tv, 2.2, 1.0, n ? P.footN : P.footF);
    if (n) {                                                                       // greave, and the spiked knee guard
      const du = j.eu - j.ju, dv = j.ev - j.jv;
      fig.capsule(j.ju + du * 0.15, j.jv + dv * 0.15, j.ju + du * 0.85, j.jv + dv * 0.85, 2.4, 2.0, P.greave);
      fig.ellipse(j.ju + 0.01 * H, j.jv, 0.035 * H, 0.04 * H, P.greave);
      fig.capsule(j.ju + 0.02 * H, j.jv, j.ju + 0.06 * H, j.jv + 0.02 * H, 1.0, 0.3, P.greave);
    }
    const s = n ? 'N' : 'F';
    jot('hip' + s, hu, hv); jot('knee' + s, j.ju, j.jv); jot('ankle' + s, j.eu, j.ev); jot('toe' + s, tu, tv);
  };
  // -- arms: IK shoulder → wrist (elbow back); a flared gauntlet
  const arm = (side) => {
    const n = side === 0, sh = n ? REF.shN : REF.shF;
    T(sh[0], sh[1]); const su = A2[0], sv = A2[1];
    let wu = su + p[n ? NWU : FWU] * H, wv = sv + p[n ? NWV : FWV] * H;
    if (!n && p[TWO] > 0) {                                                        // the far hand on the shaft, behind the near
      const a = p[SPR], gu = PIN.nu - Math.cos(a) * 0.12 * H, gv = PIN.nv - Math.sin(a) * 0.12 * H;
      wu += (gu - wu) * p[TWO]; wv += (gv - wv) * p[TWO];
    }
    fig.limb(su, sv, wu, wv, UPPER[side] * H, FORE[side] * H, -1, 3.2, 2.6, 2.0, n ? P.armN : P.armF);
    const j = fig.joint, du = j.eu - j.ju, dv = j.ev - j.jv;
    fig.capsule(j.ju + du * 0.35, j.jv + dv * 0.35, j.eu, j.ev, 2.0, 2.3, n ? P.gauntN : P.gauntF);
    fig.capsule(j.ju + du * 0.4, j.jv + dv * 0.4, j.ju + du * 0.4 - dv * 0.12, j.jv + dv * 0.4 + du * 0.12, 1.0, 0.3, n ? P.gauntN : P.gauntF);
    const s = n ? 'N' : 'F';
    jot('sh' + s, su, sv); jot('el' + s, j.ju, j.jv); jot('wr' + s, j.eu, j.ev);
    if (n) { PIN.nu = j.eu; PIN.nv = j.ev; } else { PIN.fu = j.eu; PIN.fv = j.ev; }
  };
  // the near wrist first (the far hand may grip the shaft behind it); drawn in order below
  { T(REF.shN[0], REF.shN[1]); PIN.nu = A2[0] + p[NWU] * H; PIN.nv = A2[1] + p[NWV] * H; }

  leg(1);
  arm(1);
  // -- the body: belly, chest (scale mail), belt with an oxblood sash end
  { T(0.01, 0.51); fig.ellipse(A2[0], A2[1], 0.10 * H, 0.09 * H, P.torso, -bow); }
  { T(0.03, 0.61); fig.ellipse(A2[0], A2[1], 0.12 * H, 0.11 * H, P.torso, -bow - 0.1); }
  jot('chest', ...T(0.03, 0.60));
  { T(0.01, 0.49); fig.ellipse(A2[0], A2[1], 0.09 * H, 0.022 * H, P.belt, -bow); }
  { const s0 = T(-0.05, 0.48).slice(); T(-0.08 - flow / H * 0.3, 0.36); fig.capsule(s0[0], s0[1], A2[0], A2[1], 1.0, 0.8, P.sash); }
  leg(0);
  // -- the tabard: long rags from the belt over the thighs
  {
    let k = 0;
    L(-0.05, 0.48); PU[k] = A2[0]; PV[k++] = A2[1]; L(0.09, 0.48); PU[k] = A2[0]; PV[k++] = A2[1];
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const s = i / n, u = 0.10 - 0.16 * s, d = i & 1 ? 0.22 + 0.08 * h1(i + 4) : 0.08 * h1(i + 1);
      L(u, 0.40 - d); PU[k] = A2[0] - flow * 0.4 * (d / 0.3); PV[k] = Math.max(1, A2[1] + lift * 0.4); k++;
    }
    fig.poly(PU, PV, k, P.rags);
  }
  // -- head: hood, the long mask, its holes, the crown of spires
  {
    T(REF.neck[0], REF.neck[1]); jot('neck', A2[0], A2[1]);
    T(REF.head[0], REF.head[1]); const hu = A2[0], hv = A2[1];
    const a = p[HEAD] - bow * 0.5, ca = Math.cos(a), sa = Math.sin(a);
    const S = (u, v) => { A2[0] = hu + (u * ca - v * sa) * H; A2[1] = hv + (u * sa + v * ca) * H; return A2; };
    PIN.hu = hu; PIN.hv = hv; PIN.ha = a;
    S(-0.03, 0.0); fig.ellipse(A2[0], A2[1], 0.075 * H, 0.085 * H, P.hood, -a);
    let k = 0;
    for (const [u, v] of [[-0.02, 0.08], [0.04, 0.10], [0.07, 0.04], [0.075, -0.03], [0.06, -0.07], [0.03, -0.06], [-0.01, -0.01]]) { S(u, v); PU[k] = A2[0]; PV[k++] = A2[1]; }
    fig.poly(PU, PV, k, P.mask);
    for (const [u0, v0, u1, v1, r] of [[0.02, 0.09, -0.05, 0.25, 1.3], [0.05, 0.08, 0.10, 0.19, 1.0], [0.0, 0.08, -0.07, 0.18, 1.0], [0.04, 0.09, 0.05, 0.22, 0.9], [-0.02, 0.07, -0.10, 0.12, 0.8]]) {
      const s0 = S(u0, v0).slice(); S(u1, v1); fig.capsule(s0[0], s0[1], A2[0], A2[1], r, 0.35, P.crown);
    }
    S(0.045, 0.02); PIN.eyeU = A2[0]; PIN.eyeV = A2[1];
    fig.ellipse(A2[0], A2[1], 0.9, 1.1, P.holes);                                 // the eye hole and the one below it
    S(0.035, -0.035); fig.ellipse(A2[0], A2[1], 0.7, 0.9, P.holes);
    jot('head', hu, hv); S(0.06, -0.07); jot('chin', A2[0], A2[1]); S(-0.05, 0.25); jot('crown', A2[0], A2[1]);
  }
  arm(0);
  // -- the near pauldron: layered spiked plates over the shoulder (over the arm's root, as on the sheet)
  {
    T(REF.shN[0] - 0.01, REF.shN[1] + 0.03); fig.ellipse(A2[0], A2[1], 0.10 * H, 0.06 * H, P.paulN, -bow - 0.2);
    T(REF.shN[0] + 0.01, REF.shN[1] - 0.01); fig.ellipse(A2[0], A2[1], 0.08 * H, 0.045 * H, P.paulN, -bow - 0.3);
    T(REF.shN[0] + 0.02, REF.shN[1] - 0.045); fig.ellipse(A2[0], A2[1], 0.06 * H, 0.03 * H, P.paulN, -bow - 0.35);
    for (const [u0, v0, u1, v1] of [[-0.03, 0.70, -0.09, 0.79], [0.02, 0.70, 0.01, 0.80], [0.07, 0.68, 0.11, 0.76]]) { const s0 = T(u0, v0).slice(); T(u1, v1); fig.capsule(s0[0], s0[1], A2[0], A2[1], 1.3, 0.3, P.paulN); }
  }
  fig.finish();
}

/** the joints of the last build, × H, rest space */
export function hollowJoints() { return JSON.parse(JSON.stringify(JOUT)); }

const SP = { bx: 0, by: 0, tx: 0, ty: 0, hx: 0, hy: 0 };
/** world px of the spear (butt, tip) and the near hand, from the last build at root (x, y) facing f */
function spearAt(fig, p, x, y, f) {
  fig.at(PIN.nu, PIN.nv, A2);
  const hx = x + A2[0], hy = y + A2[1], c = Math.cos(p[SPR]) * f, s = -Math.sin(p[SPR]);
  SP.hx = hx; SP.hy = hy;
  SP.bx = hx - c * SPEAR * GRIP * H; SP.by = hy - s * SPEAR * GRIP * H;
  SP.tx = hx + c * SPEAR * (1 - GRIP) * H; SP.ty = hy + s * SPEAR * (1 - GRIP) * H;
  if (SP.ty > y && s > 0.05) {                     // the point stops on the floor; the shaft rides up through the hand
    const k = (SP.ty - y) / s; SP.tx -= c * k; SP.ty = y; SP.bx -= c * k; SP.by -= s * k;
  }
  return SP;
}

/**
 * Build a state's exact target pose (no easing) without drawing it: what a check measures.
 * @param {any} e boss or stand-in @param {number} t
 * @returns {{ joints: Record<string, [number, number]>, tipX: number, tipY: number, handX: number, handY: number, buttX: number, buttY: number }} world px
 */
export function measureHollow(e, t) {
  targetPose(e, t, TGT);
  const p = Float64Array.from(TGT);
  build(FIG, p, e.face, t);
  const s = spearAt(FIG, p, e.body.x, e.body.y, e.face);
  JOUT.spearTip = [(s.tx - e.body.x) * e.face / H, (e.body.y - s.ty) / H];
  return { joints: hollowJoints(), tipX: s.tx, tipY: s.ty, handX: s.hx, handY: s.hy, buttX: s.bx, buttY: s.by };
}

// ---- the moves' VFX (the sheet's VFX row: Dust Cloud, Ground Shock, Impact, Shadow Trail; and the wind of each move) --
// Each move lists beats: [s into the state, emission] (D dust, CH chips, CR crack, RG ring, ST streak: movefx.js).
const LEAP_STREAKS = [0.05, 0.12, 0.19, 0.33, 0.40, 0.47].map((b) => [b, ST({ dir: b < 0.267 ? 'down' : 'up', dy: 30, n: 3, spreadY: 10, spreadX: 26, len: 16, life: 0.16 })]);
/** beats of each state: [s, emission] */
const MOVE_FX = {
  intro: [[0.5, RG({ dy: 34, r: 28, squash: 0.5, life: 0.5 })], [0.5, D({ n: 6, spread: 22, rise: 10, life: 0.9 })]],
  sweepWind: [[0.25, D({ dx: -4, n: 3, spread: 10, rise: 4, r1: 3, life: 0.5, a: 0.4 })]],
  sweep: [
    [0, D({ dx: -8, n: 3, push: -50, spread: 8, r1: 3, life: 0.5 })],
    [0.04, ST({ dir: 'fwd', dx: 24, dy: 30, n: 5, spreadY: 34, len: 18, speed: 110, life: 0.25 })],
    [0.07, D({ dx: 30, n: 6, spread: 30, push: 90, rise: 10, r0: 1.5, r1: 5, life: 0.85 })],
    [0.12, D({ dx: 46, n: 5, spread: 20, push: 60, rise: 8, r1: 4.5, life: 0.75 })],
    [0.12, CH({ dx: 40, n: 5, speed: 80, life: 0.6 })],
  ],
  leapWind: [[0.3, D({ n: 4, spread: 16, rise: 3, r1: 3, life: 0.5, a: 0.4 })]],
  leap: [[0, D({ n: 8, spread: 24, push: 0, rise: 8, r1: 5, life: 0.7 })], [0, RG({ r: 26, life: 0.35 })], ...LEAP_STREAKS],
  land: [
    [0, D({ n: 12, spread: 30, push: 0, rise: 12, r0: 2, r1: 7, life: 1.1, a: 0.6 })], [0, CH({ n: 12, speed: 140 })],
    [0, CR({ len: 52 })], [0, RG({ r: 42, life: 0.4 })], [0.18, D({ n: 4, spread: 12, rise: 6, r1: 3, life: 0.7, a: 0.35 })],
  ],
  tollWind: [0.1, 0.25, 0.4].map((b) => [b, D({ dx: 12, n: 3, spread: 30, inward: true, rise: 14, r1: 2.5, life: 0.45, a: 0.35 })]),
  toll: [
    [0, D({ dx: 14, n: 10, spread: 34, push: 0, rise: 14, r0: 2, r1: 7, life: 1.1, a: 0.6 })], [0, CH({ dx: 14, n: 10, speed: 150 })],
    [0, CR({ dx: 14, len: 64 })], [0, RG({ dx: 14, r: 40 })],
    [0.35, D({ dx: 14, n: 6, spread: 22, rise: 9, r1: 5, life: 0.8, a: 0.45 })], [0.35, CR({ dx: 14, len: 36, life: 0.45 })],
    [0.35, RG({ dx: 14, r: 26, life: 0.3 })], [0.35, CH({ dx: 14, n: 5, speed: 100 })],
  ],
  roar: [
    [0.4, ST({ dir: 'radial', dy: 30, n: 12, len: 14, speed: 160, life: 0.35 })], [0.4, RG({ dy: 30, r: 30, squash: 0.6, life: 0.4 })],
    [0.8, D({ n: 14, spread: 40, push: 0, rise: 14, r0: 2, r1: 7, life: 1.3, a: 0.55 })], [0.8, CH({ n: 14, speed: 160 })],
    [0.8, RG({ r: 54, life: 0.45 })], [0.8, CR({ len: 72, life: 0.8 })],
    ...[1.1, 1.3, 1.5].map((b) => [b, D({ n: 4, spread: 44, rise: 30, r1: 3, life: 1.0, a: 0.35, slow: true })]),
  ],
  glint: [[0.25, D({ dx: -8, n: 3, push: -40, spread: 6, r1: 3, life: 0.5, a: 0.4 })]],
  strike: [
    [0, D({ dx: -10, n: 8, push: -140, spread: 12, rise: 6, r0: 1.5, r1: 6, life: 0.8 })],
    ...[0, 0.05, 0.1, 0.15, 0.2].map((b) => [b, ST({ dir: 'back', dy: 28, n: 4, spreadY: 36, len: 26, life: 0.22 })]),
    [0.24, D({ dx: 14, n: 5, push: 70, spread: 10, rise: 5, r1: 4, life: 0.6 })],
  ],
  revealed: [[0, D({ n: 4, spread: 14, rise: 5, r1: 3, life: 0.6, a: 0.4 })]],
  dying: [[0.78, D({ dx: 10, n: 6, spread: 14, rise: 7, r1: 4, life: 0.9 })], [2.2, D({ n: 12, spread: 36, rise: 10, r0: 2, r1: 7, life: 1.3, a: 0.6 })], [2.2, CH({ n: 6, speed: 90 })]],
};
/** where the body was `back` s ago in this state (constant vx; while airborne, falling under fall_gravity as the
 * enemies.js physics does, and never below the floor it left: e.groundY) */
function bodyBack(e, back) {
  const b = e.body, air = e.state === 'leap';
  if (!air) return { x: b.x - (b.vx || 0) * back, y: b.y };
  const y = b.y - (b.vy || 0) * back + 0.5 * tune.fall_gravity * back * back;
  return { x: b.x - (b.vx || 0) * back, y: Math.min(e.groundY ?? y, y) };
}

/**
 * The moves' dust, wind and ground shock: the current state's beats (pure function of its clock), what earlier states
 * raised (lingering), the walk's footfall puffs, and the Heavy Swing's crescent of wind.
 * @param {any} fx @param {any} e @param {number} clock sim s
 */
function drawMoveFx(fx, e, clock) {
  runMoveFx(fx, e, clock, MOVE_FX, bodyBack);
  const st = e.state, T = e.t, f = e.face;
  // the walk: a soft puff where each foot comes down (the last three plants), kicked back from the stride
  const moving = (st === 'idle' || st === 'walk') && Math.abs(e.body.vx) > 4 && e.body.ground !== false;
  if (moving) {
    const half = HOLLOW_CYCLE_PX / 2, wd = e.walkD ?? 0, n = Math.floor(wd / half), dir = Math.sign(e.body.vx);
    for (let k = n; k > n - 3 && k >= 0; k--) {
      const since = wd - k * half, a = since / Math.abs(e.body.vx);
      const toe = (k & 1 ? REF.toeF[0] + W_HOME_F : REF.toeN[0] + W_HOME_N) + W_REACH;
      drawEmission(fx, { p: FOOT_PUFF, f, x: e.body.x - dir * since + f * toe * H, y: e.body.y, seed: 900 + k * 7 }, a);
    }
  }
  // Heavy Swing: the sheet's Slash Effect, cut from it, over the sweep box: it comes down from overhead to the floor
  // ahead (shown from the top down), holds while the box is live, then breaks away
  if (st === 'sweep' && T < 0.3) {
    drawVfx(fx, 'slash', e.body.x + f * 40, e.body.y - 40, { flip: f < 0, scale: 1.4, drop: Math.min(1, 0.25 + T / 0.07),
      dissolve: T > 0.14 ? (T - 0.14) / 0.16 : 0, seed: 3 });
  }
}
const FOOT_PUFF = D({ n: 2, spread: 4, push: 0, rise: 3, r0: 1, r1: 2.5, life: 0.45, a: 0.3 });

/**
 * Draw the Hollow Warden.
 * @param {any} r renderer @param {any} e the boss (enemies.js createBoss; or a stand-in) @param {number} t scene s
 * @param {{ snap?: boolean, joints?: boolean, boxes?: boolean, boxFor?: (e: any) => any }} [o]
 * @returns {{ lx: number, ly: number } | null} the halo's light (phase 1 only)
 */
export function drawHollow(r, e, t, o = {}) {
  t = e.clock ?? t;
  if (e.body.ground !== false && e.state !== 'leap') e.groundY = e.body.y;   // the floor a leap leaves (its dust stays on it)
  const x = Math.round(e.body.x), y = Math.round(e.body.y), f = e.face;
  const fx = r.fx;
  // stalking unseen: only a faint pair of eyes drifting in the dark
  if (e.seen <= 0.02 && e.state === 'stalk') {
    fx.style({ lit: false, blend: 'add' });
    if ((t * 2.3) % 2 > 0.4) { fx.rect(x + 4 * f, y - 52, 2, 1, THREAT[4], 0.35); fx.rect(x + 7 * f, y - 50, 1, 1, THREAT[4], 0.3); }
    e.bp = null; if (e.trail) e.trail.length = 0;
    drawMoveFx(fx, e, t);
    return null;
  }
  targetPose(e, t, TGT);
  if (!e.bp || o.snap) { e.bp = Float64Array.from(TGT); e.bpT = t; }
  const dt = Math.min(0.1, Math.max(0, t - (e.bpT ?? t))); e.bpT = t;
  const st = e.state;
  const rate = st === 'sweep' || st === 'strike' || st === 'toll' ? 45 : st === 'land' ? 40 : st === 'dying' ? 10 : 20;
  const kk = 1 - Math.exp(-rate * dt);
  for (let i = 0; i < N; i++) e.bp[i] += (TGT[i] - e.bp[i]) * kk;
  const walking = (st === 'idle' || st === 'walk') && Math.abs(e.body.vx) > 4;
  if (walking && (e.walkT = (e.walkT ?? 0) + dt) > 0.15) for (const c of FEET_CH) e.bp[c] = TGT[c];
  if (!walking) e.walkT = 0;
  const p = e.bp;
  const fig = e.flash > 0 ? FIG_FLASH : FIG;
  build(fig, p, f, t);
  const B = r.batch, out = e.flash > 0 ? FLASH : OUT;
  const dying = st === 'dying', dk = dying ? Math.min(1, e.t / 2.6) : 0;

  // -- the halo, behind the head: lit in phase 1 (it is the boss's light), dark and broken in phase 2, gone in death
  fig.at(PIN.hu - 0.04 * H, PIN.hv + 0.12 * H, A2);
  const cx = x + Math.round(A2[0]), cy = y + Math.round(A2[1]);
  const lit = e.phase === 1 && !dying && st !== 'wait';
  const kindle = st === 'intro' ? Math.min(1, e.t / 1.2) : 1;
  B.style({ z: Z.ACTOR + 0.004, occ: 0, emis: lit ? Math.round(110 * kindle) : 0, outline: null, shade: 'flat' });
  const rx = 0.17 * H, ry = 0.06 * H, nh = 36, tilt = -0.25 * f;
  for (let i = 0; i < nh; i++) {
    if (!lit && h1(i + 50) < 0.35) continue;                                       // phase 2: broken
    if (dying && h1(i + 90) < dk) continue;
    const a = (i / nh) * TAU, ux = Math.cos(a) * rx, uy = Math.sin(a) * ry;
    B.rect(Math.round(cx + ux * Math.cos(tilt) - uy * Math.sin(tilt)), Math.round(cy + ux * Math.sin(tilt) + uy * Math.cos(tilt)), 1, 1, lit ? THREAT[5] : IRON[2]);
  }
  // -- the flail in the far hand: a short chain and a spiked weight, behind the body (not while the hand is on the spear)
  if (p[TWO] < 0.5) {
    fig.at(PIN.fu, PIN.fv, A2);
    const fx0 = x + A2[0], fy0 = y + A2[1], sw = Math.sin(t * 2.4) * 0.25 - (p[FLOW] * 2) * f;
    const bx = fx0 - Math.sin(sw) * 9 * f * -1, by = fy0 + Math.cos(sw) * 9;
    B.style({ z: Z.ACTOR - 0.002, occ: 0, emis: 0, outline: out, shade: 'round' });
    B.line(fx0, fy0, bx, by, 1, IRON[2]);
    B.circle(bx, by + 2, 2.5, IRON[2]);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; B.line(bx + Math.cos(a) * 2, by + 2 + Math.sin(a) * 2, bx + Math.cos(a) * 4, by + 2 + Math.sin(a) * 4, 1, IRON[3]); }
  }
  // -- the body
  B.style(STYLE); fig.draw(B, x, y);
  // -- the spear, in front: a shaft, a leaf blade, a side hook
  const S = spearAt(fig, p, x, y, f);
  B.style({ z: Z.ACTOR - 0.009, occ: 0, emis: 0, outline: out, shade: 'round' });
  const dx = S.tx - S.bx, dy = S.ty - S.by, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const hb = 0.13 * H;                                                             // blade length
  const bx0 = S.tx - ux * hb, by0 = S.ty - uy * hb;
  B.line(S.bx, S.by, bx0, by0, 2, IRON[2]);
  B.poly([[bx0 + nx * 2, by0 + ny * 2], [S.tx, S.ty], [bx0 - nx * 2, by0 - ny * 2], [bx0 - ux * 2, by0 - uy * 2]], METAL[5]);
  B.line(bx0 - ux * 1, by0 - uy * 1, bx0 - ux * 3 + nx * 4, by0 - uy * 3 + ny * 4, 1, METAL[4]);   // the hook
  B.line(S.bx, S.by, S.bx - ux * 2, S.by - uy * 2, 2, METAL[3]);                                  // the butt spike
  B.style({ emis: 0, outline: null, shade: 'flat' });

  // -- fx: the sheet's VFX elements, each on the beat of its move
  const T0 = e.t;
  drawMoveFx(fx, e, t);
  fx.style({ lit: false, blend: 'add' });
  // eyes: dark holes; in phase 2 a violet ember in them (the dark hunter); the glint before a strike from the dark
  fig.at(PIN.eyeU, PIN.eyeV, A2);
  const ex = x + Math.round(A2[0]), ey = y + Math.round(A2[1]);
  if (e.phase === 2 && !dying) fx.rect(ex - (f > 0 ? 0 : 1), ey, 2, 1, THREAT[6], 0.8);
  // the tells: the sheet's four-point flare (the main pose's, by his halo), a long thin vertical ray and a shorter cross
  if (st === 'glint') { drawFlare(fx, ex, ey, 0.7 + 0.3 * Math.sin(T0 * 40), THREAT[6]); fx.style({ lit: false, blend: 'add' }); fx.glow(ex, ey, 10, THREAT[4], 0.45); }
  if (st === 'sweepWind' || st === 'tollWind' || st === 'leapWind') drawFlare(fx, S.tx, S.ty, Math.min(1, T0 / 0.25) * (0.8 + 0.2 * Math.sin(T0 * 30)), LINEN[3]);
  // Jump: the crouch presses the sheet's Dust Cloud out from under him; the take-off throws it up where he left the
  // floor (it stays there as he rises)
  if (st === 'leapWind' && T0 > 0.2) drawVfx(fx, 'dust', x, y, { scale: 0.6, sy: 0.45, alpha: 0.7, rise: Math.min(1, (T0 - 0.2) / 0.2), seed: 31 });
  if (st === 'leap' && T0 < 0.55) {
    const p0 = bodyBack(e, T0);
    drawVfx(fx, 'dust', p0.x, p0.y, { scale: 0.8, rise: Math.min(1, T0 / 0.08), dissolve: T0 > 0.15 ? (T0 - 0.15) / 0.4 : 0, seed: 32 });
  }
  fx.style({ lit: false, blend: 'add' });
  // Charge & Rush: the sheet's smear ending in a point (F4–F5) and its Shadow Trail, cut from it; they grow back from the
  // spear as he rushes and break away as he fades into the dark
  if (e.trail) e.trail.length = 0;
  const rushT = st === 'strike' ? T0 : st === 'fadeOut' ? 0.3 + T0 : -1;
  if (rushT >= 0 && rushT < 0.55) {
    const dis = rushT > 0.2 ? (rushT - 0.2) / 0.35 : 0;
    drawVfx(fx, 'trail', x - f * 8, y - 22, { flip: f < 0, alpha: 0.75, wipe: Math.min(1, rushT / 0.12), dissolve: dis, seed: 7 });
    drawVfx(fx, 'rush', x + f * 56, y, { flip: f < 0, wipe: Math.min(1, 0.2 + rushT / 0.1), dissolve: dis, seed: 8 });
  }
  // Ground Slam: the sheet's Impact Effect bursts up at the spear's foot, then the Ground Shock on the second toll
  if (st === 'toll') {
    if (T0 < 0.45) drawVfx(fx, 'impact', S.tx, y, { flip: f < 0, rise: Math.min(1, T0 / 0.07), dissolve: T0 > 0.18 ? (T0 - 0.18) / 0.27 : 0, seed: 11 });
    if (T0 >= 0.35 && T0 < 0.68) drawVfx(fx, 'shock', S.tx, y, { flip: f > 0, scale: 0.75, rise: Math.min(1, (T0 - 0.35) / 0.06), dissolve: T0 > 0.45 ? (T0 - 0.45) / 0.23 : 0, seed: 12 });
  }
  // Land (after the Aerial Dive): the dive's crescent comes down ahead and the Ground Shock bursts under him
  if (st === 'land' && T0 < 0.4) {
    if (T0 < 0.25) drawVfx(fx, 'dive', x + f * 16, y, { flip: f < 0, alpha: 0.95, dissolve: T0 / 0.25, seed: 13 });
    drawVfx(fx, 'shock', x, y, { flip: f < 0, scale: 0.95, rise: Math.min(1, T0 / 0.06), dissolve: T0 > 0.12 ? (T0 - 0.12) / 0.28 : 0, seed: 14 });
  }
  // Area Burst (F8): the spire mountain with its pillar of light, and the Blood Mist either side, cut from the sheet
  if (st === 'roar' && T0 > 0.75 && T0 < 1.6) {
    const k = T0 - 0.75;
    drawVfx(fx, 'mist', x - 34, y, { alpha: 0.85, rise: Math.min(1, k / 0.25), dissolve: k > 0.35 ? (k - 0.35) / 0.5 : 0, seed: 21 });
    drawVfx(fx, 'mist', x + 34, y, { flip: true, alpha: 0.85, rise: Math.min(1, k / 0.25), dissolve: k > 0.35 ? (k - 0.35) / 0.5 : 0, seed: 22 });
    if (k < 0.6) drawVfx(fx, 'burst', x, y, { flip: f < 0, rise: Math.min(1, k / 0.1), dissolve: k > 0.2 ? (k - 0.2) / 0.4 : 0, seed: 23 });
  }
  // Summon: the sheet's Summon Circle under him and shafts of pale light while the crawlers are called
  if (st === 'roar' && T0 > 1.1) {
    const k = Math.min(1, (T0 - 1.1) / 0.3), fade = T0 > 1.8 ? Math.max(0, 1 - (T0 - 1.8) / 0.2) : 1;
    drawVfx(fx, 'circle', x, y + 1, { alpha: k, dissolve: 1 - fade, seed: 24 });
    fx.style({ lit: false, blend: 'add' });
    for (let i = 0; i < 6; i++) { const sx = x + (i - 2.5) * 9, hh = 30 + 30 * h1(i + 61); fx.line(sx, y - 2, sx, y - 2 - hh * k, 1, LINEN[3], 0.35 * fade); }
  }
  fx.style({ lit: false, blend: 'add' });
  // revealed by the light: the old fight's tell, kept (a warm ring: he can be struck now)
  if (st === 'revealed') fx.ring(x, y - 30, 22 + Math.sin(t * 10) * 2, 1, WARM[5], 0.6);
  // dying: dark flame and blood mist rising off him as he falls (Dark Flame, Blood Mist)
  if (dying && dk > 0.3) {
    for (let i = 0; i < 9; i++) {
      const ph = (t * 0.8 + h1(i + 5)) % 1, px = x + (h1(i + 15) - 0.5) * 30, py = y - 4 - ph * 40;
      fx.rect(Math.round(px), Math.round(py), 2, 2, i % 3 ? CLOAK[2] : UNDER[3], 0.6 * (1 - ph));
    }
  }
  if (o.joints) {
    fx.style({ lit: false, blend: 'normal' });
    for (const k of Object.keys(JOUT)) {
      const [u, v] = JOUT[k];
      fig.at(u * H, v * H, A2);
      fx.rect(x + Math.round(A2[0]), y + Math.round(A2[1]), 1, 1, k.endsWith('N') ? 0x40ff60 : k.endsWith('F') ? 0x40a0ff : 0xff4040, 1);
    }
    fx.rect(Math.round(S.tx), Math.round(S.ty), 1, 1, 0xffff40, 1);
  }
  if (o.boxes && o.boxFor) {
    fx.style({ lit: false, blend: 'normal' });
    const b = o.boxFor(e);
    if (b) { const bx = Math.round(b.x), by = Math.round(b.y), w = Math.round(b.w), h = Math.round(b.h); fx.rect(bx, by, w, 1, 0xff4040, 0.9); fx.rect(bx, by + h - 1, w, 1, 0xff4040, 0.9); fx.rect(bx, by, 1, h, 0xff4040, 0.9); fx.rect(bx + w - 1, by, 1, h, 0xff4040, 0.9); }
  }
  return lit ? { lx: cx, ly: cy } : null;
}
