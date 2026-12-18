// PROTOTYPE - NOT FOR PRODUCTION
// Question: Do lantern-bound exploration and the blade fight feel tense and great for one short session, and does the dash gate make the map open up?
// Date: 2026-12-14
//
// The hero as the knight of temp/knight-sheet: a createBiped rig with the sheet's own parts (spiked plate helm with a
// 3-2-1 visor, layered pauldrons, torn tabard, rope belt with bells, ragged cape, wavy blade), scaled down to the
// game's ~30 px hero and driven each frame from the player state. The lantern hangs from the far hand.

import { createBiped, Z } from '../../vendor/pixelcore/pixelcore.js';
import { tune } from '../tune.js';
import { METAL, UNDER, KCLOTH, ROPE, WARM } from './palette.js';

const OUT = 0x07080b, FLASH = 0xe8e8f0;
const TAU = Math.PI * 2;
/** standing height of the knight's body, px (the spikes rise ~4 px above it) */
export const KNIGHT_H = 33;

/** a stable hash in 0..1 for jagged edges and tears */
const h1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const KH = KNIGHT_H;
const PARTS = {
  cape: { ramp: KCLOTH, layer: 'back', pattern: (u) => (h1(Math.floor(u * 0.7)) < 0.3 ? -1 : 0) },
  plateFar: { ramp: METAL, layer: 'body', finish: 'metal', base: 3, dim: 1 },
  chest: { ramp: METAL, layer: 'body', finish: 'gloss', base: 3, pattern: (u, v) => (v < 0.555 * KH && Math.floor(v) % 4 === 0 ? -2 : 0) },
  tabard: { ramp: KCLOTH, layer: 'body', pattern: (u) => (h1(Math.floor(u * 0.6) + 7) < 0.28 ? -1 : 0) },
  belt: { ramp: ROPE, layer: 'body', pattern: (u, v) => ((Math.floor(v) + Math.floor(u * 0.5)) & 1 ? -1 : 0) },
  bells: { ramp: METAL, layer: 'body', finish: 'metal', base: 3 },
  helm: { ramp: METAL, layer: 'head', finish: 'gloss', base: 4 },
  spikes: { ramp: METAL, layer: 'head', base: 2 },
  backCloth: { ramp: KCLOTH, layer: 'front', pattern: (u) => (h1(Math.floor(u * 0.6) + 3) < 0.3 ? -1 : 0) },
  plateNear: { ramp: METAL, layer: 'front', finish: 'metal', base: 3 },
  blade: { ramp: METAL, layer: 'front', finish: 'metal', base: 4 },
  hilt: { ramp: ROPE, layer: 'front' },
  slungBlade: { ramp: METAL, layer: 'back', finish: 'metal', base: 4 },
  slungHilt: { ramp: ROPE, layer: 'back' },
};

/** a jagged lower edge: n teeth between u0 and u1 at v, each a hash-varied depth (rest px) */
function rag(US, VS, k, u0, u1, v, n, depth, seed) {
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = u1 + (u0 - u1) * t;
    US[k] = u; VS[k] = v - (i & 1 ? depth * (0.5 + h1(i + seed)) : depth * 0.15 * h1(i * 3 + seed)); k++;
  }
  return k;
}
const PU = new Float32Array(32), PV = new Float32Array(32), A2 = [0, 0];
/** root-relative px of the visor holes of the rig built last */
const HOLE_PX = /** @type {number[]} */ ([]);
/** false while the blade is drawn by the attack instead of hanging from the hand */
let restBlade = true;
/** rest px the cape and tabard hems stream back (running), and the time for their flutter */
let flow = 0, lift = 0, flowT = 0;
/** how far the resting blade's tip drops toward the ground: 0.85 standing, less while running (tip at the knee) */
let bladeDrop = 0.85;
/** which way the resting blade points from the hand: +1 forward, −1 trailing behind (the run) */
let bladeDir = 1;
/** true while the blade rides slung across the back (every state but the strike): no blade in the hand */
let slung = false;
/** rest point du, dv from the hips, turned with the upper body's bow (the 'back' layer comes before the shoulders) */
const SL = [0, 0];
function torso(J, du, dv) { const c = Math.cos(J.bow), s = Math.sin(J.bow); SL[0] = J.hipU + du * c + dv * s; SL[1] = J.hipV - du * s + dv * c; return SL; }
/** the blade slung across the back, × H from the hips: pommel, guard, then the curved blade to its tip low behind */
// about 0.65 H long, shorter than him: the pommel just over the back shoulder, the tip at the back of the thigh
const SLUNG = [[-0.15, 0.46], [-0.16, 0.37], [-0.2, 0.1], [-0.25, -0.08], [-0.31, -0.14]];
/** push a rag's lower points back by `flow`, more the lower they hang, with a flutter */
function stream(k0, k, top, H) {
  if (flow <= 0 && lift <= 0) return;
  for (let i = k0; i < k; i++) {
    const w = Math.min(1, Math.max(0, (top - PV[i]) / (0.5 * H)));
    PU[i] -= flow * w; PV[i] += lift * w + Math.sin(flowT * 14 + i * 1.7) * 0.03 * H * w;
  }
}

