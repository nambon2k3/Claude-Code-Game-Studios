// @ts-check
// A character or model sheet: the views on the top row, a walk strip on the bottom row, on plain paper under one even
// light. `new-project --kind character` copies this file as main.js. There is no plan.json and no blockout here.
//   the paper     ONE baked layer: a backdrop at Z.WALL with occ 0 (at occ 255 it would put every figure in shade;
//                 with no layer at all the sheet light's dark sky shows) and, under each row, a floor one step darker
//   the light     sheetEnv(): ambient and one soft key, no fog, no lamps, no cast shadows. No layerStack, no keyLight
//   the boxes     one per cell, named figure:<view>, each from its OWN rig, so the lit-frame check reads that cell's
//                 silhouette: `round.mjs --box figure:front`, `shot.mjs index.html --box figure:side --scale 4`
// REPLACE the body (the table of characters.md §0 names the plan: createBiped, createQuadruped, createPlan), its ramps
// and parts. A view must read as DRAWN from that side: both eyes, both legs and the feet from the front, no face from
// behind. A figure stands 80 px or more where the cells allow, never under 40.
import { createApp, setFrame, withUrlEnv, bakeScene, Z, rampFrom, buildPalette, registerPalette, cycle,
  createBiped, createPoseSheet, createSheetCell, sheetCell, turnaroundView, sheetEnv, actorBoxFrom, actorBoxes,
  createUiTheme, uiText } from './engine/pixelcore.js';

const FRAME = { width: 480, height: 270 };                   // px:size  (new-project --size rewrites this line)
const S = setFrame(FRAME.width, FRAME.height), W = FRAME.width, H = FRAME.height;
const T = 4, STEPS = 2;                                      // the walk strip's loop, seconds, and the strides in it
const KEY = /** @type {[number, number]} */ ([-0.55, -0.83]);   // the direction TO the key: the sheet's and every figure's

// Monochrome ink ramps, dark → light (the sample: black ink, grey fills, white highlights). Values planned:
// helm and plate light, the under-suit near black, the tabard a dark warm grey, the rope between.
const METAL = rampFrom([0x060607, 0x26262a, 0x4a4a4e, 0x747476, 0xa4a4a2, 0xd2d2ce, 0xf4f4ef], 7);
const UNDER = rampFrom([0x050505, 0x161616, 0x2a2a2a, 0x404040, 0x5a5a5a], 5);
const CLOTH = rampFrom([0x0a0908, 0x1f1c19, 0x35302b, 0x4e4840, 0x6c655a], 5);
const HOLE = rampFrom([0x000000, 0x020202], 2);
const ROPE = rampFrom([0x14110e, 0x332c24, 0x5a4f42, 0x887c6c], 4);
const PAPER = rampFrom([0x262626, 0x3e3e3e, 0x545454, 0x5e5e5e, 0x707070], 10);   // the sample's flat grey ground
registerPalette('sheet', buildPalette({ ramps: [METAL, UNDER, CLOTH, ROPE, HOLE, PAPER] }));
const ENV = withUrlEnv({ palette: 'sheet', ...sheetEnv({ key: KEY }) });
const INK = 0x000000;