// ---- the run (temp/animations/run_v2.png): a side-view sprint, near upright with a slight forward lean. The blade
// rides slung across the back (hilt over the back shoulder, curved tip low behind the hips) and both fists pump: the
// near one at the belly, the far one at the chest. The rear foot kicks high behind, there is a flight phase between
// steps, and the rags stream back. Per leg phase s (0..1): stance, then the swing.
const RUN_STANCE = 0.36;                          // share of a cycle a foot is on the ground
const RUN_REACH = 0.28;                           // × H: how far ahead the foot lands and how far back it leaves
const RUN_KICK = 0.34;                            // × H: the back-kick height of the swing foot
/** px of ground per full cycle (two steps): hero speed / this = cycles per second */
const RUN_CYCLE_PX = 56;
/** a foot target for leg phase s: writes q.feet[2i], [2i+1] (rest px) */
function runFoot(q, i, s, H) {
  let u, v;
  if (s < RUN_STANCE) { const k = s / RUN_STANCE; u = RUN_REACH * H * (1 - 2 * k); v = 0; }
  else {
    const k = (s - RUN_STANCE) / (1 - RUN_STANCE);
    u = RUN_REACH * H * (-1 + 2 * (k * k * (3 - 2 * k)));          // eased forward
    v = RUN_KICK * H * Math.sin(Math.PI * Math.pow(k, 0.65));     // kicks up early, behind, then reaches low
  }
  q.feet[2 * i] = u; q.feet[2 * i + 1] = Math.round(v);
}

// ---- the jump and fall (temp/animations/jump&fall.png), keyed on the vertical speed: a = 0 the take-off rise (near
// knee driven up, the far leg trailing back), 0.5 the apex tuck (both knees up, rags thrown back), 0.75 the early fall
// (feet gathered under), 1 the fast fall (legs reaching down, the rags flaring UP over the shoulders). Then the landing
// crouch (front knee forward, back knee low, the far arm out for balance) that rises as the land timer runs out.
// Per key, × H: near foot u v, far foot u v, blade hand u v, far (lantern) hand u v — thrown back for balance, so the
// lantern stays clear of the tucked legs (the sheet's forward fist would hang it over them) —, bow, lean, rags back, rags up, blade drop
const AIR_KEYS = [
  [0, [0.12, 0.3, -0.2, 0.03, 0.12, 0.44, -0.24, 0.5, 0.1, 0.1, 0.26, 0.1, 0.75]],
  [0.5, [0.1, 0.3, -0.04, 0.24, 0.18, 0.5, -0.24, 0.58, 0.16, 0.08, 0.28, 0.26, 0.55]],
  [0.75, [0.07, 0.2, -0.06, 0.15, 0.16, 0.46, -0.22, 0.62, 0.14, 0.06, 0.22, 0.42, 0.6]],
  [1, [0.08, 0.03, -0.08, 0.14, 0.14, 0.48, -0.2, 0.66, 0.08, 0.04, 0.16, 0.56, 0.7]],
];
const LAND_KEY = [0.18, 0, -0.16, 0, 0.18, 0.3, 0.28, 0.36, 0.34, 0.08, 0.08, 0.12, 0.4];
/** seconds of the land timer (player.js sets h.landT = 0.12 on touchdown) */
const LAND_T = 0.12;
/** the crouch depth at touchdown, px */
const LAND_CROUCH = 6;
const KEY_OUT = new Float64Array(13);
/** the air pose at a (0..1), interpolated between AIR_KEYS, into KEY_OUT */
function airKey(a) {
  let i = 0;
  while (i < AIR_KEYS.length - 2 && a > AIR_KEYS[i + 1][0]) i++;
  const [a0, k0] = AIR_KEYS[i], [a1, k1] = AIR_KEYS[i + 1], t = Math.min(1, Math.max(0, (a - a0) / (a1 - a0)));
  for (let j = 0; j < 13; j++) KEY_OUT[j] = k0[j] + (k1[j] - k0[j]) * t;
  return KEY_OUT;
}
/** write a key (× KH) to the pose and the rag and blade state */
function applyKey(q, k) {
  q.feet[0] = k[0] * KH; q.feet[1] = Math.round(k[1] * KH); q.feet[2] = k[2] * KH; q.feet[3] = Math.round(k[3] * KH);
  q.hands[0] = k[4] * KH; q.hands[1] = k[5] * KH; q.hands[2] = k[6] * KH; q.hands[3] = k[7] * KH;
  q.bow = k[8]; q.lean = k[9]; flow = k[10] * KH; lift = k[11] * KH; bladeDrop = k[12];
}