/** a stable hash in 0..1 for jagged edges and tears */
const h1 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** the knight's own parts: helm, spikes, visor holes, pauldrons, tabard, rope belt, bells, the wavy blade */
const KNIGHT_PARTS = {
  cape: { ramp: CLOTH, layer: 'back', pattern: (u, v) => (h1(Math.floor(u * 0.7)) < 0.3 ? -1 : 0) },
  plateFar: { ramp: METAL, layer: 'body', finish: 'metal', base: 3, dim: 1 },
  chest: { ramp: METAL, layer: 'body', finish: 'gloss', base: 3, pattern: (u, v) => (v < 0.555 * FIG_H && Math.floor(v) % 4 === 0 ? -2 : 0) },
  tabard: { ramp: CLOTH, layer: 'body', pattern: (u, v) => (h1(Math.floor(u * 0.6) + 7) < 0.28 ? -1 : 0) },
  belt: { ramp: ROPE, layer: 'body', pattern: (u, v) => ((Math.floor(v) + Math.floor(u * 0.5)) & 1 ? -1 : 0) },
  bells: { ramp: METAL, layer: 'body', finish: 'metal', base: 3 },
  helm: { ramp: METAL, layer: 'head', finish: 'gloss', base: 4, pattern: (u, v) => (Math.abs(Math.round(u * 0.5)) % 2 && v > 0 ? -1 : 0) },
  spikes: { ramp: METAL, layer: 'head', base: 2 },
  backCloth: { ramp: CLOTH, layer: 'front', pattern: (u, v) => (h1(Math.floor(u * 0.6) + 3) < 0.3 ? -1 : 0) },
  plateNear: { ramp: METAL, layer: 'front', finish: 'metal', base: 3 },
  blade: { ramp: METAL, layer: 'front', finish: 'metal', base: 4 },
  hilt: { ramp: ROPE, layer: 'front' },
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

/** @param {any} fig @param {any} J @param {string} layer */
function addKnight(fig, J, layer) {
  const H = J.H, P = fig.part, front = fig.front;
  const hipV = J.hipV, sh = J.sz;
  if (layer === 'back' && front > -0.2) {            // a ragged cloth hanging behind, past the knees (seen round the legs)
    fig.z(0); fig.solid(1.1);
    let k = 0; PU[k] = -0.12 * H; PV[k++] = 0.66 * H; PU[k] = 0.06 * H; PV[k++] = 0.66 * H;
    k = rag(PU, PV, k, -0.16 * H, 0.1 * H, 0.16 * H, 9, 0.07 * H, 11);
    fig.poly(PU, PV, k, P.cape); fig.solid(0);
  }
  if (layer === 'body') {
    // the far pauldron: layered plates over the far shoulder
    fig.z(-sh); fig.solid(0.7);
    fig.ellipse(J.shU[1], J.shV[1] + 0.015 * H, 0.075 * H, 0.06 * H, P.plateFar, 0.2);
    fig.solid(0);
    // the cuirass: a shaped breastplate over the torso, lames banded below the chest
    fig.z(0); fig.solid(1.15);
    fig.ellipse(J.chestU + 0.005 * H, J.chestV - 0.02 * H, 0.085 * H, 0.15 * H, P.chest, -J.bow);
    fig.solid(0);
    if (front > -0.2) {                                // the torn tabard hangs from the chest over the hips
      fig.z(0); fig.solid(1.3);
      let k = 0; PU[k] = -0.06 * H; PV[k++] = hipV + 0.1 * H; PU[k] = 0.07 * H; PV[k++] = hipV + 0.1 * H;
      k = rag(PU, PV, k, -0.07 * H, 0.09 * H, 0.2 * H, 8, 0.08 * H, 5);
      fig.poly(PU, PV, k, P.tabard); fig.solid(0);
    }
    // the rope belt, wound twice
    fig.z(0); fig.solid(1.3);
    fig.ellipse(J.hipU + 0.005 * H, hipV + 0.075 * H, 0.105 * H, 0.022 * H, P.belt, 0.08);
    fig.ellipse(J.hipU + 0.01 * H, hipV + 0.045 * H, 0.1 * H, 0.016 * H, P.belt, -0.06);
    fig.solid(0);
    if (front > -0.2) {                                // bells and relics on cords, across the front
      for (let i = 0; i < 4; i++) {
        const z = (i - 1.5) * 0.045 * H, len = (0.07 + 0.05 * h1(i + 20)) * H;
        fig.z(z);
        fig.capsule(J.hipU + 0.09 * H, hipV + 0.05 * H, J.hipU + 0.1 * H, hipV + 0.05 * H - len, 0.5, 0.5, P.belt);
        fig.solid(1); fig.ellipse(J.hipU + 0.1 * H, hipV + 0.04 * H - len, 0.022 * H, 0.025 * H, P.bells); fig.solid(0);
      }
      fig.z(0);
    }
  }
  if (layer === 'head') {
    // the helm: a tall plate face, flat-fronted, over the whole head
    const hu = J.headU, hv = J.headV, r = J.headR;
    fig.z(0); fig.solid(0.78);
    let k = 0;
    PU[k] = -0.75 * r; PV[k++] = -1.05 * r; PU[k] = 0.8 * r; PV[k++] = -1.1 * r;
    PU[k] = 1.05 * r; PV[k++] = 0.1 * r; PU[k] = 1.25 * r; PV[k++] = 1.35 * r; PU[k] = 0.95 * r; PV[k++] = 1.8 * r;
    PU[k] = -1.0 * r; PV[k++] = 1.7 * r; PU[k] = -1.05 * r; PV[k++] = 0.4 * r;
    for (let i = 0; i < k; i++) { PU[i] += hu; PV[i] += hv; }
    fig.poly(PU, PV, k, P.helm); fig.solid(0);
    // a crown of spikes rising from the top, of uneven length
    for (let i = 0; i < 7; i++) {
      const t = i / 6 - 0.5, len = (0.6 + 0.9 * h1(i + 40)) * r;
      fig.z(-t * 1.6 * r);
      const bu = hu + t * 1.6 * r, bv = hv + 1.65 * r;
      fig.capsule(bu, bv, bu + t * 0.6 * r + 0.1 * r, bv + len, Math.max(0.8, 0.22 * r), 0.4, P.spikes);
    }
    fig.z(0);
    HOLE_PX.length = 0;
    if (front > -0.25) {                               // the visor: six round holes in a 3-2-1 fan, as crisp 2×2 ink marks drawn over the figure
      const rows = [[-0.5, 0, 0.5], [-0.25, 0.25], [0]];
      rows.forEach((row, j) => row.forEach((zz) => {
        const u = 1.0 * r, z = zz * r * 1.2;
        if (front < 0.6 && fig.depth(u, z) <= 0.1 * r) return;      // only the holes on the side turned to us
        fig.z(z); fig.at(hu + u, hv + (0.75 - j * 0.45) * r, A2); HOLE_PX.push(Math.round(A2[0] - 0.5), Math.round(A2[1] - 0.5));
      }));
      fig.z(0);
    }
  }
  if (layer === 'front') {
    if (front < -0.2) {                                // from behind: the ragged back cloth and the hood scarf over the back
      fig.z(0); fig.solid(1.2);
      let k = 0; PU[k] = -0.09 * H; PV[k++] = J.shV[0] + 0.02 * H; PU[k] = 0.09 * H; PV[k++] = J.shV[0] + 0.02 * H;
      k = rag(PU, PV, k, -0.11 * H, 0.11 * H, 0.17 * H, 10, 0.08 * H, 31);
      fig.poly(PU, PV, k, P.backCloth); fig.solid(0);
    }
    // the near pauldron: two layered plates with a spike
    fig.z(sh); fig.solid(0.7);
    fig.ellipse(J.shU[0], J.shV[0] + 0.02 * H, 0.08 * H, 0.065 * H, P.plateNear, -0.2);
    fig.ellipse(J.shU[0] + 0.005 * H, J.shV[0] - 0.035 * H, 0.07 * H, 0.04 * H, P.plateNear, -0.1);
    fig.solid(0);
    fig.capsule(J.shU[0] - 0.02 * H, J.shV[0] + 0.07 * H, J.shU[0] - 0.035 * H, J.shV[0] + 0.12 * H, 1, 0.4, P.plateNear);
    // the wavy blade, held low and forward from the near hand: a hilt, a guard, then a zig-zag edge to the ground
    const hu0 = J.handU[0], hv0 = J.handV[0], z0 = sh + 0.03 * H;
    fig.capsuleZ(hu0 - 0.01 * H, hv0 + 0.06 * H, z0, hu0 + 0.005 * H, hv0 - 0.01 * H, z0, 1, 1, P.hilt);
    fig.capsuleZ(hu0 - 0.06 * H, hv0 - 0.02 * H, z0, hu0 + 0.07 * H, hv0 - 0.035 * H, z0, 0.9, 0.9, P.blade);
    const n = 7, L = hv0 - 0.01 * H, endU = hu0 + 0.34 * H;
    let pu = hu0 + 0.01 * H, pv = hv0 - 0.04 * H;
    for (let i = 1; i <= n; i++) {
      const t = i / n, w = (i & 1 ? 1 : -1) * 0.025 * H * (1 - t * 0.5);
      const nu = hu0 + 0.01 * H + (endU - hu0) * t + w, nv = hv0 - 0.04 * H - (L - 0.01 * H) * t;
      fig.capsuleZ(pu, pv, z0, nu, nv, z0, Math.max(0.6, 1.5 * (1 - t * 0.7)), Math.max(0.5, 1.5 * (1 - t)), P.blade);
      pu = nu; pv = nv;
    }
    fig.z(0);
  }
}

const VIEWS = 4;                                             // front, 3/4, side, back (5 adds the 3/4 back, 8 goes round)
const SHEET = createPoseSheet({ cols: VIEWS, rows: 2, view: [W, H], pad: S.px(10), label: 12 });
const C = createSheetCell(), V = { yaw: 0, label: '' };
const FIG_H = Math.max(24, Math.round((SHEET.floor - SHEET.label) * 0.82));
// no `name`: a rig's own box has ONE name, so every cell would overwrite the last; the cells report their own below
const makeRig = () => createBiped({ H: FIG_H, head: 0.18, build: 0.9, hem: 0.4, skin: UNDER, top: METAL, legs: UNDER, shoes: METAL, outline: INK,
  eyes: false, drawHead: () => {}, parts: KNIGHT_PARTS, add: addKnight, light: KEY, z: Z.ACTOR });
const RIGS = Array.from({ length: SHEET.n }, makeRig);
/** each cell's label and box name, fixed once */
const CELLS = RIGS.map((_, i) => {
  sheetCell(SHEET, i, C);
  const label = C.row === 0 ? turnaroundView(C.col, VIEWS, V).label : `walk ${C.col + 1}`;
  return { label, name: `figure:${label.replace(/[^a-z0-9]+/gi, '-')}` };
});
const theme = createUiTheme({ text: PAPER[9], ink: PAPER[0] });
const FLOOR_BAND = [Z.SURFACE - 0.02, Z.SURFACE + 0.03];     // where a contact shadow may land: the floor, never the backdrop

/** @param {any} app */
const scene = (app) => ({
  camera: { x: 0, y: 0 },
  enter() {
    const baked = bakeScene({ seed: 1, view: [W, H], size: [W, H], layers: [{ name: 'surface', z: Z.SURFACE, parallax: 1 }],
      stages: [{ name: 'paper', paint(ctx) {
        const P = ctx.layers.surface;
        P.brush({ z: Z.WALL, occ: 0 }); P.rect(0, 0, W, H, PAPER[6]);
        P.brush({ z: Z.SURFACE, occ: 0 });                    // the floor: from each row's foot line to the row's end
        for (let row = 0; row < SHEET.rows; row++) { sheetCell(SHEET, row * SHEET.cols, C); P.rect(0, C.floor, W, C.y0 + C.h - C.floor, PAPER[4]); }
      } }] });
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette('sheet');
    app.setLayers(baked);
  },
  /** @param {any} r */
  render(r) {
    r.fx.style({ on: FLOOR_BAND });
    for (let i = 0; i < SHEET.n; i++) {
      sheetCell(SHEET, i, C);
      const R = RIGS[i], p = R.pose;
      if (C.row === 0) { p.yaw = turnaroundView(C.col, VIEWS, V).yaw; p.legs = 'stand'; p.stride = 0; }
      else { p.yaw = NaN; p.turn = 1; p.legs = 'walk'; p.stride = C.col / SHEET.cols + cycle(r.time, T, STEPS); }   // whole strides per loop
      R.build();
      R.draw(r, C.x, C.floor);
      for (let k = 0; k < HOLE_PX.length; k += 2) r.batch.rect(C.x + HOLE_PX[k], C.floor + HOLE_PX[k + 1], 2, 2, INK);
      actorBoxFrom(CELLS[i].name, R.fig, C.x, C.floor, r.time);
    }
    r.fx.style({ on: null });
  },
  /** @param {any} ui */
  drawUi(ui) { for (let i = 0; i < SHEET.n; i++) { sheetCell(SHEET, i, C); uiText(ui, CELLS[i].label, C.lx, C.ly, theme); } },
  time() {},                                                 // nothing to replay: render reads r.time
  inspect: () => ({ warnings: [], views: VIEWS, cells: SHEET.n, figure: FIG_H, loop: T }),
  boxes: () => actorBoxes(),                                 // __px.boxes() and the lit-frame check (__px.figures())
});

const app = await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), ...FRAME, seed: 1,
  scenes: { main: scene }, initial: 'main' });
app.start();