// ---- the strike (refer/animations/attack.png). The sheet, left to right: the hand reaches the hilt over the back
// shoulder and draws the blade up overhead, coils with the blade level behind the head, cuts over the top and down in
// front, holds a deep lunge with the blade thrust out level, lets it sink to a low guard, and (added here: the blade
// lives on his back) slings it again. The ARM swings on an arc about the shoulder (an angle and a reach), never in a
// straight line through the head, and every channel is a Catmull-Rom spline through the keys, so the motion carries
// its speed through each pose instead of stopping on it.
// Key times are seconds of the default strike: 0.05 s of windup (tune.attack_windup) and 0.25 s after it; other tunings
// stretch the two parts (strikeTime).
// Per key: time (s); near foot u v, far foot u v (× H); arm angle (rad, 0 = ahead, π/2 = up); reach (× H, shoulder
// to hand); far (lantern) hand u v (× H); bow (rad); lean; rags back, rags up (× H); crouch (px); blade angle (rad, as
// the arm; unwrapped so it turns the right way: 4.28 = slung, pointing down and back)
const STRIKE_KEYS = [
  [0, [0.065, 0, -0.065, 0, 2.0, 0.13, -0.22, 0.42, 0, 0, 0, 0, 0, 4.28]],              // the hand at the hilt
  [0.025, [0.1, 0.02, -0.12, 0, 1.75, 0.3, -0.21, 0.46, -0.06, -0.03, 0.04, 0.02, 0, 2.62]], // drawn up overhead
  [0.05, [0.14, 0.06, -0.16, 0, 2.25, 0.24, -0.18, 0.5, -0.12, -0.05, 0.08, 0.06, 1, 3.05]], // coiled, the front foot up
  [0.085, [0.27, 0, -0.22, 0, -0.3, 0.32, -0.27, 0.5, 0.2, 0.12, 0.2, 0.12, 2, -0.4]],   // the cut, the foot planted
  [0.13, [0.31, 0, -0.27, 0, -0.08, 0.33, -0.28, 0.52, 0.28, 0.17, 0.24, 0.14, 3, -0.1]], // the lunge, blade thrust level
  [0.19, [0.26, 0, -0.23, 0, -0.45, 0.31, -0.25, 0.47, 0.18, 0.1, 0.14, 0.06, 2, -0.48]],// the blade sinks
  [0.24, [0.18, 0, -0.18, 0, -1.0, 0.3, -0.21, 0.42, 0.1, 0.05, 0.06, 0.02, 2, -0.78]],  // low guard, tip near the ground
  [0.3, [0.065, 0, -0.065, 0, 2.0, 0.13, -0.22, 0.42, 0, 0, 0, 0, 0, -2.0]],             // slung again
];
const KEY_WINDUP = 0.05, KEY_END = 0.3, NCH = 14;
const STRIKE_OUT = new Float64Array(NCH);
/** the rig's standing hip height, px (createBiped: (H − head) × 0.47 + 0.5) */
const STAND_HIP = (KH - 0.19 * KH) * 0.47 + 0.5;
/**
 * Seconds into the default strike for a progress p (0..1 of tune.attack_time): the windup and the rest each stretch
 * to their tuned length.
 * @param {number} p
 */
function strikeTime(p) {
  const T = tune.attack_time, W = Math.min(tune.attack_windup, T * 0.9), e = Math.min(1, Math.max(0, p)) * T;
  return e < W ? (W > 0 ? (e / W) * KEY_WINDUP : KEY_WINDUP) : KEY_WINDUP + ((e - W) / Math.max(1e-6, T - W)) * (KEY_END - KEY_WINDUP);
}
/** the strike pose at key time kt (s): a Catmull-Rom spline through STRIKE_KEYS, into STRIKE_OUT */
function strikeAt(kt) {
  const K = STRIKE_KEYS, n = K.length;
  let i = 0;
  while (i < n - 2 && kt > K[i + 1][0]) i++;
  const t = Math.min(1, Math.max(0, (kt - K[i][0]) / (K[i + 1][0] - K[i][0])));
  const p0 = K[Math.max(0, i - 1)][1], p1 = K[i][1], p2 = K[i + 1][1], p3 = K[Math.min(n - 1, i + 2)][1];
  const t2 = t * t, t3 = t2 * t;
  for (let j = 0; j < NCH; j++) {
    STRIKE_OUT[j] = 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
  }
  return STRIKE_OUT;
}
/** the blade's length in the strike, px (about two-thirds of the knight, as slung) */
const STRIKE_BLADE = 21;
/**
 * The blade's angle in the strike at progress p, for the crescent main.js draws (rad, 0 = ahead, π/2 = up).
 * @param {number} p
 */
export function strikeAngle(p) { return strikeAt(strikeTime(p))[13]; }
/**
 * Seconds into the default strike at progress p (main.js times the crescent and the ground burst by the same clock).
 * @param {number} p
 */
export function strikeKeyTime(p) { return strikeTime(p); }

/** @param {any} fig @param {any} J @param {string} layer */
function addKnight(fig, J, layer) {
  const H = J.H, P = fig.part, front = fig.front;
  const hipV = J.hipV, sh = J.sz;
  if (layer === 'back' && front > -0.2) {            // a ragged cloth hanging behind, past the knees
    fig.z(0); fig.solid(1.1);
    let k = 0; PU[k] = -0.12 * H; PV[k++] = 0.66 * H; PU[k] = 0.06 * H; PV[k++] = 0.66 * H;
    k = rag(PU, PV, k, -0.16 * H, 0.1 * H, 0.16 * H, 7, 0.07 * H, 11);
    stream(2, k, 0.66 * H, H);
    if (slung) {                                       // the slung blade, under the cape: the hilt over the back
      const z0 = -0.6 * J.sz;                          // shoulder, the curved tip below the rags behind the legs
      let [pu, pv] = torso(J, SLUNG[0][0] * H, SLUNG[0][1] * H);
      for (let i = 1; i < SLUNG.length; i++) {
        const [nu, nv] = torso(J, SLUNG[i][0] * H, SLUNG[i][1] * H);
        fig.capsuleZ(pu, pv, z0, nu, nv, z0, i === 1 ? 1 : Math.max(0.5, 1.2 - i * 0.2), i === 1 ? 1 : Math.max(0.5, 1.1 - i * 0.2), i === 1 ? P.slungHilt : P.slungBlade);
        if (i === 1) { const [gu, gv] = torso(J, (SLUNG[1][0] - 0.05) * H, (SLUNG[1][1] - 0.02) * H); const g0 = gu, g1 = gv;
          const [hu2, hv2] = torso(J, (SLUNG[1][0] + 0.05) * H, (SLUNG[1][1] + 0.02) * H); fig.capsuleZ(g0, g1, z0, hu2, hv2, z0, 0.7, 0.7, P.slungBlade); }
        pu = nu; pv = nv;
      }
    }
    fig.poly(PU, PV, k, P.cape); fig.solid(0);
  }
  if (layer === 'body') {
    fig.z(-sh); fig.solid(0.7);                        // the far pauldron
    fig.ellipse(J.shU[1], J.shV[1] + 0.015 * H, 0.075 * H, 0.06 * H, P.plateFar, 0.2);
    fig.solid(0);
    fig.z(0); fig.solid(1.15);                         // the cuirass
    fig.ellipse(J.chestU + 0.005 * H, J.chestV - 0.02 * H, 0.085 * H, 0.15 * H, P.chest, -J.bow);
    fig.solid(0);
    if (front > -0.2) {                                // the torn tabard over the hips
      fig.z(0); fig.solid(1.3);
      let k = 0; PU[k] = -0.06 * H; PV[k++] = hipV + 0.1 * H; PU[k] = 0.07 * H; PV[k++] = hipV + 0.1 * H;
      k = rag(PU, PV, k, -0.07 * H, 0.09 * H, 0.2 * H, 6, 0.08 * H, 5);
      flow *= 0.6; lift *= 0.6; stream(2, k, hipV + 0.1 * H, H); flow /= 0.6; lift /= 0.6;
      fig.poly(PU, PV, k, P.tabard); fig.solid(0);
    }
    fig.z(0); fig.solid(1.3);                          // the rope belt
    fig.ellipse(J.hipU + 0.005 * H, hipV + 0.075 * H, 0.105 * H, 0.022 * H, P.belt, 0.08);
    fig.solid(0);
    if (front > -0.2) {                                // two bells on cords at the front
      for (let i = 0; i < 2; i++) {
        const z = (i - 0.5) * 0.06 * H, len = (0.07 + 0.04 * h1(i + 20)) * H;
        fig.z(z);
        fig.capsule(J.hipU + 0.09 * H, hipV + 0.05 * H, J.hipU + 0.1 * H, hipV + 0.05 * H - len, 0.5, 0.5, P.belt);
        fig.solid(1); fig.ellipse(J.hipU + 0.1 * H, hipV + 0.04 * H - len, 0.03 * H, 0.035 * H, P.bells); fig.solid(0);
      }
      fig.z(0);
    }
  }
  if (layer === 'head') {
    const hu = J.headU, hv = J.headV, r = J.headR;     // the helm: a tall flat-fronted plate face
    fig.z(0); fig.solid(0.78);
    let k = 0;
    PU[k] = -0.75 * r; PV[k++] = -1.05 * r; PU[k] = 0.8 * r; PV[k++] = -1.1 * r;
    PU[k] = 1.05 * r; PV[k++] = 0.1 * r; PU[k] = 1.25 * r; PV[k++] = 1.35 * r; PU[k] = 0.95 * r; PV[k++] = 1.8 * r;
    PU[k] = -1.0 * r; PV[k++] = 1.7 * r; PU[k] = -1.05 * r; PV[k++] = 0.4 * r;
    for (let i = 0; i < k; i++) { PU[i] += hu; PV[i] += hv; }
    fig.poly(PU, PV, k, P.helm); fig.solid(0);
    for (let i = 0; i < 5; i++) {                      // a crown of spikes of uneven length
      const t = i / 4 - 0.5, len = (0.7 + 0.9 * h1(i + 40)) * r;
      fig.z(-t * 1.6 * r);
      const bu = hu + t * 1.6 * r, bv = hv + 1.65 * r;
      fig.capsule(bu, bv, bu + t * 0.6 * r + 0.1 * r, bv + len, 0.8, 0.4, P.spikes);
    }
    fig.z(0);
    HOLE_PX.length = 0;
    if (front > -0.25) {                               // the visor: a 2-1 fan of 1 px ink holes on the turned side
      const rows = [[-0.3, 0.3], [0]];
      rows.forEach((row, j) => row.forEach((zz) => {
        const u = 1.0 * r, z = zz * r * 1.2;
        if (front < 0.6 && fig.depth(u, z) <= 0.1 * r) return;
        fig.z(z); fig.at(hu + u, hv + (0.7 - j * 0.6) * r, A2); HOLE_PX.push(Math.round(A2[0] - 0.5), Math.round(A2[1] - 0.5));
      }));
      fig.z(0);
    }
  }
  if (layer === 'front') {
    if (front < -0.2) {                                // from behind: the ragged back cloth
      fig.z(0); fig.solid(1.2);
      let k = 0; PU[k] = -0.09 * H; PV[k++] = J.shV[0] + 0.02 * H; PU[k] = 0.09 * H; PV[k++] = J.shV[0] + 0.02 * H;
      k = rag(PU, PV, k, -0.11 * H, 0.11 * H, 0.17 * H, 8, 0.08 * H, 31);
      fig.poly(PU, PV, k, P.backCloth); fig.solid(0);
    }
    fig.z(sh); fig.solid(0.7);                         // the near pauldron: two layered plates and a spike
    fig.ellipse(J.shU[0], J.shV[0] + 0.02 * H, 0.08 * H, 0.065 * H, P.plateNear, -0.2);
    fig.ellipse(J.shU[0] + 0.005 * H, J.shV[0] - 0.035 * H, 0.07 * H, 0.04 * H, P.plateNear, -0.1);
    fig.solid(0);
    fig.capsule(J.shU[0] - 0.02 * H, J.shV[0] + 0.07 * H, J.shU[0] - 0.035 * H, J.shV[0] + 0.12 * H, 1, 0.4, P.plateNear);
    if (restBlade) {                                   // the wavy blade held low and forward from the near hand
      const hu0 = J.handU[0], hv0 = J.handV[0], z0 = sh + 0.03 * H;
      const d = bladeDir;                              // the grip and guard mirror with the blade's direction
      fig.capsuleZ(hu0 - 0.01 * d * H, hv0 + 0.06 * H, z0, hu0 + 0.005 * d * H, hv0 - 0.01 * H, z0, 1, 1, P.hilt);
      fig.capsuleZ(hu0 - 0.06 * d * H, hv0 - 0.02 * H, z0, hu0 + 0.07 * d * H, hv0 - 0.035 * H, z0, 0.8, 0.8, P.blade);
      const n = 5, L = hv0 - 0.01 * H, endU = hu0 + 0.4 * d * H;
      let pu = hu0 + 0.01 * d * H, pv = hv0 - 0.04 * H;
      for (let i = 1; i <= n; i++) {
        const t = i / n, w = (i & 1 ? 1 : -1) * 0.025 * H * (1 - t * 0.5);
        const nu = hu0 + 0.01 * d * H + (endU - hu0) * t + w, nv = hv0 - 0.04 * H - (L - 0.01 * H) * t * bladeDrop;
        fig.capsuleZ(pu, pv, z0, nu, nv, z0, Math.max(0.6, 1.2 * (1 - t * 0.6)), Math.max(0.5, 1.2 * (1 - t)), P.blade);
        pu = nu; pv = nv;
      }
      fig.z(0);
    }
  }
}

const mkRig = (outline) => createBiped({ H: KH, head: 0.19, build: 1.0, hem: 0.4, skin: UNDER, top: METAL, legs: UNDER, shoes: METAL,
  outline, eyes: false, drawHead: () => {}, parts: PARTS, add: addKnight, z: Z.HERO });
const RIG = mkRig(OUT), RIG_FLASH = mkRig(FLASH);

/** the wavy blade as a pixel zig-zag from (x0, y0) to (x1, y1), for the swings */
function wavyBlade(B, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, n = 5;
  let px = x0, py = y0;
  for (let i = 1; i <= n; i++) {
    const t = i / n, w = i < n ? (i & 1 ? 1 : -1) * 1.2 * (1 - t * 0.5) : 0;
    const qx = x0 + dx * t + nx * w, qy = y0 + dy * t + ny * w;
    B.line(px, py, qx, qy, i < 4 ? 2 : 1, METAL[6]);
    px = qx; py = qy;
  }
}

/**
 * The hero: the spiked-helm knight, a lantern hanging from the far hand and a wavy blade.
 * @param {any} r renderer @param {number} x @param {number} y feet @param {number} f face ±1
 * @param {{ state: string, t: number, run: number, vx: number, vy: number, aim: number, swing: number, prog: number, flash: number, land?: number }} p
 * @returns {{ lx: number, ly: number }} where the lantern's light comes from
 */
export function drawKnight(r, x, y, f, p) {
  x = Math.round(x); y = Math.round(y);
  const R = p.flash > 0 ? RIG_FLASH : RIG, q = R.pose, B = r.batch;
  const run = p.state === 'run', air = p.state === 'jump' || p.state === 'fall', dash = p.state === 'dash';
  const attack = p.state === 'attack';
  q.yaw = NaN; q.turn = f; q.dx = 0; q.crouch = 0; q.air = 0; q.toe = 0;
  q.feet.fill(NaN); q.hands.fill(NaN); q.bow = 0; q.lean = 0; q.bob = 0; q.breath = 0;
  flow = 0; lift = 0; flowT = p.t; bladeDrop = 0.85; bladeDir = 1; slung = false;
  // the lantern hangs from the far hand: held out behind at rest, swinging from the pumping fist in the run
  q.hands[2] = -0.22 * KH; q.hands[3] = 0.4 * KH + Math.round(Math.sin(p.t * 3 + p.run));
  if (run || dash) {
    const s = dash ? 0.62 : ((p.run * 22 / RUN_CYCLE_PX) % 1 + 1) % 1;   // runPhase × 22 = px run (player.js)
    q.legs = 'stand'; q.stride = 0;
    runFoot(q, 0, s, KH); runFoot(q, 1, (s + 0.5) % 1, KH);
    // a 1 px dip at each mid-stance, level in the flight between steps
    const st = (s % 0.5) / 0.5;
    q.crouch = st < RUN_STANCE * 2 && Math.abs(st - RUN_STANCE) < 0.22 ? 1 : 0;
    q.bow = dash ? 0.18 : 0.1; q.lean = dash ? 0.2 : 0.08;
    const pump = Math.sin(TAU * s);
    q.hands[0] = 0.08 * KH + pump * 0.05 * KH; q.hands[1] = 0.5 * KH + Math.max(0, pump) * 0.04 * KH;   // near fist, belly
    q.hands[2] = 0.18 * KH - pump * 0.05 * KH; q.hands[3] = 0.62 * KH + Math.max(0, -pump) * 0.04 * KH;  // far fist, chest
    flow = (dash ? 0.3 : 0.2) * KH; lift = flow * 1.1; slung = true;   // the blade on the back
  }
  else if (air) {
    q.legs = 'stand'; q.stride = 0; q.toe = 0.5;
    const a = p.vy < 0 ? 0.5 * (1 - Math.min(1, -p.vy / tune.jump_speed)) : 0.5 + 0.5 * Math.min(1, p.vy / tune.max_fall);
    applyKey(q, airKey(a));
    slung = true;                                    // the blade stays on the back in the air
  } else if (p.state === 'land') {
    const k = Math.min(1, Math.max(0, (p.land ?? 0) / LAND_T));    // 1 at touchdown → 0 standing
    q.legs = 'stand'; q.stride = 0;
    applyKey(q, LAND_KEY);
    slung = true;
    for (let j = 0; j < 4; j++) q.feet[j] = Math.round(q.feet[j] * (0.4 + 0.6 * k));   // the stance narrows as he rises
    q.bow *= k; q.lean *= k; lift *= k; flow *= k;
    q.hands[2] = q.hands[2] * k + -0.22 * KH * (1 - k);              // the far arm comes back to the lantern
    q.hands[3] = q.hands[3] * k + 0.4 * KH * (1 - k);
    q.crouch = Math.round(LAND_CROUCH * k);
  } else if (!run && !dash) {
    q.legs = 'stand'; q.stride = 0; q.breath = Math.sin(p.t * 2);
    slung = !attack;                                 // idle (and hurt): the blade on the back, the near hand hangs empty
  }
  let ex = 0, ey = 0, bladeBack = false;
  if (attack) {
    if (p.aim === 0) {                               // the overhand cut of attack.png
      const k = strikeAt(strikeTime(p.prog));
      const inAir = Math.abs(p.vy) > 1;
      q.legs = 'stand'; q.stride = 0; q.breath = 0;
      if (inAir) {                                   // swung in the air: the legs keep the air pose, the arms cut
        q.toe = 0.5;
        const a = p.vy < 0 ? 0.5 * (1 - Math.min(1, -p.vy / tune.jump_speed)) : 0.5 + 0.5 * Math.min(1, p.vy / tune.max_fall);
        const ak = airKey(a);
        q.feet[0] = ak[0] * KH; q.feet[1] = Math.round(ak[1] * KH); q.feet[2] = ak[2] * KH; q.feet[3] = Math.round(ak[3] * KH);
      } else {
        q.feet[0] = k[0] * KH; q.feet[1] = Math.round(Math.max(0, k[1]) * KH); q.feet[2] = k[2] * KH; q.feet[3] = Math.round(Math.max(0, k[3]) * KH);
        q.crouch = Math.round(Math.max(0, k[12]));
      }
      q.bow = k[8]; q.lean = k[9]; flow = Math.max(0, k[10]) * KH; lift = Math.max(0, k[11]) * KH;
      // the near hand on its arc about the near shoulder (the rig's shoulder: 0.085 H ahead of and 0.355 H over the
      // hips, turned with the bow)
      const hipV = STAND_HIP - q.crouch, c = Math.cos(q.bow), sn = Math.sin(q.bow);
      const su = 0.085 * KH * c + 0.355 * KH * sn, sv = hipV - 0.085 * KH * sn + 0.355 * KH * c;
      q.hands[0] = su + Math.cos(k[4]) * k[5] * KH; q.hands[1] = sv + Math.sin(k[4]) * k[5] * KH;
      q.hands[2] = k[6] * KH; q.hands[3] = k[7] * KH;
      ex = Math.cos(k[13]) * STRIKE_BLADE; ey = Math.sin(k[13]) * STRIKE_BLADE;
      // pointing back past straight up or down (overhead, coiled, being slung): the blade passes behind him
      bladeBack = Math.cos(k[13]) < -0.25 || k[13] < -0.95;    // (< −0.95: going back on his back)
    } else if (p.aim < 0) { q.hands[0] = 0.1 * KH; q.hands[1] = 0.95 * KH; ex = 1; ey = 17; }
    else { q.hands[0] = 0.1 * KH; q.hands[1] = 0.25 * KH; ex = 1; ey = -17; }
  }
  restBlade = !attack && !slung;
  R.build();
  R.draw(r, x, y);
  B.style({ z: Z.HERO - 0.004, occ: 0, emis: 0, outline: null, shade: 'flat' });
  for (let k = 0; k < HOLE_PX.length; k += 2) B.rect(x + HOLE_PX[k], y + HOLE_PX[k + 1], 1, 1, 0x000000);
  const J = R.J, A = [0, 0];
  if (attack) {                                         // the swing: the blade from the near hand
    R.at(J.handU[0], J.handV[0], A);
    const hx = x + A[0], hy = y + A[1];
    B.style({ outline: null, z: bladeBack ? Z.HERO + 0.006 : Z.HERO - 0.006 }); wavyBlade(B, hx, hy, hx + ex * f, hy - ey);
  }
  // the lantern: at the far hand, or while running on a cord from the belt at the back hip, swinging with the stride
  const belt = run || dash;
  if (belt) R.at(J.hipU - 0.12 * KH, J.hipV + 0.06 * KH, A); else R.at(J.handU[1], J.handV[1], A);
  const sway = belt ? Math.round(Math.sin(TAU * p.run * 22 / RUN_CYCLE_PX * 2) * 1) - 1 : 0;
  const lx = Math.round(x + A[0]) + sway * f, ly = Math.round(y + A[1]) + (belt ? 6 : 4);
  B.style({ z: Z.HERO + 0.003, outline: p.flash > 0 ? FLASH : OUT });
  B.line(belt ? lx - sway * f : lx, ly - 7, lx, ly - 4, 1, ROPE[1]);
  B.rect(lx - 2, ly - 3, 5, 7, METAL[1]); B.rect(lx - 1, ly - 5, 3, 2, METAL[2]);
  B.style({ emis: 130, outline: null }).rect(lx - 1, ly - 2, 3, 4, WARM[6]);
  B.style({ emis: 0, outline: null, shade: 'flat' });
  return { lx, ly };
}
